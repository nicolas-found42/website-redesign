import type { MotionPreference } from "./motion-preference";

/**
 * The rendered loops: seamless Blender renders flattened onto the page's own
 * paper, played only while they are on screen and the page may move.
 *
 * The markup ships a poster still and never autoplays: without script the
 * band shows the complete still picture, and a reduced-motion visitor sees
 * that same still for as long as the preference lasts. When the loop scrolls
 * out of view it pauses; when it comes back it resumes where it was.
 */
export function mountAmbientLoops(
  root: ParentNode,
  motionPreference: MotionPreference,
): () => void {
  const videos = [
    ...root.querySelectorAll<HTMLVideoElement>("video[data-loop]"),
  ];
  if (!videos.length) return () => {};

  const visible = new WeakSet<HTMLVideoElement>();
  const loaded = new WeakSet<HTMLVideoElement>();
  let playing = !motionPreference.matches;

  const sync = (video: HTMLVideoElement) => {
    // Loading waits for the first time the loop is actually shown — and
    // happens once: re-entering the band resumes where the loop paused
    // instead of restarting from the first frame and refetching.
    if (visible.has(video) && playing && video.paused) {
      if (!loaded.has(video)) {
        loaded.add(video);
        video.load();
      }
      void video.play().catch(() => {
        /* Autoplay refusal leaves the poster still; nothing else changes. */
      });
    }
    if ((!playing || !visible.has(video)) && !video.paused) video.pause();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting) visible.add(video);
        else visible.delete(video);
        sync(video);
      }
    },
    { threshold: 0.25 },
  );
  videos.forEach((video) => {
    observer.observe(video);
    sync(video);
  });

  const onPreference = () => {
    playing = !motionPreference.matches;
    if (!playing)
      videos.forEach((video) => {
        video.pause();
      });
    else videos.forEach(sync);
  };
  motionPreference.addEventListener("change", onPreference);

  return () => {
    observer.disconnect();
    motionPreference.removeEventListener("change", onPreference);
    videos.forEach((video) => {
      video.pause();
      visible.delete(video);
    });
  };
}
