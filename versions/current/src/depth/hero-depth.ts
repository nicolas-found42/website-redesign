import type { PageMotion } from "../motion-preference";
import type { DepthStage } from "./stage";

/**
 * Mounts the hero's depth field into an empty host.
 *
 * The host is decoration only: if the wide-screen query does not match, or
 * WebGL is unavailable, or the module fails to load, the host stays empty and
 * the text-led opening stands exactly as it does without script. A
 * reduced-motion visitor gets the finished still composition — once, with no
 * loop and no pointer listeners' worth of movement.
 */
export function mountHeroDepth(
  host: HTMLElement,
  section: HTMLElement,
  motionPreference: PageMotion,
): () => void {
  let stage: DepthStage | undefined;
  let disposed = false;

  void (async () => {
    const { createDepthStage } = await import("./stage");
    const { createPaperField } = await import("./paper-field");
    if (disposed) return;
    stage = createDepthStage(host, motionPreference, () =>
      createPaperField(section),
    );
  })().catch(() => {
    // A missing or failed WebGL path leaves the opening untouched.
  });

  return () => {
    disposed = true;
    stage?.dispose();
    stage = undefined;
  };
}
