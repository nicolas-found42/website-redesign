import { directoryKeys } from "./depth/press-markup";
import { mountInteractions } from "./interactions";
import { previewNotice, siteHeader, siteFooter } from "./homepage/chrome";
import { hero } from "./homepage/hero";
import { resourcesSection } from "./homepage/resources";
import { servicesSection } from "./homepage/services";
import { audiencesSection } from "./homepage/audiences";
import { companiesSection } from "./homepage/companies";
import { founderSection } from "./homepage/founder";
import {
  mountTestimonials,
  testimonialsSection,
} from "./homepage/testimonials";
import { inquirySection } from "./homepage/inquiry";
import { mountServices } from "./homepage/services-behaviour";
import { mountPress } from "./depth/press";
import { trackNativePress } from "./depth/native-press";
import { mountModeledSurface } from "./depth/modeled-surface";
import { mountExhibits } from "./depth/exhibit";
import { reviewRequested } from "@shared/review/activation";
import { mountReveals } from "./reveal";
import { mountSmoothScroll } from "./scroll";
import type { PageMotion } from "./motion-preference";

/**
 * Every band the homepage shows, with each context's copy and markup owned by
 * its own renderer. Callers and tests read the page through this function.
 */
export function renderHomepage() {
  return `${siteHeader()}
<main id="main">
${previewNotice()}
${hero()}
${companiesSection()}
${audiencesSection()}
${servicesSection({ allServicesLink: true })}
${testimonialsSection()}
<div class="reading-world home-annex" data-reading-hall data-reading-machine="dispatch">
${directoryKeys()}
${founderSection()}
${resourcesSection()}
</div>
${inquirySection()}
</main>
${siteFooter()}`;
}

/**
 * Renders the page into `root` and returns a disposer that releases every
 * listener, observation and animation the page added.
 */
export function mountHomepage(
  root: HTMLElement,
  options: { motionPreference: PageMotion },
) {
  return mountPage(root, renderHomepage(), options);
}

/**
 * Renders any page's markup into `root` and wires what every page shares —
 * navigation, the header, dialogs and forms, motion — plus whichever drawings
 * the markup contains. Returns a disposer for all of it.
 */
