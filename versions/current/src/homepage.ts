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
import { mountWorkshopFloor } from "./depth/workshop-floor";
import { mountSceneViewport } from "./depth/scene-viewport";
import { mountPress } from "./depth/press";
import { mountModeledSurface } from "./depth/modeled-surface";
import { mountReveals } from "./reveal";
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
${servicesSection()}
${testimonialsSection()}
<div id="founder-resources" class="reading-world home-annex" data-reading-hall data-reading-machine="dispatch">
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

  const disposers = [
    mountSceneViewport(root, motionPreference),
    mountInteractions(root),
  ];
  const refreshable: (() => void)[] = [];
  function refreshContent() {
    for (const dispose of refreshable.splice(0)) dispose();
    const floor = root.querySelector<HTMLElement>("#services");
    if (floor?.querySelector("[data-workshop-floor]"))
      refreshable.push(mountWorkshopFloor(floor, motionPreference));
    if (root.querySelector("#testimonials"))
      refreshable.push(mountTestimonials(root));
    refreshable.push(mountReveals(root, { motionPreference }));
    const companyRoom = root.querySelector<HTMLElement>("#companies");
    if (companyRoom)
      refreshable.push(
        mountModeledSurface([companyRoom], async (signal) => {
          const { mountCompanyRoom } = await import("./depth/company-room");
          if (!signal.aborted)
            await mountCompanyRoom(companyRoom, signal, motionPreference);
        }),
      );
    const testimonialRoom = root.querySelector<HTMLElement>("#testimonials");
    if (testimonialRoom)
      refreshable.push(
        mountModeledSurface([testimonialRoom], async (signal) => {
          const { mountTestimonialRoom } =
            await import("./depth/testimonial-room");
          if (!signal.aborted)
            await mountTestimonialRoom(
              testimonialRoom,
              signal,
              motionPreference,
            );
        }),
      );
    for (const worksheet of root.querySelectorAll<HTMLElement>(
      "#scorecard-app, [data-workflow-tray]",
    ))
      refreshable.push(
        mountModeledSurface([worksheet], async (signal) => {
          const { prepareScorecardProof } =
            await import("./depth/scorecard-proof");
          if (!signal.aborted)
            await prepareScorecardProof(worksheet, signal, motionPreference);
        }),
      );
  }
  refreshContent();
  root.addEventListener("foundryroutechange", refreshContent);
  disposers.push(() => {
    root.removeEventListener("foundryroutechange", refreshContent);
    for (const dispose of refreshable.splice(0)) dispose();
  });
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
  const hallDisposers = new Map<HTMLElement, () => void>();
  const refreshHall = () => {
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
          if (!signal.aborted)
            await prepareReadingHall(hall, signal, motionPreference);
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
    if (proofs.length) {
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
