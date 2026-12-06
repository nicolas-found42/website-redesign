import { sitePath } from "../paths";
import { directoryKeys, stillDirectory } from "../depth/press-markup";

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

function companyMarks(duplicate = false) {
  return companies
    .map((company) => {
      const image = `<img src="${sitePath(`assets/logos/${company.file}`)}" alt="${duplicate ? "" : company.name}" width="${company.width}" height="${company.height}" decoding="async">`;
      const mark =
        "tile" in company
          ? `<span class="company-logo-tile">${image}</span>`
          : image;
      /* The name is shown, never only implied by the mark. It carries the
         official entities as written above. The looping copy repeats the marks
         for the eye alone, so its label is removed from the accessibility tree
         and the visible list still announces each name once. */
      const name = `<span class="company-logo-name" aria-hidden="true">${company.name}</span>`;
      return `<li class="company-logo company-logo--${company.file.replace(/\.\w+$/, "")}">${mark}${name}</li>`;
    })
    .join("");
}

export function companiesSection() {
  return `<section id="companies" class="companies wrap" aria-labelledby="companies-title">
   ${directoryKeys()}
   <div>
    <h2 id="companies-title" class="companies-title">Teams we have worked with</h2>
    <label class="company-view"><input type="checkbox" data-company-static> Stop scrolling and show all organizations</label>
    ${stillDirectory()}
   </div>
   <div class="company-strip"><div class="company-track">
    <ul class="company-logos" role="list">${companyMarks()}</ul>
    <ul class="company-logos" aria-hidden="true">${companyMarks(true)}</ul>
   </div></div>
  </section>`;
}
