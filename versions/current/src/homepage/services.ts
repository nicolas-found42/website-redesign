import { destinationRegister, services } from "../content";
import { sitePath } from "../paths";
import { directoryKeys } from "../depth/press-markup";

const serviceIds = ["training", "automation", "product"];
const contactKeys = [
  "workshop-contact",
  "workflow-contact",
  "automation-contact",
];

export function servicesSection() {
  return `<section id="services" class="services band" aria-labelledby="services-title">
    <div data-workshop-floor>
      <picture>
        <source media="(max-width: 700px)" srcset="${sitePath("assets/3d/service-floor-portrait.webp")}">
        <img alt="" src="${sitePath("assets/3d/service-floor-landscape.webp")}" loading="lazy">
      </picture>
      ${services.map((service, index) => `<button type="button" data-floor-select aria-controls="service-${serviceIds[index]}" aria-pressed="${index === 0}">${service.title}</button>`).join("")}
      ${services.map((service, index) => `<a href="${destinationRegister.liveInquiry}" data-floor-contact="${contactKeys[index]}" data-floor-for="${index}" data-dialog="contact" data-service="${service.title}" data-interest="${service.inquiryInterest}" data-contact="${service.inquiryContext}">Talk to us about ${service.title.toLowerCase()}</a>`).join("")}
      ${directoryKeys()}
    </div>
    <div class="scene-transcript">
      <h2 id="services-title">Three ways we help</h2>
      <p>Every engagement starts with your work and leaves your team with something it can use.</p>
      ${services
        .map(
          (
            service,
            index,
          ) => `<article id="service-${serviceIds[index]}" data-service-article aria-labelledby="service-${serviceIds[index]}-title"${index === 0 ? "" : " hidden"}>
        <h3 id="service-${serviceIds[index]}-title">${service.title}</h3>
        <p>${service.label}</p>
        <p>${service.description}</p>
        <ul>${service.details.map((detail) => `<li>${detail}</li>`).join("")}</ul>
      </article>`,
        )
        .join("")}
    </div>
  </section>`;
}
