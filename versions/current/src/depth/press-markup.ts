import { sitePath } from "../paths";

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

export const pressReadingMode = `<label class="press-reading"><input type="checkbox" data-reading-mode hidden> Reading view</label>`;
