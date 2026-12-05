import { destinationRegister, directContact } from "../content";
import { sitePath } from "../paths";
import { pressStage } from "../depth/press-markup";
/** The same preview terms appear on the modeled Directory. */
export function previewNotice() {
  return `<p id="preview-note" class="scene-transcript">Design preview: nothing you type here is sent, and requested resources are not delivered yet.</p>`;
}
export function siteHeader() {
  return `<a class="skip-link" href="#main">Skip to content</a>`;
}
export function siteFooter() {
  const departure = [
    ["footer-resources", "Free resources", sitePath("resources/")],
    ["footer-services", "Services", sitePath("services/")],
    ["footer-about", "About", sitePath("about/")],
    ["footer-blog", "Blog", sitePath("blog/")],
    ["footer-pe", "Private equity", sitePath("industries/private-equity/")],
    [
      "footer-portfolio",
      "Portfolio companies",
      sitePath("industries/portfolio-companies/"),
    ],
    ["footer-software", "Software companies", sitePath("industries/b2b-saas/")],
    ["footer-contact", "Contact Found42", destinationRegister.liveInquiry],
    [
      "footer-email",
      `Email ${directContact.email}`,
      `mailto:${directContact.email}`,
    ],
    ["footer-phone", `Call ${directContact.phone}`, `tel:${directContact.tel}`],
    [
      "footer-privacy",
      "Privacy Policy",
      "https://www.found42.com/privacy-policy",
    ],
    ["footer-terms", "Terms of Use", "https://www.found42.com/terms-of-use"],
  ];
  return `<footer id="departure" class="site-footer on-ink" data-ground="ink" data-press data-press-start="chapter" data-press-asset="departure" data-press-position="0.92" data-press-name="Departure">
  ${pressStage("departure")}
  <nav class="press-chapters" aria-label="Departure directory">${departure.map(([key, label, url]) => `<a data-press-controls="chapter" data-press-key="${key}" href="${url}">${label}</a>`).join("")}</nav>
  <div class="scene-transcript"><p>Practical AI. Built around the work.</p><p>Diagrams and examples on this site are illustrative, not client results. Claude is Anthropic’s AI assistant.</p><p>© ${new Date().getFullYear()} Found42 LLC</p></div>
</footer>`;
}
