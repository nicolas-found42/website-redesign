import { arrow } from "../icons";
import { pressStage } from "../depth/press-markup";
import { accentSvg } from "../schematic";
import { destinationRegister, directContact, inquirySteps } from "../content";

/** What follows an inquiry, for the closing band and the inquiry dialog. */
export const inquiryNext = () =>
  `<div class="inquiry-next"><p class="note" data-press-copy="workflow">What happens next</p><ol class="inquiry-steps">${inquirySteps.map((step, index) => `<li data-press-copy="step-${index + 1}">${step}</li>`).join("")}</ol></div>`;

/** Email and phone, for anyone who would rather reach a person than a form. */
export const directContactLinks = () =>
  `<div class="direct-contact"><p class="note">Prefer to reach a person?</p><ul><li><a class="link" href="mailto:${directContact.email}">Email ${directContact.email}</a></li><li><a class="link" href="tel:${directContact.tel}">Call ${directContact.phone}</a></li></ul></div>`;

export function inquirySection(
  title = "Want this built for your team?",
  body = "Bring us the messy workflow. We'll turn it into a tested, repeatable Claude skill.",
) {
  return `<section id="contact" class="contact band" data-ground="red" aria-labelledby="contact-title" data-press data-press-start="chapter" data-press-asset="consultation" data-press-position="0.81" data-press-name="Consultation room">${pressStage("consultation")}
  <nav class="press-chapters" aria-label="Consultation"><a href="${destinationRegister.liveInquiry}" data-press-controls="chapter" data-press-key="inquiry-contact" data-dialog="contact">Talk to us</a></nav>
  ${accentSvg("invitation", "contact-accent")}<div class="wrap contact-grid"><div class="contact-open"><p class="note section-label" data-press-copy="label">Let’s put it to work</p><h2 id="contact-title" class="display" data-reveal-lines data-press-copy="title">${title}</h2></div><div class="contact-copy"><p class="body contact-body" data-press-copy="description">${body}</p><a class="action contact-action" href="${destinationRegister.liveInquiry}" data-dialog="contact">Talk to us ${arrow}</a><p class="note--plain inquiry-note" data-press-copy="followup">We reply to arrange a first conversation, then map one workflow, its source material and review points before recommending any build.</p>${inquiryNext()}</div></div></section>`;
}
