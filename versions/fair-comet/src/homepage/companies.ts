import { sitePath } from "../paths";
import { directoryKeys } from "../depth/press-markup";

/**
 * The organizations the owner confirmed Found42 has worked with, in the
 * approved order. Each mark is the organization's own, bundled from its
 * official material and shown unaltered, so the file's colors and proportions
 * are its own. `height` is the mark's perceived-size share, set per mark so
 * the row reads as one size without stretching any of them.
 */
const companies = [
  { file: "google.svg", name: "Google", width: 74, height: 24 },
  {
    file: "edgescale-ai.svg",
    name: "Edgescale AI",
    width: 26,
    height: 73,
    // Its only published mark is off-white, made for the company's dark ground.
    tile: true,
  },
  {
    file: "mba.jpg",
    name: "Millsapps, Ballinger &amp; Associates (MB&amp;A)",
    width: 400,
    height: 215,
  },
  {
    file: "seidler-equity-partners.svg",
    name: "Seidler Equity Partners (SEP)",
    width: 295,
    height: 108,
  },
  {
    file: "peakspan-capital.svg",
    name: "PeakSpan Capital",
    width: 169,
    height: 23,
  },
  {
    file: "palladium-security.png",
    name: "Palladium Security",
    width: 512,
    height: 564,
  },
  { file: "maraja.jpg", name: "Marajá", width: 200, height: 200 },
  { file: "ruruka.jpg", name: "Ruruka", width: 200, height: 200 },
  {
    file: "crown-point-advisory-group.svg",
    name: "Crown Point Advisory Group",
    width: 60,
    height: 60,
  },
  { file: "idc.png", name: "IDC", width: 1200, height: 602 },
  {
    file: "paravet-live.svg",
    name: "ParaVet.live",
    width: 213,
    height: 47,
    tile: true,
  },
  { file: "mobile-club.svg", name: "mobile.club", width: 240, height: 26 },
  {
    file: "mindsi-sports-performance.jpg",
    name: "MINDSi Sports Performance",
    width: 200,
    height: 200,
  },
  {
    file: "mindsight.jpg",
    name: "Mindsight",
    width: 200,
    height: 200,
  },
  {
    file: "prelude-solutions.avif",
    name: "Prelude Solutions",
    width: 2298,
    height: 556,
  },
] as const;

function companyMarks() {
  return companies
    .map((company) => {
      const image = `<img src="${sitePath(`assets/logos/${company.file}`)}" alt="${company.name}" width="${company.width}" height="${company.height}" decoding="async">`;
      const mark =
        "tile" in company
          ? `<span class="company-logo-tile">${image}</span>`
          : image;
      const name = `<span class="company-logo-name" aria-hidden="true">${company.name}</span>`;
      return `<li class="company-logo company-logo--${company.file.replace(/\.\w+$/, "")}">${mark}${name}</li>`;
    })
    .join("");
}

export function companiesSection() {
  return `<section id="companies" class="companies wrap" aria-labelledby="companies-title">
   ${directoryKeys()}
   <div class="company-heading">
    <h2 id="companies-title" class="companies-title">Company register</h2>
    <div class="company-steps"><button type="button" data-company-step="-1" aria-label="Previous nameplates">←</button><button type="button" data-company-step="1" aria-label="Next nameplates">→</button></div>
   </div>
   <div class="company-strip" tabindex="0" aria-label="Teams we have worked with"><ul class="company-logos" role="list">${companyMarks()}</ul></div>
  </section>`;
}

export function mountCompanyRegister(root: HTMLElement) {
  const controller = new AbortController();
  root.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLButtonElement>(
        "[data-company-step]",
      );
      const strip = button
        ?.closest("#companies")
        ?.querySelector<HTMLElement>(".company-strip");
      if (!strip || !button) return;
      const direction = Number(button.dataset.companyStep);
      const end = strip.scrollWidth - strip.clientWidth;
      const left =
        direction < 0 && strip.scrollLeft < 1
          ? end
          : direction > 0 && strip.scrollLeft >= end - 1
            ? 0
            : strip.scrollLeft + strip.clientWidth * 0.65 * direction;
      strip.scrollTo({
        left,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    },
    { signal: controller.signal },
  );
  return () => controller.abort();
}
