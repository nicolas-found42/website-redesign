import { sitePath } from "../paths";
import { destinationRegister } from "../content";

const directoryRoutes = [
  ["resources", "Free resources", "resources/"],
  ["services", "Services", "services/"],
  ["private-equity", "Private equity", "industries/private-equity/"],
  [
    "portfolio-companies",
    "Portfolio companies",
    "industries/portfolio-companies/",
  ],
  ["b2b-saas", "Software companies", "industries/b2b-saas/"],
  ["about", "About", "about/"],
  ["blog", "Blog", "blog/"],
] as const;

function directoryLinks() {
  return `${directoryRoutes
    .map(
      ([key, name, path]) =>
        `<a href="${sitePath(path)}" data-world-key="directory-${key}">${name}</a>`,
    )
    .join("")}
    <a href="${destinationRegister.liveInquiry}" data-dialog="contact" data-world-key="directory-contact">Talk to us</a>
    <a href="${sitePath("../")}" data-world-key="directory-versions">All versions</a>
    <a href="${sitePath()}" data-world-key="directory-home">Found42 home</a>`;
}

export function directoryKeys() {
  return `<nav class="world-directory" data-world-directory aria-label="Found42 directory">
    <button type="button" data-world-key="directory">Site directory</button>
    <button type="button" data-world-key="directory-close">Close directory</button>
    ${directoryLinks()}
  </nav>`;
}

export function stillDirectory(className = "company-directory") {
  return `<details class="${className}">
    <summary>Site directory</summary>
    <nav aria-label="Found42 directory">${directoryLinks()}</nav>
  </details>`;
}

export function pressStage(chapter?: string) {
  const stills = chapter
    ? [["--chapter", ""]]
    : [
        ["", ""],
        ["--workflows", "-workflows"],
        ["--dispatch", "-dispatch"],
      ];
  return `<div class="press-stage" data-press-stage>
  ${stills
    .map(
      ([
        name,
        file,
      ]) => `<picture class="press-still ${name ? "press-still" + name : ""}">
   <source media="(max-width: 700px)" srcset="${sitePath(`assets/3d/${chapter ?? "foundry"}-portrait${file}.webp`)}">
   <img alt="" src="${sitePath(`assets/3d/${chapter ?? "foundry"}-landscape${file}.webp`)}" width="480" height="270"${file ? ' loading="lazy"' : ""}>
  </picture>`,
    )
    .join("")}
  ${directoryKeys()}
  <p class="press-announcement" role="status"></p>
 </div>`;
}

export function dispatchLinks(home: boolean) {
  return `<a href="${home ? "#press-workflows" : sitePath("#press-workflows")}" data-press-key="return-assembly" data-press-controls="dispatch">Return to assembly</a>
  <a href="${sitePath("resources/#scorecard")}" data-press-key="scorecard" data-press-controls="dispatch">AI Readiness Scorecard</a>
  <a href="${sitePath("resources/#toolkit")}" data-press-key="toolkit" data-press-controls="dispatch">C-Level AI Toolkit</a>
  <a href="${sitePath("resources/#playbook")}" data-press-key="playbook" data-press-controls="dispatch">AI Failure Modes Playbook</a>
  <a href="${sitePath("resources/#starter-files")}" data-press-key="library" data-press-controls="dispatch">Claude skill packages</a>
  <a href="${sitePath("resources/#course")}" data-press-key="course" data-press-controls="dispatch">Strategic Advisor lesson</a>`;
}
