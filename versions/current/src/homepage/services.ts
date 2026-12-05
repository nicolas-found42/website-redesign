import { destinationRegister, services } from "../content";
import { arrow } from "../icons";
import { sitePath } from "../paths";
import { directoryKeys } from "../depth/press-markup";

export function servicesSection({ allServicesLink = false } = {}) {
  const ids = ["training", "automation", "product"];
  const rail = services
    .map(
      (service, index) =>
        `<button class="choice" type="button" data-service="${index}" aria-pressed="${index === 0}"><span>${service.title}</span></button>`,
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
      const id = ids[index];
      return `<article class="service" data-proof-panel data-reveal id="service-${id}" data-service-article="${index}" aria-labelledby="service-${id}-title">
  <p class="service-label note">${service.label}</p>
  <h3 id="service-${id}-title">${service.title}</h3>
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
     <div class="services-rail" role="group" aria-label="Jump to a way we help">${rail}</div>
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
