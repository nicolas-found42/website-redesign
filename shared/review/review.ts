import { sectionGloss } from "./target-meta";
import { reviewTabCapture, screenshotFile } from "./screenshot";
import type { Screenshot } from "./model";
import css from "./review.css?inline";
import { submitDrafts, sendLabel, submissionUrl } from "./submission";
import { sitePath } from "./paths";
import { endReviewSession } from "./activation";
import { versionSite } from "./submission-contract";
import { versionSlug } from "./paths";
import { createStore, storageKey, newId, type FeedbackItem } from "./store";
import {
  currentPage,
  describe,
  elementKind,
  pageSections,
  pageTargets,
  resolve,
  sectionName,
  sectionOf,
  snap,
  targetLabel,
  visibleText,
  widen,
  type Target,
} from "./target";
import { feedbackFile, kindNames, priorityNames, summarize } from "./export";
import {
  applyTarget,
  esc,
  fillForm,
  formMarkup,
  readForm,
  showErrors,
  syncForm,
} from "./form";

const phone = matchMedia("(max-width: 700px)");
const compactWidth = 560;
const compactHeight = 420;
const compactBar = matchMedia(
  `(max-width: ${compactWidth}px) and (max-height: 740px), (max-height: ${compactHeight}px)`,
);

/** The warning every surface carries. Sending is impossible without reading it. */
const publicNotice =
  "Your feedback, name and any screenshots will be posted publicly on GitHub.";
const missingTarget =
  "This part of the page has changed. Open My feedback to edit the draft, or use Add feedback to select a different part.";

/**
 * Beside the warning, the plain-English answer to "what does public mean?".
 * Native `<details>`: keyboard reachable, openable without JavaScript.
 */
const noticeDetail = (
  style: string,
) => `<details data-notice-detail style="${style}">
  <summary style="cursor:pointer;display:inline;font-weight:650;text-decoration:underline;text-underline-offset:2px">What does “publicly on GitHub” mean?</summary>
  <div class="notice-detail-body">
    <p style="margin:6px 0 0">Anyone can read your feedback, the name you enter, and details about the page and what you selected. A first name is enough. Screenshots can become public as soon as you send, even before the issue appears.</p>
  <p style="margin:6px 0 0">You can send feedback without entering an email address or signing in. Leave private information out of your feedback and screenshots.</p>
  </div>
</details>`;
/**
 * The explainer sits on the warning's own line, so the resting bar keeps the
 * height it had before this copy existed and the page reserves the same space.
 */
const barNoticeStyle =
  "display:inline-block;font-weight:inherit;max-width:none;padding:0;color:#d4d3cc;font-size:0.75rem";
/** The explainer inside a panel, where it sits with other muted hints. */
const panelNoticeStyle = "max-width:60ch;font-size:0.8125rem;color:#5e5e58";

/** Where an item points, as context a reviewer reads — never a raw sitemap id. */
const whereLine = (target: FeedbackItem["target"]) =>
  [target.pageName, sectionGloss(target.section), targetLabel(target)]
    .filter(Boolean)
    .join(" · ");

const targetReason = "tool-reason";
const panelClose =
  '<div class="panel-close"><button type="button" class="close" data-act="close" aria-label="Close">×</button></div>';

/**
 * Review mode: the team points at the exact thing on the page they mean and
 * says precisely what should change. It lives in its own shadow root so the
 * site's styles never reach it and it never shows up in what it reviews.
 * Returns a disposer that removes all of it; saved feedback stays saved.
 */
