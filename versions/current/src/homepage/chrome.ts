import { arrow, icon } from "../icons";
import { destinationRegister, directContact } from "../content";
import { sitePath } from "../paths";
const nav = [
  ["Free resources", "resources/"],
  ["Services", "services/"],
  ["About", "about/"],
  ["Blog", "blog/"],
] as const;
const audiences = [
  ["Private equity", "industries/private-equity/"],
  ["Portfolio companies", "industries/portfolio-companies/"],
  ["Software companies", "industries/b2b-saas/"],
] as const;
const logo = () =>
  `<a class="brand" href="${sitePath()}" aria-label="Found42 home"><img src="${sitePath("assets/found42-logo.png")}" alt="Found42" width="1024" height="1024"><span aria-hidden="true" class="brand-outline"><span>FOUND</span><span class="brand-number">42</span></span></a>`;
/**
 * The one notice of what the preview is and cannot do, at the top of every
 * content page, so individual resources and forms need not each repeat it
 * (#148). It is the first element inside `<main>`, above the opening it
 * qualifies, and it is static markup: prerendering and a no-script visitor get
 * it too. It says only what the preview cannot do; contact paths stay in the
 * footer. `.preview-note` styles live in `styles/chrome.css`.
 */
export function previewNotice() {
  return `<p class="preview-note wrap"><span>Design preview: nothing you type here is sent, and requested resources are not delivered yet.</span></p>`;
}
export function siteHeader() {
  return `<a class="skip-link" href="#main">Skip to content</a><header class="site-header wrap">${logo()}<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="navigation"><span class="menu-toggle-label">Menu</span>${icon("menu")}${icon("close")}</button><nav id="navigation" aria-label="Main navigation">${nav
    .slice(0, 2)
    .map(([t, p]) => `<a href="${sitePath(p)}">${t}</a>`)
    .join(
      "",
    )}${audiences.map(([t, p]) => `<a href="${sitePath(p)}">${t}</a>`).join("")}${nav
    .slice(2)
    .map(([t, p]) => `<a href="${sitePath(p)}">${t}</a>`)
    .join(
      "",
    )}<a class="nav-contact" href="${destinationRegister.liveInquiry}" data-dialog="contact">Talk to us ${arrow}</a></nav></header>`;
}
export function siteFooter() {
  const group = (
    title: string,
    links: readonly (readonly [string, string])[],
  ) =>
    `<div class="footer-group"><h2>${title}</h2><ul>${links.map(([t, p]) => `<li><a href="${p}">${t}</a></li>`).join("")}</ul></div>`;
  return `<footer class="site-footer on-ink" data-ground="ink"><div class="wrap"><div class="footer-grid"><div class="footer-mark">${logo()}<p>Practical AI. Built around the work.</p></div>${group(
    "Explore",
    nav.map(([t, p]) => [t, sitePath(p)] as const),
  )}${group(
    "Who we help",
    audiences.map(([t, p]) => [t, sitePath(p)] as const),
  )}${group("Contact & legal", [
    ["Contact Found42", destinationRegister.liveInquiry],
    [`Email ${directContact.email}`, `mailto:${directContact.email}`],
    [`Call ${directContact.phone}`, `tel:${directContact.tel}`],
    ["Privacy Policy", "https://www.found42.com/privacy-policy"],
    ["Terms of Use", "https://www.found42.com/terms-of-use"],
  ])}</div><div class="footer-base"><span>Diagrams and examples on this site are illustrative, not client results. Claude is Anthropic's AI assistant.</span><span>© ${new Date().getFullYear()} Found42 LLC</span></div></div></footer>`;
}
