import { scenePoster } from "./scene-posters";
import type { MotionPreference } from "../motion-preference";
import { copySceneFrame } from "./scene-frame";

/** Keep the route's painted scene over the app until its first live frame. */
export function scenePreview(motion: MotionPreference) {
  const entry = document.getElementById("current-entry");
  const picture = entry?.querySelector<HTMLPictureElement>(
    "[data-entry-picture]",
  );
  const portrait = picture?.querySelector("source");
  const landscape = picture?.querySelector("img");
  let revision = 0;
  let fade: Animation | undefined;
  let outgoing: HTMLCanvasElement | undefined;

  function interrupt() {
    const transition = fade;
    fade = undefined;
    transition?.cancel();
  }

  function show(room: string, fragment = room) {
    if (!entry || !portrait || !landscape) return;
    if (outgoing) return;
    interrupt();
    entry.hidden = false;
    const version = ++revision;
    const poster = scenePoster(room, location.pathname, fragment);
    if (!poster) return;
    const portraitQuery = portrait.media;
    const nextImage = matchMedia(portraitQuery).matches
      ? poster.portrait
      : poster.landscape;
    if (landscape.currentSrc === new URL(nextImage, location.href).href) return;

    const prepared = new Image();
    prepared.src = nextImage;
    void prepared
      .decode()
      .then(() => {
        if (version !== revision) return;
        portrait.srcset = poster.portrait;
        landscape.src = poster.landscape;
      })
      .catch(() => {
        // The already decoded entry scene stays visible if its replacement fails.
      });
  }

  function freeze(room: HTMLElement) {
    if (!entry) return false;
    const still = copySceneFrame(room);
    if (!still) return false;
    revision++;
    interrupt();
    outgoing?.remove();
    outgoing = still;
    still.className = "scene-frozen-frame";
    still.setAttribute("aria-hidden", "true");
    entry.append(still);
    entry.hidden = false;
    return true;
  }

  function reveal() {
    revision++;
    if (!entry || entry.hidden) return;
    interrupt();
    const finish = () => {
      entry.hidden = true;
      outgoing?.remove();
      outgoing = undefined;
    };
    if (motion.matches) {
      finish();
      return;
    }
    const transition = entry.animate([{ opacity: 1 }, { opacity: 0 }], 160);
    fade = transition;
    void transition.finished
      .then(() => {
        if (fade === transition) finish();
      })
      .catch(() => {});
  }

  return {
    show,
    freeze,
    reveal,
    dispose: () => {
      revision++;
      interrupt();
      outgoing?.remove();
    },
  };
}
