import { mountAmbientLoops } from "../ambient-loop";
import { mountHeroDepth } from "./hero-depth";
import type { PageMotion } from "../motion-preference";
import { reviewRequested } from "@shared/review/activation";
import { mountTilt } from "../tilt";

/**
 * The page's depth layer: every three-dimensional element the current site
 * adds, mounted from one place so a page carries them or not as its markup
 * does.
 *
 * - the hero's interactive WebGL field, wide screens only;
 * - the rendered loops that ride inside paper bands, motion-gated;
 * - the pointer tilt on cards marked `data-tilt`.
 *
 * Everything here is enhancement: without script, without WebGL, or with
 * motion reduced, the page reads exactly as it printed.
 */

/** The field asks for room the narrow opening does not have. */
const WIDE = "(min-width: 861px)";

export function mountDepth(
  root: HTMLElement,
  options: { motionPreference: PageMotion },
): () => void {
  // A review session stills the page: the reviewer points at exact targets,
  // and a moving field, drifting loop video or leaning card both obscures the
  // pick and starves the review UI of the main thread on slow machines — the
  // team's review tools are the one surface where the depth layer loses to
  // the work.
  if (reviewRequested()) return () => {};

  const { motionPreference } = options;
  const disposers: (() => void)[] = [
    mountTilt(root, motionPreference),
    mountAmbientLoops(root, motionPreference),
  ];

  const wide = matchMedia(WIDE);
  const host = root.querySelector<HTMLElement>(".hero-depth");
  let hero: (() => void) | undefined;
  const syncHero = () => {
    hero?.();
    hero = undefined;
    if (!host || !wide.matches) return;
    const section = host.closest<HTMLElement>(".hero");
    if (!section) return;
    hero = mountHeroDepth(host, section, motionPreference);
  };
  const onWide = () => syncHero();
  syncHero();
  wide.addEventListener("change", onWide);

  return () => {
    wide.removeEventListener("change", onWide);
    hero?.();
    disposers.forEach((dispose) => dispose());
  };
}