export function mountPage(
  root: HTMLElement,
  markup: string,
  options: { motionPreference: PageMotion },
) {
  const { motionPreference } = options;
  root.innerHTML = markup;

  const disposers: (() => void)[] = [mountInteractions(root)];
  root.querySelectorAll<HTMLAnchorElement>("#navigation a").forEach((link) => {
    if (
      link.pathname.replace(/\/$/, "") === location.pathname.replace(/\/$/, "")
    )
      link.setAttribute("aria-current", "page");
  });

  /* ── Navigation ── */
  const menu = root.querySelector<HTMLButtonElement>(".menu-toggle")!;
  const nav = root.querySelector<HTMLElement>("#navigation")!;
  const menuLabel = menu.querySelector(".menu-toggle-label");
  /** The toggle says what pressing it will do, so the open panel shows its way out. */
  const setMenu = (open: boolean) => {
    menu.setAttribute("aria-expanded", String(open));
    if (menuLabel) menuLabel.textContent = open ? "Close menu" : "Menu";
    nav.classList.toggle("is-open", open);
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.removeProperty("overflow");
  };
  const closeMenu = () => setMenu(false);
  const toggleMenu = () =>
    setMenu(menu.getAttribute("aria-expanded") !== "true");
  const followLink = (event: Event) => {
    const link = (event.target as HTMLElement).closest("a");
    if (!link) return;
    const wasOpen = menu.getAttribute("aria-expanded") === "true";
    closeMenu();
    if (wasOpen && link.hash && link.pathname === location.pathname) {
      event.preventDefault();
      history.pushState(null, "", link.hash);
      document.querySelector(link.hash)?.scrollIntoView();
      const heading = document.querySelector<HTMLElement>(
        `${link.hash} h2, ${link.hash} h3`,
      );
      heading?.setAttribute("tabindex", "-1");
      heading?.focus({ preventScroll: true });
    }
  };
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Tab" && menu.getAttribute("aria-expanded") === "true") {
      const controls = [
        menu,
        ...nav.querySelectorAll<HTMLElement>("a, button"),
      ].filter((el) => el.getClientRects().length);
      const first = controls[0],
        last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (
      event.key === "Escape" &&
      menu.getAttribute("aria-expanded") === "true"
    ) {
      closeMenu();
      menu.focus();
    }
  };
  const wide = matchMedia("(min-width: 1281px)");
  const closeWhenWide = () => closeMenu();
  menu.addEventListener("click", toggleMenu);
  nav.addEventListener("click", followLink);
  document.addEventListener("keydown", closeOnEscape);
  wide.addEventListener("change", closeWhenWide);
  disposers.push(() => {
    menu.removeEventListener("click", toggleMenu);
    nav.removeEventListener("click", followLink);
    document.removeEventListener("keydown", closeOnEscape);
    wide.removeEventListener("change", closeWhenWide);
    document.body.style.removeProperty("overflow");
  });

  /**
   * The header takes its paper once the opening spread is behind it. Read on
   * scroll rather than observed: a page that opens at an anchor, or jumps there
   * before its first frame, takes the opening from below the viewport to above
   * it without it ever intersecting, and an observer would never report it.
   */
  const header = root.querySelector<HTMLElement>(".site-header")!;
  const sentinel = root.querySelector<HTMLElement>(".page-opening, .hero");
  /** Lifts the header exactly while the opening is above the viewport. */
  const readLift = () => {
    if (sentinel)
      header.classList.toggle(
        "is-lifted",
        sentinel.getBoundingClientRect().top < 0,
      );
  };
  addEventListener("scroll", readLift, { passive: true });
  addEventListener("resize", readLift);
  readLift();
  disposers.push(() => {
    removeEventListener("scroll", readLift);
    removeEventListener("resize", readLift);
  });

  /**
   * Anything that rides under the header needs its height, which wraps with
   * the text size rather than following a breakpoint.
   */
  const measureHeader = new ResizeObserver(() =>
    document.documentElement.style.setProperty(
      "--header-height",
      `${header.offsetHeight}px`,
    ),
  );
  measureHeader.observe(header);
  disposers.push(() => {
    measureHeader.disconnect();
    document.documentElement.style.removeProperty("--header-height");
  });

  // Firefox can leave a backward-tabbed element partially under the sticky
  // header. Let native focus scroll first and correct only a covered target.
  let focusFrame = 0;
  const revealFocus = (event: Event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLElement) ||
      target.closest("header, dialog, .skip-link")
    )
      return;
    cancelAnimationFrame(focusFrame);
    focusFrame = requestAnimationFrame(() => {
      if (
        document.activeElement !== target ||
        !target.matches(":focus-visible")
      )
        return;
      const box = target.getBoundingClientRect();
      const edge = header.getBoundingClientRect().bottom;
      if (box.top < edge && box.bottom > 0)
        window.scrollBy({ top: box.top - edge - 8, behavior: "instant" });
    });
  };
  root.addEventListener("focusin", revealFocus);
  disposers.push(() => {
    root.removeEventListener("focusin", revealFocus);
    cancelAnimationFrame(focusFrame);
  });

  /**
   * The header takes the ground of whichever band is behind it. Measured on
   * scroll against the header's own box, because the bands change height with
   * the viewport and a precomputed observer margin would drift.
   */

  let ground = "";
  const readGround = () => {
    const line = header.getBoundingClientRect().bottom - 2;
    const grounds = [...root.querySelectorAll<HTMLElement>("[data-ground]")];
    const behind = grounds.find((band) => {
      const box = band.getBoundingClientRect();
      return box.top <= line && box.bottom >= line;
    });
    const next = behind?.dataset.ground ?? "";
    if (next === ground) return;
    header.classList.toggle("is-over-ink", next === "ink");
    header.classList.toggle("is-over-red", next === "red");
    ground = next;
  };
  addEventListener("scroll", readGround, { passive: true });
  addEventListener("resize", readGround);
  readGround();
  disposers.push(() => {
    removeEventListener("scroll", readGround);
    removeEventListener("resize", readGround);
  });

  const review = reviewRequested();
  if (!review) disposers.push(trackNativePress(root));
  const refreshable: (() => void)[] = [];
  function refreshContent() {
    for (const dispose of refreshable.splice(0)) dispose();
    if (root.querySelector("[data-workshop-floor]"))
      refreshable.push(mountServices(root, { motionPreference, review }));
    if (root.querySelector("#testimonials"))
      refreshable.push(mountTestimonials(root));
    refreshable.push(mountReveals(root, { motionPreference }));
    refreshable.push(mountExhibits(root, motionPreference, review));
    const companyRoom = root.querySelector<HTMLElement>("#companies");
    if (!review && companyRoom)
      refreshable.push(
        mountModeledSurface([companyRoom], async (signal) => {
          const { mountCompanyRoom } = await import("./depth/company-room");
          if (!signal.aborted) await mountCompanyRoom(companyRoom, signal);
        }),
      );
    const testimonialRoom = root.querySelector<HTMLElement>("#testimonials");
    if (!review && testimonialRoom)
      refreshable.push(
        mountModeledSurface([testimonialRoom], async (signal) => {
          const { mountTestimonialRoom } =
            await import("./depth/testimonial-room");
          if (!signal.aborted)
            await mountTestimonialRoom(testimonialRoom, signal);
        }),
      );
    if (!review)
      for (const worksheet of root.querySelectorAll<HTMLElement>(
        "#scorecard-app, [data-workflow-tray]",
      ))
        refreshable.push(
          mountModeledSurface([worksheet], async (signal) => {
            const { prepareScorecardProof } =
              await import("./depth/scorecard-proof");
            if (!signal.aborted) await prepareScorecardProof(worksheet, signal);
          }),
        );
  }
  refreshContent();
  root.addEventListener("foundryroutechange", refreshContent);
  disposers.push(mountSmoothScroll({ motionPreference }));
  disposers.push(() => {
    root.removeEventListener("foundryroutechange", refreshContent);
    for (const dispose of refreshable.splice(0)) dispose();
  });
  if (!review) {
    const pressRooms = new Map<HTMLElement, () => void>();
    const refreshPressRooms = () => {
      for (const [stage, dispose] of pressRooms) {
        if (root.contains(stage)) continue;
        dispose();
        pressRooms.delete(stage);
      }
      for (const stage of root.querySelectorAll<HTMLElement>(
        "[data-press-stage]",
      )) {
        if (!stage.closest("[data-workshop-floor]") && !pressRooms.has(stage))
          pressRooms.set(stage, mountPress(root, motionPreference, stage));
      }
    };
    root.addEventListener("editorialroomchange", refreshPressRooms);
    root.addEventListener("foundryroutechange", refreshPressRooms);
    refreshPressRooms();
    disposers.push(() => {
      root.removeEventListener("editorialroomchange", refreshPressRooms);
      root.removeEventListener("foundryroutechange", refreshPressRooms);
      for (const dispose of pressRooms.values()) dispose();
    });
  }
  const hallDisposers = new Map<HTMLElement, () => void>();
  const refreshHall = () => {
    if (review) return;
    for (const [hall, dispose] of hallDisposers) {
      if (root.contains(hall)) continue;
      dispose();
      hallDisposers.delete(hall);
    }
    for (const hall of root.querySelectorAll<HTMLElement>(
      "[data-reading-hall]",
    )) {
      if (hallDisposers.has(hall)) continue;
      hallDisposers.set(
        hall,
        mountModeledSurface([hall], async (signal) => {
          const { prepareReadingHall } = await import("./depth/reading-hall");
          if (!signal.aborted) await prepareReadingHall(hall, signal);
        }),
      );
    }
  };
  root.addEventListener("editorialroomchange", refreshHall);
  root.addEventListener("foundryroutechange", refreshHall);
  refreshHall();
  disposers.push(() => {
    root.removeEventListener("editorialroomchange", refreshHall);
    root.removeEventListener("foundryroutechange", refreshHall);
    for (const dispose of hallDisposers.values()) dispose();
  });
  let disposeProofs: (() => void) | undefined;
  const refreshProofs = () => {
    disposeProofs?.();
    const proofs = root.querySelectorAll<HTMLElement>(
      "[data-proof-panel]:not([data-reading-hall] [data-proof-panel])",
    );
    if (proofs.length && !review) {
      disposeProofs = mountModeledSurface(proofs, async (signal) => {
        const { prepareProofPages } = await import("./depth/proof-pages");
        if (!signal.aborted) await prepareProofPages(root, signal);
      });
    }
  };
  root.addEventListener("editorialroomchange", refreshProofs);
  root.addEventListener("foundryroutechange", refreshProofs);
  refreshProofs();
  disposers.push(() => {
    root.removeEventListener("editorialroomchange", refreshProofs);
    root.removeEventListener("foundryroutechange", refreshProofs);
    disposeProofs?.();
  });
  return () => disposers.forEach((dispose) => dispose());
}
