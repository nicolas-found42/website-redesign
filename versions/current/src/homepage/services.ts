import { destinationRegister, services } from "../content";
import { arrow } from "../icons";
import { schematicFigure, schematics } from "../schematic";
import { sitePath } from "../paths";
import { directoryKeys } from "../depth/press-markup";

/**
 * How Found42 helps: three ways in, drawn.
 *
 * On a wide screen this is one sticky drawing beside three articles that scroll
 * past it; the drawing reconfigures to whichever article the visitor is
 * reading. On a narrow screen the sticky split is abandoned and each article
 * carries its own portrait drawing, because a half-height sticky pane and a
 * column of text do not both fit on a phone.
 *
 * Both arrangements contain all three services in full. Nothing is behind an
 * interaction, and the choice rail is a way to jump rather than a way to reveal.
 *
 * The caption under the drawing is not a live region. Reading changes it, so
 * announcing it would narrate an ordinary scroll; every sentence it can show is
 * already in the article beside it, and the drawing carries its own description.
 *
 * The foot names the industries the three are built for. It says "built for"
 * rather than "delivered for": no client work in either industry is published
 * to point to. Only a page other than the services page offers the way to all
 * of them.
 */
export function servicesSection({ allServicesLink = false } = {}) {
  const rail = schematics
    .map(
      (schematic, index) =>
        `<button class="choice" type="button" data-service="${index}" aria-pressed="${index === 0}"><span>${schematic.choice}</span></button>`,
    )
    .join("");

  const floorKeys = [
    "workshop-contact",
    "workflow-contact",
    "automation-contact",
  ];
  const floor = `<div data-workshop-floor>
    <picture>
      <source media="(max-width: 700px)" srcset="${sitePath("assets/3d/service-floor-portrait.webp")}">
      <img alt="" src="${sitePath("assets/3d/service-floor-landscape.webp")}" loading="lazy">
    </picture>
    ${services.map((service, i) => `<button type="button" data-floor-select aria-pressed="${i === 0}">${service.title}</button>`).join("")}
    ${services.map((service, i) => `<a href="${destinationRegister.liveInquiry}" data-floor-contact="${floorKeys[i]}" data-floor-for="${i}" data-dialog="contact" data-service="${service.title}" data-interest="${service.inquiryInterest}" data-contact="${service.inquiryContext}">Talk to us about ${service.title.toLowerCase()}</a>`).join("")}
    ${directoryKeys()}
  </div>`;
  const articles = services
    .map((service, index) => {
      const schematic = schematics[index];
      return `<article class="service" data-proof-panel data-reveal id="service-${schematic.id}" data-service-article="${index}" aria-labelledby="service-${schematic.id}-title">
  <div class="service-figure">${schematicFigure(schematic, "portrait")}</div>
  <p class="service-label note">${service.label}</p>
  <h3 id="service-${schematic.id}-title">${service.title}</h3>
  <p class="body">${service.description}</p>
  <ul class="scope-list">${service.details.map((detail) => `<li>${detail}</li>`).join("")}</ul><a class="link" href="${destinationRegister.liveInquiry}" data-dialog="contact" data-service="${service.title}" data-interest="${service.inquiryInterest}" data-contact="${service.inquiryContext}">Talk to us about ${service.title.toLowerCase()}&nbsp;→</a>
 </article>`;
    })
    .join("");

  return `<section id="services" class="services band" aria-labelledby="services-title"${allServicesLink ? "" : " data-service-proofs"}>
 ${floor}
 <div class="wrap">
  <div class="services-head">
   <div>
    <p class="note section-label">Services</p>
    <h2 id="services-title" class="display" data-reveal-lines>Three ways we help</h2>
   </div>
   <div class="services-intro">
    <p class="lead" data-reveal>Every engagement starts with your work and leaves your team with something it can use.</p>
   </div>
  </div>
  <div class="services-stage">
   <div class="services-aside">
    <div class="services-sticky">
     <div class="services-art" data-system-host></div>
     <div class="services-rail" role="group" aria-label="Jump to a way we help">${rail}</div>
     <p class="services-caption note--plain" aria-hidden="true">${schematics[0].detail}</p>
    </div>
   </div>
   <div class="services-list">${articles}</div>
  </div>
  <div class="services-foot">
   <div class="services-industries">
    <p class="note">Built for</p>
    <ul>
     <li><a class="link" href="${sitePath("industries/private-equity/")}">Private equity</a></li>
     <li><a class="link" href="${sitePath("industries/portfolio-companies/")}">Portfolio companies</a></li><li><a class="link" href="${sitePath("industries/b2b-saas/")}">Software companies</a></li>${allServicesLink ? `\n     <li><a class="link" href="${sitePath("services/")}">See all services</a></li>` : ""}
    </ul>
   </div>
   <a class="link" href="${destinationRegister.liveInquiry}" data-dialog="contact">Discuss your challenge <span class="signal-dot"></span>${arrow}</a>
  </div>
 </div>
</section>`;
}
