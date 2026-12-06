import { directoryKeys } from "./depth/press-markup";
import { renderPage } from "./pages";
import { mountInteractions } from "./interactions";
import { previewNotice, siteHeader, siteFooter } from "./homepage/chrome";
import { hero } from "./homepage/hero";
import { resourcesSection } from "./homepage/resources";
import { servicesSection } from "./homepage/services";
import { audiencesSection } from "./homepage/audiences";
import { companiesSection, mountCompanyRegister } from "./homepage/companies";
import { founderSection } from "./homepage/founder";
import {
  mountTestimonials,
  testimonialsSection,
} from "./homepage/testimonials";
import { inquirySection } from "./homepage/inquiry";
import { mountAtlas } from "./atlas/director";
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
 * Renders a page's markup into `root` and wires what every page shares — the
 * scorecard, the testimonial carousel — and mounts the one world that
 * every page lives in. Returns a disposer for all of it.
 */
export function mountPage(
  root: HTMLElement,
  markup: string,
  options: { motionPreference: PageMotion },
) {
  const { motionPreference } = options;
  root.innerHTML = markup;

  const disposers = [
    mountInteractions(root),
    mountCompanyRegister(root),
    mountAtlas(root, motionPreference, {
      render: (route) => (route ? renderPage(route) : renderHomepage()),
    }),
  ];
  let testimonials: (() => void) | undefined;
  function refreshContent() {
    testimonials?.();
    const section = root.querySelector<HTMLElement>("#testimonials");
    testimonials = section ? mountTestimonials(section) : undefined;
  }
  refreshContent();
  root.addEventListener("foundryroutechange", refreshContent);
  disposers.push(() => {
    root.removeEventListener("foundryroutechange", refreshContent);
    testimonials?.();
  });
  return () => disposers.forEach((dispose) => dispose());
}