export function mountReview() {
  const store = createStore();
  const capture = reviewTabCapture();
  const sceneViewport = document.querySelector<HTMLElement>(
    "#app[data-immersive]",
  );
  const fixedViewport =
    sceneViewport || document.getElementById("current-entry");
  const host = document.createElement("div");
  host.id = "found42-review";
  host.toggleAttribute("data-immersive-review", !!sceneViewport);
  // Lenis leaves wheel events inside the panels to scroll the panels.
  host.setAttribute("data-lenis-prevent", "");
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${css}</style>
<div class="review">
  <div class="bar" role="region" aria-label="Review mode">
    <div class="bar-idle">
      <p class="bar-title"><span class="dot" aria-hidden="true"></span>Review mode<span class="bar-version"> · version <strong>${esc(versionSlug)}</strong></span></p>
      <button type="button" class="primary" data-act="pick">Add feedback</button>
      <button type="button" data-act="list">My feedback <span class="count" data-count>0</span></button>
      <button type="button" data-act="more" popovertarget="review-options" aria-label="More review actions" hidden>More</button>
      <div class="bar-extra" id="review-options" role="group" aria-label="More review actions">
        <div class="bar-notice-row"><p class="bar-notice" id="review-public-notice">${publicNotice}</p>${noticeDetail(barNoticeStyle)}</div>
        <p class="bar-warning" data-sending-warning hidden>Sending to the team isn’t switched on yet. You can still write and save feedback here, then copy or download it to send by email.</p>
        <p class="bar-warning" data-warning hidden>This browser can’t keep feedback when you leave this page. To keep a copy, open My feedback and choose Download a copy.</p>
        <div class="bar-commands">
          <button type="button" data-act="send" aria-describedby="review-public-notice" disabled>Send 0 feedback items</button>
          <button type="button" data-act="receipt" hidden>Last receipt</button>
          <button type="button" class="quiet" data-act="exit">Exit</button>
        </div>
      </div>
    </div>
    <div class="bar-picking" hidden>
      <p><span class="wide-pick-hint">Click the part you want to change, or choose it from a list.</span><span class="compact-pick-hint">Pick on page</span></p>
      <button type="button" data-act="pick-list">Choose from a list</button>
      <button type="button" data-act="cancel-pick">Cancel</button>
    </div>
  </div>
  <div class="highlight" data-highlight hidden><span class="highlight-label" data-highlight-label></span></div>
  <div class="pins" data-pins></div>
  <dialog class="panel panel-list" data-panel="pick" aria-labelledby="pick-title">
    ${panelClose}
    <div class="panel-head">
      <h2 id="pick-title">Choose what to review</h2>
    </div>
    <form>
      <div class="panel-body">
        <label for="pick-target">Part of the page</label>
        <p class="hint" id="pick-hint">The list shows the parts you can review in this room. To give feedback elsewhere, open that room first.</p>
        <select id="pick-target" aria-describedby="pick-hint" required autofocus></select>
        <p data-pick-empty hidden>No parts are available in this room. Close the list and choose another room, or try again once this one opens.</p>
      </div>
      <div class="panel-foot">
        <button type="submit" class="primary">Give feedback on this part</button>
        <button type="button" data-act="close">Back to picking</button>
      </div>
    </form>
  </dialog>
  <dialog class="panel" data-panel="form" aria-labelledby="form-title"></dialog>
  <dialog class="panel panel-list" data-panel="list" aria-labelledby="list-title"></dialog>
  <dialog class="panel panel-list" data-panel="send" aria-labelledby="send-title"></dialog>
  <div class="toast" data-toast role="status" aria-live="polite"></div>
</div>`;
  document.body.append(host);
  const pageStyle = document.createElement("style");
  pageStyle.textContent =
    "html.found42-reviewing body{padding-bottom:var(--found42-review-space,112px)}html.found42-picking,html.found42-picking *{cursor:crosshair!important}";
  document.head.append(pageStyle);
  document.documentElement.classList.add("found42-reviewing");

  const $ = <T extends Element = HTMLElement>(selector: string) =>
    shadow.querySelector<T>(selector)!;
  const root = $(".review");
  const highlight = $("[data-highlight]");
  const pins = $("[data-pins]");
  const toast = $("[data-toast]");
  const pickPanel = $<HTMLDialogElement>('[data-panel="pick"]');
  const formPanel = $<HTMLDialogElement>('[data-panel="form"]');
  const listPanel = $<HTMLDialogElement>('[data-panel="list"]');
  const sendPanel = $<HTMLDialogElement>('[data-panel="send"]');
  let measuredPanel: HTMLDialogElement | undefined;
  function revealPanelFocus(panel: HTMLDialogElement) {
    const control = shadow.activeElement;
    if (
      !panel.open ||
      !panel.hasAttribute("data-flow-scroll") ||
      !(control instanceof HTMLElement) ||
      !panel.contains(control) ||
      control.closest(".panel-close")
    )
      return;
    const panelBox = panel.getBoundingClientRect();
    const controlBox = control.getBoundingClientRect();
    const scrollPadding =
      Number.parseFloat(getComputedStyle(panel).scrollPaddingBlockStart) || 0;
    const visibleTop = panelBox.top + scrollPadding;
    if (controlBox.bottom > panelBox.bottom)
      panel.scrollTop += controlBox.bottom - panelBox.bottom;
    else if (controlBox.top < visibleTop)
      panel.scrollTop += controlBox.top - visibleTop;
  }
  function syncPanelLayout() {
    if (!measuredPanel?.open) return;
    const head = measuredPanel.querySelector<HTMLElement>(".panel-head")!;
    const foot = measuredPanel.querySelector<HTMLElement>(".panel-foot")!;
    const textSize = Number.parseFloat(
      getComputedStyle(measuredPanel).fontSize,
    );
    const roomForBody =
      measuredPanel.clientHeight - head.offsetHeight - foot.offsetHeight;
    measuredPanel.toggleAttribute(
      "data-flow-scroll",
      roomForBody < 6 * textSize,
    );
    // Resizing the sheet can conceal a control without moving keyboard focus.
    revealPanelFocus(measuredPanel);
  }
  const panelLayout = new ResizeObserver(syncPanelLayout);
  function observePanelLayout(panel: HTMLDialogElement) {
    panelLayout.disconnect();
    measuredPanel = panel;
    panelLayout.observe(panel);
    for (const part of panel.querySelectorAll(".panel-head, .panel-foot"))
      panelLayout.observe(part);
    syncPanelLayout();
  }
  function showPanel(panel: HTMLDialogElement) {
    if (!panel.open) panel.showModal();
    observePanelLayout(panel);
  }
  for (const panel of [pickPanel, formPanel, listPanel, sendPanel]) {
    panel.addEventListener("focusin", () => {
      // Allow the browser's native focus scrolling first.
      requestAnimationFrame(() => revealPanelFocus(panel));
    });
    panel.addEventListener("close", () => {
      if (panel.open) return;
      panel.removeAttribute("data-flow-scroll");
      if (measuredPanel !== panel) return;
      panelLayout.disconnect();
      measuredPanel = undefined;
    });
  }
  const pickButton = $<HTMLButtonElement>('[data-act="pick"]');
  const pickListButton = $<HTMLButtonElement>('[data-act="pick-list"]');
  $("[data-warning]").hidden = store.persistent;
  // Said in the bar before anything is written, so the fallback never surprises.
  $("[data-sending-warning]").hidden = !!submissionUrl;
  let page = currentPage();
  const bar = $(".bar");
  const more = $('[data-act="more"]');
  const options = $("#review-options");
  const listButton = $<HTMLButtonElement>('.bar-idle [data-act="list"]');
  const barCommands = $(".bar-commands");
  function adaptBar() {
    const textScale =
      Number.parseFloat(getComputedStyle(document.documentElement).fontSize) /
      16;
    const availableWidth = innerWidth / textScale;
    const availableHeight = innerHeight / textScale;
    // Enlarged text can wrap across the scene on a narrow or short screen.
    const compact =
      compactBar.matches ||
      (textScale > 1 &&
        (availableWidth <= compactWidth || availableHeight <= compactHeight));
    const tight = compact && availableWidth <= 416 && availableHeight <= 416;
    const focused = shadow.activeElement;
    const focusMovesIntoMenu =
      compact && !options.hasAttribute("popover") && options.contains(focused);
    if (!compact && options.matches(":popover-open")) options.hidePopover();
    options.toggleAttribute("popover", compact);
    more.hidden = !compact;
    bar.toggleAttribute("data-tight", tight);
    if (tight !== barCommands.contains(listButton)) {
      if (tight) barCommands.prepend(listButton);
      else more.before(listButton);
      if (focused === listButton)
        (tight && !options.matches(":popover-open")
          ? more
          : listButton
        ).focus();
    }
    if (focused === more && !compact) listButton.focus({ preventScroll: true });
    else if (focusMovesIntoMenu) more.focus({ preventScroll: true });
  }
  const pageLayout = document.documentElement.style;
  function reserveBar() {
    const bounds = bar.getBoundingClientRect();
    if (fixedViewport) {
      if (!bounds.height) return;
      const inset = Math.ceil(innerHeight - bounds.top + 8);
      const previous = Number.parseFloat(
        pageLayout.getPropertyValue("--found42-review-inset"),
      );
      // Keep the scene still during picking unless enlarged text needs room.
      if (root.classList.contains("is-picking") && inset <= previous) return;
      pageLayout.setProperty("--found42-review-inset", `${inset}px`);
    }
    pageLayout.setProperty(
      "--found42-review-space",
      `${Math.ceil(bounds.height + 48)}px`,
    );
  }
  function syncBarLayout() {
    adaptBar();
    reserveBar();
  }
  let barLayoutFrame = 0;
  function queueBarLayout() {
    if (barLayoutFrame) return;
    barLayoutFrame = requestAnimationFrame(() => {
      barLayoutFrame = 0;
      syncBarLayout();
    });
  }
  const barLayout = new ResizeObserver(queueBarLayout);
  barLayout.observe(bar);
  window.addEventListener("resize", queueBarLayout);
  syncBarLayout();

  /* ── Highlight ── */
  let highlighted: Element | null = null;
  const readyRoom = "[data-scene-ready]:not([hidden])";
  const targetBox = (el: Element | null | undefined) => {
    const room = sceneViewport && el?.closest("[data-scene-room]");
    if (room && !room.matches(readyRoom)) return;
    return el?.getBoundingClientRect();
  };
  const placeHighlight = () => {
    const box = targetBox(highlighted);
    highlight.hidden = !box || (!box.width && !box.height);
    if (!box) return;
    Object.assign(highlight.style, {
      top: `${box.top}px`,
      left: `${box.left}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    highlight.classList.toggle("label-below", box.top < 28);
  };
  const showHighlight = (el: Element | null, selected = false) => {
    highlight.classList.toggle("is-selected", selected);
    if (el && el !== highlighted)
      $("[data-highlight-label]").textContent = targetLabel({
        element: elementKind(el),
        text: visibleText(el),
      });
    highlighted = el;
    placeHighlight();
  };

  let submitting = false;
  let sentCount = 0;
  let sendTotal = 0;

  const syncSendButtons = () => {
    const count = store.items().length;
    shadow
      .querySelectorAll<HTMLButtonElement>('[data-act="send"]')
      .forEach((button) => {
        button.disabled = submitting || !count;
        button.textContent = submitting ? "Sending…" : sendLabel(count);
      });
    $('[data-act="receipt"]').hidden = !store.receipts().length;
    if (sendPanel.dataset.mode === "receipt")
      sendPanel
        .querySelectorAll<HTMLButtonElement>(
          '[data-act="copy-text"], [data-act="download"]',
        )
        .forEach((button) => {
          button.disabled = !count;
        });
    $("[data-warning]").hidden = store.persistent;
  };

  /* ── Pins: where saved feedback on this page points ── */
  const drawPins = () => {
    const items = store.items();
    $("[data-count]").textContent = String(items.length);
    syncSendButtons();
    pins.innerHTML = items
      .map((item, i) =>
        item.target.page === page
          ? `<button type="button" class="pin" data-pin="${item.id}" data-selector="${esc(item.target.selector)}" aria-label="Feedback ${i + 1}: ${esc(kindNames[item.change.kind])} on ${esc(targetLabel(item.target))}">${i + 1}</button>`
          : "",
      )
      .join("");
    placePins();
  };
  const placePins = () =>
    pins.querySelectorAll<HTMLElement>(".pin").forEach((pin) => {
      const box = targetBox(resolve(pin.dataset.selector!));
      // A pin for something scrolled away hides rather than piling up at an edge.
      pin.hidden =
        !box ||
        (!box.width && !box.height) ||
        box.bottom < 0 ||
        box.top > innerHeight;
      if (!box) return;
      pin.style.top = `${Math.max(4, box.top - 10)}px`;
      pin.style.left = `${Math.min(innerWidth - 32, Math.max(4, box.left - 10))}px`;
    });

  let frame = 0;
  const place = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      placeHighlight();
      placePins();
    });
  };
  addEventListener("scroll", place, { passive: true });
  sceneViewport?.addEventListener("scroll", place, { passive: true });
  addEventListener("resize", place);
  const layout = new ResizeObserver(place);
  layout.observe(document.body);
  const roomLayout = sceneViewport && new MutationObserver(place);
  roomLayout?.observe(sceneViewport!, {
    subtree: true,
    attributeFilter: ["data-scene-ready", "hidden"],
  });

  const say = (message: string) => {
    const panelMessage = sendPanel.open
      ? sendPanel.querySelector<HTMLElement>("[data-send-message]")
      : null;
    if (panelMessage) {
      panelMessage.textContent = message;
      return;
    }
    toast.textContent = message;
    toast.classList.add("is-shown");
    clearTimeout(Number(toast.dataset.timer));
    toast.dataset.timer = String(
      setTimeout(() => toast.classList.remove("is-shown"), 4000),
    );
  };

  /* ── Picking ── */
  let picking = false;
  /** When picking again from an open form, the form resumes afterwards. */
  let resume = false;
  const fromReview = (event: Event) => event.composedPath().includes(host);
  /** The page's own background is not a thing anyone means. */
  const pointable = (el: EventTarget | null): el is Element =>
    el instanceof Element &&
    el !== document.body &&
    el !== document.documentElement;
  const pointMove = (event: PointerEvent) =>
    showHighlight(
      !fromReview(event) && pointable(event.target) ? snap(event.target) : null,
    );
  const pointFocus = (event: FocusEvent) => {
    if (!fromReview(event) && pointable(event.target))
      showHighlight(snap(event.target));
  };
  /** Presses on the page choose; they never follow a link or open anything. */
  const swallow = (event: Event) => {
    if (fromReview(event)) return;
    event.stopImmediatePropagation();
    if (event.type === "mousedown") event.preventDefault();
  };
  const pointChoose = (event: MouseEvent) => {
    if (fromReview(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!pointable(event.target)) return;
    stopPicking();
    pickButton.focus();
    choose(snap(event.target));
  };
  const pointKey = (event: KeyboardEvent) => {
    if (event.key === "Escape" && !pickPanel.open) {
      event.preventDefault();
      cancelPicking();
    } else if (
      (event.key === "Enter" || event.key === " ") &&
      !fromReview(event) &&
      pointable(document.activeElement)
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const picked = snap(document.activeElement);
      stopPicking();
      pickButton.focus();
      choose(picked);
    }
  };
  const swallowed = [
    "pointerdown",
    "pointerup",
    "mousedown",
    "mouseup",
    "auxclick",
    "dblclick",
  ];
  function startPicking() {
    if (options.matches(":popover-open")) options.hidePopover();
    const detail = bar.querySelector<HTMLDetailsElement>(
      "[data-notice-detail]",
    );
    if (detail) detail.open = false;
    picking = true;
    root.classList.add("is-picking");
    $(".bar-idle").hidden = true;
    $(".bar-picking").hidden = false;
    document.documentElement.classList.add("found42-picking");
    addEventListener("pointermove", pointMove, true);
    addEventListener("focusin", pointFocus, true);
    addEventListener("click", pointChoose, true);
    addEventListener("keydown", pointKey, true);
    swallowed.forEach((type) => addEventListener(type, swallow, true));
    pickListButton.focus();
  }
  function stopPicking() {
    if (!picking) return;
    picking = false;
    if (pickPanel.open) pickPanel.close();
    root.classList.remove("is-picking");
    $(".bar-idle").hidden = false;
    $(".bar-picking").hidden = true;
    document.documentElement.classList.remove("found42-picking");
    removeEventListener("pointermove", pointMove, true);
    removeEventListener("focusin", pointFocus, true);
    removeEventListener("click", pointChoose, true);
    removeEventListener("keydown", pointKey, true);
    swallowed.forEach((type) => removeEventListener(type, swallow, true));
    showHighlight(null);
  }
  function cancelPicking() {
    stopPicking();
    const resuming = resume && form;
    resume = false;
    if (resuming) showForm();
    else pickButton.focus();
  }

  const targetSelect = $<HTMLSelectElement>("#pick-target");
  let listedTargets: Element[] = [];
  function showPickList() {
    listedTargets = pageTargets(document);
    targetSelect.replaceChildren(new Option("Choose a part", ""));
    const groups = new Map<string, HTMLOptGroupElement>();
    for (const [index, element] of listedTargets.entries()) {
      const section = sectionName(sectionOf(element));
      let group = groups.get(section);
      if (!group) {
        group = document.createElement("optgroup");
        group.label = section;
        groups.set(section, group);
        targetSelect.append(group);
      }
      const label = targetLabel({
        element: elementKind(element),
        text: visibleText(element) || element.getAttribute("aria-label") || "",
      });
      group.append(new Option(label, String(index)));
    }
    $("[data-pick-empty]").hidden = listedTargets.length > 0;
    targetSelect.disabled = listedTargets.length === 0;
    $<HTMLButtonElement>('[data-panel="pick"] button[type="submit"]').disabled =
      targetSelect.disabled;
    showPanel(pickPanel);
  }

  pickPanel.addEventListener("submit", (event) => {
    event.preventDefault();
    const picked = listedTargets[Number(targetSelect.value)];
    if (!targetSelect.value || !picked?.isConnected) return;
    stopPicking();
    pickButton.focus();
    choose(picked);
  });
  pickPanel.addEventListener("close", () => {
    if (picking) pickListButton.focus();
  });

  /* ── The form ── */
  let selected: Element | null = null;
  /** Elements "Smaller area" steps back through after "Larger area". */
  let trail: Element[] = [];
  let target: Target | undefined;
  let editing: FeedbackItem | undefined;
  let form: HTMLFormElement | null = null;
  let screenshot: Screenshot | undefined;
  let imageBusy = false;
  let imageGeneration = 0;
  let stopFormLayout: (() => void) | undefined;
  const viewport = window.visualViewport;
  const sizeViewport = () => {
    host.style.setProperty(
      "--review-viewport-height",
      `${viewport?.height ?? innerHeight}px`,
    );
    host.style.setProperty(
      "--review-keyboard-inset",
      `${Math.max(0, innerHeight - (viewport?.height ?? innerHeight) - (viewport?.offsetTop ?? 0))}px`,
    );
  };
  viewport?.addEventListener("resize", sizeViewport);
  viewport?.addEventListener("scroll", sizeViewport);
  sizeViewport();

  const pointTools = () => ({
    widen: !!selected && !!widen(selected),
    narrow: trail.length > 0,
    repick: editing ? editing.target.page === page : true,
  });

  /**
   * Names each target tool by its effect and never leaves a dead grey button:
   * an impossible tool is renamed for the reviewer, described by its reason and
   * explained on screen, while keeping the stable accessible name the shipped
   * journey looks for.
   */
  function showTools() {
    if (!form) return;
    const can = pointTools();
    let reason = form.querySelector<HTMLElement>(
      `[data-reason="${targetReason}"]`,
    );
    if (!reason) {
      reason = document.createElement("p");
      reason.className = "tool-reason";
      reason.dataset.reason = targetReason;
      reason.id = targetReason;
      reason.style.cssText =
        "margin:6px 0 0;color:#5e5e58;font-size:0.8125rem;display:none";
      form.querySelector(".target-tools")?.after(reason);
    }
    const tools: { act: string; name: string; impossible: string }[] = [
      {
        act: "wider",
        name: "Larger area — select a bigger part of the page",
        impossible: "nothing larger to select here",
      },
      {
        act: "narrower",
        name: "Smaller area — go back to the smaller part",
        impossible: "already the smallest part of this selection",
      },
      {
        act: "repick",
        name: "Pick again — choose a different part of the page",
        impossible: "this page isn’t open for picking",
      },
    ];
    for (const tool of tools) {
      const button = form.querySelector<HTMLButtonElement>(
        `[data-act="${tool.act}"]`,
      );
      if (!button) continue;
      const enabled =
        tool.act === "wider"
          ? can.widen
          : tool.act === "narrower"
            ? can.narrow
            : can.repick;
      button.disabled = !enabled;
      button.setAttribute(
        "aria-label",
        enabled ? tool.name : `${tool.name} — ${tool.impossible}`,
      );
      // #125: an impossible tool is never a silent grey pill. It stays put and
      // self-explaining instead of vanishing, so the shipped journey can still
      // find it, name it and assert its disabled state.
      if (enabled) button.removeAttribute("aria-describedby");
      else button.setAttribute("aria-describedby", targetReason);
    }
    reason.textContent =
      !can.widen && !can.narrow
        ? "You’ve reached the smallest and largest part of this selection."
        : !can.widen
          ? "There’s nothing larger around this to select."
          : !can.narrow
            ? "Already the smallest part of this selection."
            : "";
    reason.style.display = !can.widen || !can.narrow ? "block" : "none";
  }

  /** Brings the chosen element into view beside the panel, not under it. */
  const reveal = (el: Element) => {
    const box = el.getBoundingClientRect();
    const header =
      document.querySelector(".site-header")?.getBoundingClientRect().height ??
      0;
    const room = phone.matches ? innerHeight * 0.22 : innerHeight;
    if (box.top < header || box.top > header + room - 40) {
      const offset = box.top - header - 16;
      if (sceneViewport?.contains(el))
        sceneViewport.scrollBy({ top: offset, behavior: "instant" });
      else scrollTo({ top: scrollY + offset });
    }
    formPanel.classList.toggle(
      "dock-left",
      box.left + box.width / 2 > innerWidth / 2,
    );
  };

  let waitingForRoom: MutationObserver | undefined;
  let targetFrame = 0;
  /** Saved feedback can point to an inactive room in the current viewport. */
  function withVisibleTarget(element: Element, ready: () => void) {
    waitingForRoom?.disconnect();
    cancelAnimationFrame(targetFrame);
    const room = element.closest<HTMLElement>("[data-scene-room]");
    if (!sceneViewport || !room || room.matches(readyRoom)) {
      ready();
      return;
    }
    waitingForRoom = new MutationObserver(() => {
      if (!room.matches(readyRoom)) return;
      waitingForRoom?.disconnect();
      targetFrame = requestAnimationFrame(ready);
    });
    waitingForRoom.observe(room, {
      attributes: true,
      attributeFilter: ["data-scene-ready", "hidden"],
    });
    sceneViewport.dispatchEvent(
      new CustomEvent("found42reviewreveal", {
        detail: element instanceof HTMLElement ? element : room,
      }),
    );
  }

  function choose(el: Element, keepTrail = false) {
    if (!keepTrail) trail = [];
    selected = el;
    target = describe(el);
    screenshot = undefined;
    imageGeneration++;
    if (!form || !resume) newForm();
    resume = false;
    applyTarget(form!, target, pointTools());
    showTools();
    showScreenshot();
    showForm();
  }

  function newForm(item?: FeedbackItem) {
    stopFormLayout?.();
    editing = item;
    screenshot = item?.screenshot;
    imageGeneration++;
    formPanel.innerHTML = formMarkup({
      askName: !store.reviewer(),
      persistent: store.persistent,
      sections: pageSections(),
    });
    form = formPanel.querySelector("form")!;
    form.querySelector(".current")!.classList.add("is-pinned");
    const body = form.querySelector<HTMLElement>(".panel-body")!;
    const showMore = () =>
      body.classList.toggle(
        "has-more",
        body.scrollTop + body.clientHeight < body.scrollHeight - 1,
      );
    const resizing = new ResizeObserver(showMore);
    resizing.observe(body);
    const changing = new MutationObserver(showMore);
    changing.observe(body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
    body.addEventListener("scroll", showMore);
    stopFormLayout = () => {
      resizing.disconnect();
      changing.disconnect();
      body.removeEventListener("scroll", showMore);
    };
    form.addEventListener("change", (event) => {
      if ((event.target as HTMLInputElement).name === "kind")
        form!.dataset.kindChosen = "yes";
      syncForm(form!);
    });
    // An answered field stops saying what it was missing.
    const answered = (event: Event) => {
      const { name } = event.target as HTMLInputElement;
      const error = form!.querySelector(`#e-${name}`);
      if (error) error.textContent = "";
      (event.target as Element).removeAttribute("aria-invalid");
    };
    form.addEventListener("input", answered);
    form.addEventListener("change", answered);
    form.addEventListener("submit", save);
    form
      .querySelector<HTMLInputElement>("#f-screenshot")!
      .addEventListener("change", (event) => {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (file) void changeScreenshot(() => screenshotFile(file));
      });
    form.querySelector<HTMLButtonElement>('[data-act="capture"]')!.disabled =
      !capture.available || !selected;
    if (!capture.available)
      form.querySelector<HTMLElement>("[data-capture-hint]")!.textContent =
        "Native tab capture is unavailable here. Attach a screenshot file or continue with written feedback.";
    showScreenshot();
  }

  function showScreenshot() {
    if (!form || !target) return;
    const preview = form.querySelector<HTMLElement>(
      "[data-screenshot-preview]",
    )!;
    preview.replaceChildren();
    if (screenshot?.dataUrl) {
      const image = document.createElement("img");
      image.src = screenshot.dataUrl;
      image.alt = `Screenshot of ${target.element} in ${sectionGloss(target.section)} on ${target.pageName}`;
      preview.append(image);
      const caption = document.createElement("p");
      caption.className = "hint";
      caption.textContent = `${screenshot.source === "tab" ? "Native tab capture" : "Attached screenshot — check that target and reviewed state match"}. ${screenshot.width} × ${screenshot.height}.`;
      preview.append(caption);
    }
    form.querySelector<HTMLButtonElement>(
      '[data-act="remove-screenshot"]',
    )!.hidden = !screenshot;
  }

  async function changeScreenshot(load: () => Promise<Screenshot>) {
    if (!form || imageBusy) return;
    const current = form;
    const generation = ++imageGeneration;
    imageBusy = true;
    const status = current.querySelector<HTMLElement>(
      "[data-screenshot-status]",
    )!;
    status.textContent = "Preparing screenshot…";
    current
      .querySelectorAll<HTMLButtonElement | HTMLInputElement>(
        "button, #f-screenshot",
      )
      .forEach((control) => {
        control.dataset.wasDisabled = String(control.disabled);
        control.disabled = true;
      });
    try {
      const next = await load();
      if (generation !== imageGeneration || form !== current) return;
      screenshot = next;
      if (next.source === "tab" && selected) {
        target = describe(selected);
        applyTarget(current, target, pointTools());
      }
      showScreenshot();
      status.textContent =
        "Screenshot ready. Inspect it before saving and sending.";
    } catch (error) {
      if (form === current)
        status.textContent =
          error instanceof Error
            ? error.message
            : "Screenshot failed. Your written feedback is unchanged; continue without it.";
    } finally {
      imageBusy = false;
      current
        .querySelectorAll<HTMLButtonElement | HTMLInputElement>(
          "[data-was-disabled]",
        )
        .forEach((control) => {
          control.disabled = control.dataset.wasDisabled === "true";
          delete control.dataset.wasDisabled;
        });
      current.querySelector<HTMLInputElement>("#f-screenshot")!.value = "";
    }
  }

  function showForm() {
    if (selected) {
      const element = selected;
      withVisibleTarget(element, () => {
        if (selected !== element) return;
        reveal(element);
        showHighlight(element, true);
      });
    }
    showPanel(formPanel);
    // The name first, once; then the new words when rewording; else the kind.
    const kind = form?.querySelector<HTMLInputElement>(
      'input[name="kind"]:checked',
    );
    (
      form?.querySelector<HTMLElement>('[name="reviewer"]') ??
      (kind?.value === "wording"
        ? form?.querySelector<HTMLElement>('[name="proposed"]')
        : null) ??
      kind ??
      form?.querySelector<HTMLElement>('input[name="kind"]:not(:disabled)')
    )?.focus();
  }

  function edit(id: string) {
    const item = store.items().find((saved) => saved.id === id);
    if (!item) return;
    listPanel.close();
    const onPage =
      item.target.page === page ? resolve(item.target.selector) : null;
    selected = onPage;
    trail = [];
    target = item.target;
    newForm(item);
    applyTarget(form!, target, pointTools());
    showTools();
    fillForm(form!, item);
    showForm();
  }

  function save(event: SubmitEvent) {
    event.preventDefault();
    if (!form || !target || imageBusy) return;
    const { errors, value } = readForm(form, target);
    const first = showErrors(form, errors);
    if (!value) return first?.focus();
    if (value.reviewer) store.setReviewer(value.reviewer);
    const now = new Date().toISOString();
    const { reviewer, ...answer } = value;
    const imageOmitted = store.save({
      id: editing?.id ?? newId(),
      created: editing?.created ?? now,
      ...(editing ? { updated: now } : {}),
      reviewer: reviewer ?? editing?.reviewer ?? store.reviewer(),
      target,
      ...(screenshot ? { screenshot } : {}),
      ...answer,
    });
    const count = store.items().length;
    const wasEditing = !!editing;
    formPanel.close();
    drawPins();
    say(
      !store.persistent
        ? "Feedback saved on this page. Open My feedback to download a copy before leaving."
        : imageOmitted
          ? "Written feedback saved. Browser storage is full, so this screenshot was not saved. Send existing drafts or remove an image before attaching it again."
          : wasEditing
            ? "Feedback updated."
            : submissionUrl
              ? `Feedback saved. You have ${count} ${count === 1 ? "item" : "items"}; send them when you’re done.`
              : "Feedback saved. Open My feedback to copy or download your drafts.",
    );
  }

  formPanel.addEventListener("close", () => {
    if (resume) return;
    stopFormLayout?.();
    stopFormLayout = undefined;
    showHighlight(null);
    selected = null;
    target = undefined;
    editing = undefined;
    form = null;
    screenshot = undefined;
    imageGeneration++;
    formPanel.replaceChildren();
    // The native dialog restores focus. Its deferred close event must not
    // steal focus from Send or another control the reviewer has already chosen.
  });

  /* ── Your feedback ── */
  function renderList() {
    const restoreFocus = listPanel.contains(shadow.activeElement);
    const items = store.items();
    const pages = [...new Set(items.map(({ target }) => target.page))];
    listPanel.innerHTML = `${panelClose}<div class="panel-head">
  <p class="eyebrow">Review mode · ${esc(versionSlug)}</p>
  <h2 id="list-title" tabindex="-1">My feedback</h2>
  <p>${items.length ? (store.persistent ? "Your drafts are saved in this browser." : "Your drafts are available on this page. Download a copy before leaving.") : "Nothing yet. Close this panel, choose Add feedback, then select the part of the page you want to change."}</p>
  <p role="status" data-list-message></p>
</div>
<div class="panel-body">${pages
      .map((path) => {
        const onPage = items
          .map((item, i) => ({ item, number: i + 1 }))
          .filter(({ item }) => item.target.page === path);
        return `<h3>${esc(onPage[0].item.target.pageName)}</h3><ol class="items">${onPage
          .map(
            ({ item, number }) => `<li>
  <p class="item-head"><span class="num" aria-hidden="true">${number}</span>${kindNames[item.change.kind]} · ${priorityNames[item.priority]}</p>
  <p class="item-where">${esc(whereLine(item.target))}</p>
  <p class="item-summary">${esc(summarize(item.change))}</p>
  <div class="item-actions">
    <button type="button" class="chip" data-edit="${item.id}">Edit</button>
    ${
      path === page
        ? `<button type="button" class="chip" data-show="${item.id}">Show on page</button>`
        : `<a class="chip" href="${sitePath(path)}?review&amp;item=${item.id}">Open ${esc(item.target.pageName)}</a>`
    }
    <button type="button" class="chip danger" data-delete="${item.id}">Delete</button>
  </div>
</li>`,
          )
          .join("")}</ol>`;
      })
      .join("")}</div>
<div class="panel-foot">
  <button type="button" class="primary" data-act="send"${items.length && !submitting ? "" : " disabled"}>${submitting ? "Sending…" : sendLabel(items.length)}</button>
  <button type="button" data-act="backup"${items.length ? "" : " disabled"}>Download a copy…</button>
  <p class="hint">${publicNotice}</p>
  ${noticeDetail(panelNoticeStyle)}
  <button type="button" data-act="close">Close</button>
</div>`;
    if (listPanel.open) observePanelLayout(listPanel);
    if (restoreFocus) listPanel.querySelector<HTMLElement>("h2")?.focus();
  }

  /* ── Send ── */
  let backupFile: ReturnType<typeof feedbackFile> | undefined;
  function renderReceipt() {
    if (sendPanel.dataset.mode !== "receipt") {
      backupFile = undefined;
      sendPanel.dataset.mode = "receipt";
      sendPanel.innerHTML = `${panelClose}<div class="panel-head">
        <p class="eyebrow">Review mode · ${esc(versionSlug)}</p>
        <h2 id="send-title" tabindex="-1">Feedback receipt</h2>
      </div>
      <div class="panel-body">
        <div role="status" aria-live="polite">
          <p data-progress></p>
          <p data-send-message></p>
        </div>
        <ol class="items" data-receipts></ol>
        <p class="hint">Published feedback leaves your draft list. If you edit a draft while it’s sending, that edit stays saved as new feedback. Use the GitHub issue to discuss or change published feedback.</p>
        <p class="hint">${publicNotice}</p>
        ${noticeDetail(panelNoticeStyle)}
      </div>
      <div class="panel-foot">
        <button type="button" class="primary" data-act="send"></button>
        <button type="button" data-act="copy-text" data-copy-text${store.items().length ? "" : " disabled"}>Copy my feedback as text</button>
        <button type="button" data-act="download"${store.items().length ? "" : " disabled"}>Download a copy</button>
        <button type="button" data-act="close">Close</button>
      </div>`;
    }
    const receipts = store.receipts();
    const confirmed = receipts.filter(
      (item) => item.status === "confirmed",
    ).length;
    sendPanel.querySelector<HTMLElement>("[data-progress]")!.textContent =
      submitting
        ? `Sending feedback: ${sentCount} of ${sendTotal} checked. Please keep this page open.`
        : `${confirmed} ${confirmed === 1 ? "item" : "items"} published. ${store.items().length} ${store.items().length === 1 ? "draft remains" : "drafts remain"} ${store.persistent ? "saved in this browser" : "on this page"}.`;
    const receiptItems =
      sendPanel.querySelector<HTMLElement>("[data-receipts]")!;
    const restoreFocus = receiptItems.contains(shadow.activeElement);
    receiptItems.innerHTML = receipts
      .map(
        (receipt) => `<li>
      <p class="item-head">${esc(receipt.label)}</p>
      <p>${esc(receipt.message)}</p>
      ${receipt.status === "confirmed" && receipt.issue ? `<a class="chip" href="${esc(receipt.issue.url)}" target="_blank" rel="noopener noreferrer">Issue #${receipt.issue.number} on GitHub</a>` : ""}
      ${submissionUrl && receipt.reason === "screenshot" && store.items().some((item) => item.id === receipt.id && item.screenshot) ? `<button type="button" class="chip" data-without-image="${esc(receipt.id)}"${submitting ? " disabled" : ""}>Send text without screenshot</button>` : ""}
      ${receipt.status === "invalid" && receipt.reason === "content-conflict" && store.items().some((item) => item.id === receipt.id) ? `<button type="button" class="chip" data-new="${esc(receipt.id)}">Save as new feedback</button>` : ""}
    </li>`,
      )
      .join("");
    const copyPreview =
      sendPanel.querySelector<HTMLTextAreaElement>(".receipt-copy");
    if (copyPreview) {
      const text = feedbackText();
      if (copyPreview.value !== text) copyPreview.value = text;
    }
    syncSendButtons();
    if (restoreFocus) sendPanel.querySelector<HTMLElement>("h2")?.focus();
  }

  async function send(textOnly?: FeedbackItem) {
    const total = textOnly ? 1 : store.items().length;
    if (submitting || !total) return;
    submitting = true;
    sentCount = 0;
    sendTotal = total;
    listPanel.close();
    renderReceipt();
    const message = sendPanel.querySelector<HTMLElement>(
      "[data-send-message]",
    )!;
    message.textContent = "";
    showPanel(sendPanel);
    sendPanel.querySelector<HTMLElement>("h2")?.focus();
    try {
      const skipped = await submitDrafts(
        store,
        versionSite(versionSlug),
        (done, total) => {
          sentCount = done;
          sendTotal = total;
          if (sendPanel.open && sendPanel.dataset.mode === "receipt")
            renderReceipt();
          drawPins();
        },
        textOnly,
      );
      if (skipped && message.isConnected) {
        message.textContent = textOnly
          ? "This draft changed or was removed before it could be sent. Open My feedback to review your drafts."
          : "Some drafts changed or were removed before they could be sent. Open My feedback to review your drafts.";
      }
    } catch {
      say(
        "Delivery could not be confirmed. Your drafts are saved; retry later.",
      );
    } finally {
      submitting = false;
      if (sendPanel.open && sendPanel.dataset.mode === "receipt")
        renderReceipt();
      drawPins();
    }
  }

  function renderBackup() {
    sendPanel.dataset.mode = "backup";
    backupFile = feedbackFile(store.items(), store.reviewer());
    sendPanel.innerHTML = `${panelClose}<div class="panel-head">
      <h2 id="send-title">Download a copy</h2>
      <p>The copy includes your drafts and any attached screenshots. Check it before sharing it with the team.</p>
    </div><div class="panel-body">
      <button type="button" class="primary" data-act="download">Download file</button>
      <button type="button" data-act="copy-text" data-copy-text>Copy my feedback as text</button>
      <p role="status" data-send-message></p>
      <label class="label" for="send-preview">What the file contains</label>
      <textarea id="send-preview" class="preview" readonly rows="12">${esc(backupFile.text)}</textarea>
    </div><div class="panel-foot"><button type="button" data-act="close">Close</button></div>`;
  }

  function download() {
    const file = backupFile ?? feedbackFile(store.items(), store.reviewer());
    const url = URL.createObjectURL(
      new Blob([file.text], { type: "text/markdown" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    shadow.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`Downloaded ${file.name}.`);
  }

  /** The reviewer's own words as text, for a receipt or a backup panel. */
  function feedbackText() {
    return feedbackFile(store.items(), store.reviewer()).text;
  }

  async function copy() {
    const preview =
      sendPanel.querySelector<HTMLTextAreaElement>("#send-preview");
    const text = preview?.value ?? feedbackText();
    await copyAsText(text, preview ?? undefined);
  }

  /** Copies `text`, falling back to a selectable box when the clipboard is denied. */
  async function copyAsText(text: string, field?: HTMLTextAreaElement) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const target = field ?? receiptPreview(text);
      target.focus();
      target.select();
      return say("It’s selected below: press ⌘C or Ctrl+C to copy it.");
    }
    say("Feedback copied as text.");
  }

  /** A readable copy of every draft, shown when the clipboard is unavailable. */
  function receiptPreview(text: string) {
    const existing =
      sendPanel.querySelector<HTMLTextAreaElement>(".receipt-copy");
    if (existing) {
      existing.value = text;
      return existing;
    }
    const field = document.createElement("textarea");
    field.className = "preview receipt-copy";
    field.style.marginTop = "10px";
    field.readOnly = true;
    field.rows = 12;
    field.setAttribute("aria-label", "Your feedback as text");
    field.value = text;
    sendPanel.querySelector(".panel-body")?.append(field);
    return field;
  }

  /** Asks once more before anything is deleted: the button says what the next press does. */
  const confirmed = (button: HTMLButtonElement, label: string) => {
    if (button.dataset.armed) return true;
    button.dataset.armed = "yes";
    button.textContent = label;
    return false;
  };

  /* ── Controls ── */
  function onPress(event: Event) {
    const button = (event.target as Element).closest<HTMLElement>("button, a");
    if (!button || (button as HTMLButtonElement).disabled) return;
    const act = button.dataset.act;
    if (
      act === "list" ||
      act === "send" ||
      act === "receipt" ||
      act === "exit"
    ) {
      if (options.matches(":popover-open")) options.hidePopover();
    }
    const panel = button.closest("dialog");
    if (act === "capture" && selected)
      void changeScreenshot(() =>
        capture.capture(selected!, (hidden) =>
          host.toggleAttribute("data-capturing", hidden),
        ),
      );
    else if (act === "remove-screenshot") {
      screenshot = undefined;
      imageGeneration++;
      showScreenshot();
      form?.querySelector<HTMLInputElement>("#f-screenshot")?.focus();
      const status = form?.querySelector<HTMLElement>(
        "[data-screenshot-status]",
      );
      if (status)
        status.textContent =
          "Screenshot removed. Written feedback is ready to save.";
    } else if (button.dataset.withoutImage) {
      const item = store
        .items()
        .find((item) => item.id === button.dataset.withoutImage);
      if (item?.screenshot && !submitting) void send(item);
    } else if (act === "pick") startPicking();
    else if (act === "pick-list") showPickList();
    else if (act === "cancel-pick") cancelPicking();
    else if (act === "list") {
      renderList();
      showPanel(listPanel);
    } else if (act === "send") {
      void send();
    } else if (act === "receipt") {
      renderReceipt();
      showPanel(sendPanel);
    } else if (act === "backup") {
      listPanel.close();
      renderBackup();
      showPanel(sendPanel);
    } else if (act === "exit") exit();
    else if (act === "close") panel?.close();
    else if (act === "wider" && selected) {
      const wider = widen(selected);
      if (wider) {
        trail.push(selected);
        resume = true;
        choose(wider, true);
      }
    } else if (act === "narrower") {
      const narrower = trail.pop();
      if (narrower) {
        resume = true;
        choose(narrower, true);
      }
    } else if (act === "repick") {
      resume = true;
      formPanel.close();
      startPicking();
    } else if (act === "download") download();
    else if (act === "copy-text") void copy();
    else if (act === "clear") {
      if (!confirmed(button as HTMLButtonElement, "Delete all of it?")) return;
      store.clear();
      drawPins();
      sendPanel.close();
      say("Cleared. This browser has no feedback saved.");
    } else if (button.dataset.new) {
      const renamed = store.saveAsNew(button.dataset.new);
      drawPins();
      renderReceipt();
      if (renamed) say("Revision saved as new feedback. Send it when ready.");
    } else if (button.dataset.edit) edit(button.dataset.edit);
    else if (button.dataset.pin) edit(button.dataset.pin);
    else if (button.dataset.show) {
      const item = store.items().find(({ id }) => id === button.dataset.show);
      const el = item && resolve(item.target.selector);
      if (el) {
        listPanel.close();
        flash(el);
      } else {
        const message = $<HTMLElement>("[data-list-message]");
        message.textContent =
          "This part of the page has changed. Edit the draft to keep working on it, or close My feedback and use Add feedback to select a different part.";
      }
    } else if (button.dataset.delete) {
      if (!confirmed(button as HTMLButtonElement, "Delete draft?")) return;
      store.remove(button.dataset.delete);
      drawPins();
      renderList();
      listPanel.querySelector<HTMLElement>("h2")?.focus();
    }
  }
  shadow.addEventListener("click", onPress);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== storageKey) return;
    drawPins();
    if (listPanel.open) renderList();
    if (sendPanel.open && sendPanel.dataset.mode === "receipt") renderReceipt();
  };
  addEventListener("storage", onStorage);

  function syncSceneRoute() {
    const nextPage = currentPage();
    if (nextPage === page) return;
    page = nextPage;
    waitingForRoom?.disconnect();
    cancelAnimationFrame(targetFrame);
    stopPicking();
    showHighlight(null);
    drawPins();
    if (listPanel.open) renderList();
    if (formPanel.open) showTools();
  }
  const sceneRouteEvents = ["foundryroutechange", "editorialroomchange"];
  if (sceneViewport) {
    for (const event of sceneRouteEvents)
      sceneViewport.addEventListener(event, syncSceneRoute);
    addEventListener("popstate", syncSceneRoute);
  }

  /** Scrolls to an element and marks it for a moment. */
  function flash(el: Element) {
    withVisibleTarget(el, () => {
      el.scrollIntoView({ block: "center" });
      showHighlight(el, true);
      setTimeout(() => {
        if (highlighted === el && !formPanel.open) showHighlight(null);
      }, 2400);
    });
  }

  function exit() {
    endReviewSession();
    const url = new URL(location.href);
    url.searchParams.delete("review");
    url.searchParams.delete("item");
    history.replaceState(history.state, "", url);
    dispose();
  }

  function dispose() {
    stopFormLayout?.();
    viewport?.removeEventListener("resize", sizeViewport);
    viewport?.removeEventListener("scroll", sizeViewport);
    stopPicking();
    cancelAnimationFrame(frame);
    removeEventListener("scroll", place);
    sceneViewport?.removeEventListener("scroll", place);
    if (sceneViewport) {
      waitingForRoom?.disconnect();
      cancelAnimationFrame(targetFrame);
      for (const event of sceneRouteEvents)
        sceneViewport.removeEventListener(event, syncSceneRoute);
      removeEventListener("popstate", syncSceneRoute);
    }
    removeEventListener("resize", place);
    layout.disconnect();
    roomLayout?.disconnect();
    barLayout.disconnect();
    panelLayout.disconnect();
    window.removeEventListener("resize", queueBarLayout);
    cancelAnimationFrame(barLayoutFrame);
    pageLayout.removeProperty("--found42-review-space");
    pageLayout.removeProperty("--found42-review-inset");
    shadow.removeEventListener("click", onPress);
    removeEventListener("storage", onStorage);
    document.documentElement.classList.remove("found42-reviewing");
    pageStyle.remove();
    host.remove();
  }

  drawPins();
  /** A link from My feedback arrives with the item to show. */
  const shown = new URL(location.href).searchParams.get("item");
  const item = shown && store.items().find(({ id }) => id === shown);
  if (item) {
    const el = resolve(item.target.selector);
    if (el) requestAnimationFrame(() => flash(el));
    else say(missingTarget);
  } else if (shown) {
    say(
      "This draft is no longer available. Open My feedback to see your other drafts.",
    );
  }
  return dispose;
}
