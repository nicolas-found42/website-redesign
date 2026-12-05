/** Keep the section under the reader still while a surface changes the flow. */
export function keepReadingPosition(surface: HTMLElement, change: () => void) {
  const main = surface.closest("#app")?.querySelector("#main");
  const line = innerHeight / 2;
  const section = scrollY
    ? Array.from(main?.children ?? []).find((candidate) => {
        const bounds = candidate.getBoundingClientRect();
        return bounds.top < line && bounds.bottom > line;
      })
    : undefined;
  const before = section?.getBoundingClientRect().top;
  change();
  if (section && before !== undefined) {
    const shift = section.getBoundingClientRect().top - before;
    if (Math.abs(shift) > 0.5)
      window.scrollBy({ top: shift, behavior: "instant" });
  }
}
