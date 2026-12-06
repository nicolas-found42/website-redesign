import { questions, results } from "./content";
/** Source scoring preserved: four 1–3 answers, thresholds 6 and 9. */
export const readinessResult = (answers: number[]) =>
  results[
    answers.reduce((a, b) => a + b, 0) >= 9
      ? 2
      : answers.reduce((a, b) => a + b, 0) >= 6
        ? 1
        : 0
  ];
export { scorecardQuestions, scorecardResult } from "./readiness";
import { mountReadiness } from "./readiness-view";

/** Keeps both assessments mounted as the visitor moves between rooms. */
export function mountInteractions(root: HTMLElement) {
  const controller = new AbortController();
  const { signal } = controller;
  const initialized = new WeakSet<HTMLElement>();
  const mountWorksheet = () => {
    const scoreHost = root.querySelector<HTMLElement>("#scorecard-app");
    if (scoreHost && !initialized.has(scoreHost)) {
      mountReadiness(scoreHost, signal);
      initialized.add(scoreHost);
    }
  };
  mountWorksheet();
  let step = 0;
  let answers: number[] = [];
  let host = root.querySelector<HTMLElement>("#assessment");
  const workflowReset = `<details class="console-reset">
    <summary>Start again</summary>
    <p>Starting again clears your four answers and closes this result.</p>
    <button type="button" class="action" data-retake>Clear answers and start again</button>
  </details>`;
  function renderAssessment(focus = false) {
    if (!host) return;
    const done = step === questions.length;
    const result = readinessResult(answers);
    const q = questions[step];
    host.innerHTML = `<div class="assessment-rail note">Workflow preview <span>${done ? "Result" : `${step + 1} / 4`}</span></div><div class="assessment-body">${done ? `<p class="note">Your result</p><h3 tabindex="-1">${result.title}</h3><p>${result.body}</p><div class="form-actions"><a class="action" href="#contact">Plan the next step&nbsp;→</a></div>${workflowReset}` : `<h3 tabindex="-1">${q.text}</h3><div class="answer-options">${q.options.map((t, i) => `<button class="answer" data-answer="${i + 1}">${t}<span aria-hidden="true">→</span></button>`).join("")}</div>${step > 0 ? '<button class="link" data-back>← Back</button>' : ""}`}</div>`;
    if (focus) host.querySelector("h3")?.focus({ preventScroll: true });
  }
  renderAssessment();
  if (host) initialized.add(host);
  root.addEventListener(
    "foundryroutechange",
    () => {
      mountWorksheet();
      host = root.querySelector<HTMLElement>("#assessment");
      if (host && !initialized.has(host)) {
        renderAssessment();
        initialized.add(host);
      }
    },
    { signal },
  );
  root.addEventListener(
    "click",
    (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>(
        "button",
      );
      if (!target) return;
      if (target.hasAttribute("data-answer")) {
        answers = [...answers.slice(0, step), Number(target.dataset.answer)];
        step++;
        renderAssessment(true);
      } else if (target.hasAttribute("data-back")) {
        step--;
        renderAssessment(true);
      } else if (target.hasAttribute("data-retake")) {
        step = 0;
        answers = [];
        renderAssessment(true);
      }
    },
    { signal },
  );
  return () => {
    controller.abort();
  };
}
