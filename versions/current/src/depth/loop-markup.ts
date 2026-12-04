import { sitePath } from "../paths";

/**
 * The rendered band loops.
 *
 * Each is a seamless Blender render flattened onto the site's paper, shipped
 * as a poster still plus an MP4 that only ever plays through
 * `mountAmbientLoops` — the markup never autoplays, so the still band is the
 * complete picture without script and under reduced motion. The whole figure
 * is decoration and leaves the accessibility tree.
 */
export function bandLoop(name: string, wide = false): string {
  const variant = wide ? " band-scene--wide" : "";
  return `<div class="band-scene${variant}" aria-hidden="true"><video data-loop muted loop playsinline preload="none" tabindex="-1" poster="${sitePath(`assets/3d/${name}-poster.jpg`)}"><source src="${sitePath(`assets/3d/${name}-loop.mp4`)}" type="video/mp4"></video></div>`;
}
