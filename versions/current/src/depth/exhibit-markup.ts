import { sitePath } from "../paths";

const studies = {
  workshops: {
    label: "Workshops",
    object: "The composing square",
    description:
      "A red square lines up a practice sheet against a folded lesson plan.",
    action: "Place the square",
  },
  workflows: {
    label: "Workflows",
    object: "The alignment jig",
    description:
      "A red alignment bar sets two paper guides between source and output cards.",
    action: "Align the guides",
  },
  automations: {
    label: "Automations",
    object: "The review press",
    description:
      "A red hand press stamps a work packet before it leaves the rails.",
    action: "Press to review",
  },
  diligence: {
    label: "Private equity",
    object: "The diligence frame",
    description:
      "A red review frame isolates one part of a stepped stack of diligence papers.",
    action: "Move the frame",
  },
  portfolio: {
    label: "Portfolio companies",
    object: "The operating staircase",
    description:
      "A red strip carries the same operating pattern across three stacks of different heights.",
    action: "Lift the pattern",
  },
  software: {
    label: "Software companies",
    object: "The feedback sorter",
    description:
      "Three red markers sort layers of customer-feedback cards into three lanes.",
    action: "Sort the signals",
  },
  resources: {
    label: "Resources",
    object: "The reference deck",
    description:
      "A red tab pulls a working reference card out of a charcoal slipcase.",
    action: "Pull a card",
  },
  about: {
    label: "About",
    object: "The operator’s compass",
    description:
      "A red needle turns against a dial pressed into a paper and charcoal compass.",
    action: "Set direction",
  },
  blog: {
    label: "Blog",
    object: "The proof roller",
    description:
      "A red ink roller travels toward a printed proof on the table.",
    action: "Roll the proof",
  },
};

export type Study = keyof typeof studies;
const collectionStudies = ["workshops", "workflows", "automations"] as const;
export const studyInfo = (study: Study) => studies[study];
export const isStudy = (value: string): value is Study =>
  Object.hasOwn(studies, value);
export const studyAsset = (study: Study, extension: "glb" | "webp") =>
  sitePath(`assets/3d/${study}.${extension}`);

export function paperMiniature(study: Study) {
  return `<div class="paper-mini" aria-hidden="true"><img src="${studyAsset(study, "webp")}" alt="" width="840" height="840" loading="lazy" decoding="async"></div>`;
}

export function workingObjects(first: Study, collection = false) {
  const { object, description, action } = studyInfo(first);
  const choices = collectionStudies.map(
    (study) =>
      `<button type="button" data-exhibit-choice="${study}" aria-label="Show ${studyInfo(study).label} study" aria-pressed="${study === first}">${studyInfo(study).label}</button>`,
  );
  return `<figure class="exhibit" data-exhibit data-study="${first}">
  <div class="exhibit-ground">
    <div class="exhibit-stage">
      <img data-exhibit-poster src="${studyAsset(first, "webp")}" width="840" height="840" alt="${description}" decoding="async">
    </div>
  </div>
  ${collection ? `<div class="exhibit-choices" role="group" aria-label="Choose a working object" hidden>${choices.join("")}</div>` : ""}
  <figcaption class="exhibit-caption">
    <span class="exhibit-name" data-exhibit-name>${object}</span>
    <div class="exhibit-tools" role="group" aria-label="Explore this object" hidden>
      <button type="button" data-exhibit-act>${action}</button>
      <button type="button" data-exhibit-turn aria-label="Turn object 45 degrees">Turn <span aria-hidden="true">↻</span></button>
    </div>
    <span class="exhibit-status sr-only" role="status"></span>
  </figcaption>
</figure>`;
}

/** Interactive label registered to the red index built into the Blender shell. */
export const folioGrip = (target: string) =>
  `<a class="folio-grip" href="#${target}" aria-label="Go to the next section">Next <span aria-hidden="true">↓</span></a>`;
