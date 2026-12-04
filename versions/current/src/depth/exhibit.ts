import type { PageMotion } from "../motion-preference";
import { isStudy, studyAsset, studyInfo } from "./exhibit-markup";

type View = ReturnType<typeof import("./model-view").openModelView>;

function mountExhibit(
  exhibit: HTMLElement,
  motion: PageMotion,
  review: boolean,
) {
  const stage = exhibit.querySelector<HTMLElement>(".exhibit-stage")!;
  let poster = exhibit.querySelector<HTMLImageElement>(
    "[data-exhibit-poster]",
  )!;
  const name = exhibit.querySelector<HTMLElement>("[data-exhibit-name]")!;
  const tools = exhibit.querySelector<HTMLElement>(".exhibit-tools")!;
  const act = tools.querySelector<HTMLButtonElement>("[data-exhibit-act]")!;
  const turn = tools.querySelector<HTMLButtonElement>("[data-exhibit-turn]")!;
  const status = exhibit.querySelector<HTMLElement>(".exhibit-status")!;
  const choices = exhibit.querySelector<HTMLElement>(".exhibit-choices");
  const initial = exhibit.dataset.study ?? "";
  if (!isStudy(initial)) return () => {};

  let study = initial;
  let selection = 0;
  let view: View | undefined;
  let request: AbortController | undefined;
  let frame = 0;
  let drag: { pointer: number; x: number; angle: number } | undefined;
  let posterEffect: Animation | undefined;
  let angle = 0;
  let nextAngle = 0;
  let engaged = 0;
  let nextEngaged = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const settle = () => {
    stop();
    posterEffect?.cancel();
    angle = nextAngle;
    engaged = nextEngaged;
    view?.pose(angle, engaged);
  };
  const sync = () => {
    stop();
    if (motion.matches || document.hidden) return settle();
    const fromAngle = angle;
    const fromEngaged = engaged;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 540);
      const ease = 1 - (1 - progress) ** 3;
      angle = fromAngle + (nextAngle - fromAngle) * ease;
      engaged = fromEngaged + (nextEngaged - fromEngaged) * ease;
      view?.pose(angle, engaged);
      frame = progress < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  };

  const resetView = () => {
    stop();
    posterEffect?.cancel();
    drag = undefined;
    request?.abort();
    request = undefined;
    view?.dispose();
    view = undefined;
    stage.classList.remove("has-model");
    angle = nextAngle = 0;
    engaged = nextEngaged = 0;
    act.setAttribute("aria-pressed", "false");
    tools.removeAttribute("aria-busy");
  };

  const announce = (message: string, show = false) => {
    status.textContent = message;
    status.toggleAttribute("data-visible", show);
  };

  const reportFailure = () => {
    resetView();
    announce(
      "The interactive view could not open. The still is available.",
      true,
    );
  };

  const ensureView = async () => {
    if (view || request) return;
    const pending = new AbortController();
    request = pending;
    tools.setAttribute("aria-busy", "true");
    announce("Opening the interactive view.", true);
    try {
      const { prepareModel, openModelView } = await import("./model-view");
      if (pending.signal.aborted) return;
      const model = await prepareModel(
        studyAsset(study, "glb"),
        pending.signal,
      );
      view = openModelView(stage, model, reportFailure);
      stage.classList.add("has-model");
      act.setAttribute("aria-pressed", String(Boolean(nextEngaged)));
      announce("Interactive view ready.");
      sync();
    } catch {
      if (!pending.signal.aborted) reportFailure();
    } finally {
      if (request === pending) {
        request = undefined;
        tools.removeAttribute("aria-busy");
      }
    }
  };

  const select = async (event: Event) => {
    const choice = (event.target as Element).closest<HTMLButtonElement>(
      "button[data-exhibit-choice]",
    );
    const next = choice?.dataset.exhibitChoice ?? "";
    if (!isStudy(next)) return;
    const ticket = ++selection;
    if (study === next) {
      announce(studyInfo(study).object);
      return;
    }
    resetView();
    const info = studyInfo(next);
    const replacement = new Image(
      Number(poster.getAttribute("width")),
      Number(poster.getAttribute("height")),
    );
    replacement.dataset.exhibitPoster = "";
    replacement.decoding = "async";
    replacement.alt = info.description;
    const loaded = new Promise<void>((resolve, reject) => {
      replacement.addEventListener("load", () => resolve(), { once: true });
      replacement.addEventListener("error", reject, { once: true });
    });
    replacement.src = studyAsset(next, "webp");
    announce(`Opening ${info.label.toLowerCase()} study.`, true);
    try {
      await loaded;
      await replacement.decode();
    } catch {
      if (ticket === selection)
        announce(
          "This study could not open. The current still is available.",
          true,
        );
      return;
    }
    if (ticket !== selection) return;
    resetView();
    study = next;
    exhibit.dataset.study = study;
    poster.replaceWith(replacement);
    poster = replacement;
    name.textContent = info.object;
    act.textContent = info.action;
    choices
      ?.querySelector("[aria-pressed=true]")
      ?.setAttribute("aria-pressed", "false");
    choice?.setAttribute("aria-pressed", "true");
    announce(info.object);
    if (review || motion.matches) return;
    posterEffect?.cancel();
    posterEffect = poster.animate(
      [
        {
          opacity: 0.28,
          transform: "translateY(10px) rotate(-2deg) scale(.96)",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration: 470, easing: "cubic-bezier(.2,.7,.2,1)" },
    );
  };

  const onTurn = () => {
    nextAngle += Math.PI / 4;
    if (view) sync();
    else void ensureView();
  };
  const onAct = () => {
    nextEngaged = nextEngaged ? 0 : 1;
    if (!view) {
      void ensureView();
      return;
    }
    act.setAttribute("aria-pressed", String(Boolean(nextEngaged)));
    sync();
  };
  const startDrag = (event: PointerEvent) => {
    if (!view || motion.matches || event.button !== 0 || drag) return;
    stop();
    drag = { pointer: event.pointerId, x: event.clientX, angle };
    stage.setPointerCapture(event.pointerId);
  };
  const dragTo = (event: PointerEvent) => {
    if (motion.matches || !drag || event.pointerId !== drag.pointer) return;
    angle = nextAngle = drag.angle + (event.clientX - drag.x) * 0.014;
    view?.pose(angle, engaged);
  };
  const endDrag = (event: PointerEvent) => {
    if (drag?.pointer !== event.pointerId) return;
    drag = undefined;
    sync();
  };

  const choose = (event: Event) => {
    void select(event);
  };

  if (choices) {
    choices.hidden = false;
    choices.addEventListener("click", choose);
  }
  if (!review) {
    tools.hidden = false;
    act.setAttribute("aria-pressed", "false");
    turn.addEventListener("click", onTurn);
    act.addEventListener("click", onAct);
    stage.addEventListener("pointerdown", startDrag);
    stage.addEventListener("pointermove", dragTo);
    stage.addEventListener("lostpointercapture", endDrag);
    motion.addEventListener("change", settle);
    document.addEventListener("visibilitychange", settle);
  }

  return () => {
    selection++;
    resetView();
    posterEffect?.cancel();
    choices?.removeEventListener("click", choose);
    turn.removeEventListener("click", onTurn);
    act.removeEventListener("click", onAct);
    stage.removeEventListener("pointerdown", startDrag);
    stage.removeEventListener("pointermove", dragTo);
    stage.removeEventListener("lostpointercapture", endDrag);
    motion.removeEventListener("change", settle);
    document.removeEventListener("visibilitychange", settle);
  };
}

export function mountExhibits(
  root: HTMLElement,
  motion: PageMotion,
  review: boolean,
) {
  const exhibits = [...root.querySelectorAll<HTMLElement>("[data-exhibit]")];
  const dispose = exhibits.map((element) =>
    mountExhibit(element, motion, review),
  );
  return () => dispose.forEach((close) => close());
}
