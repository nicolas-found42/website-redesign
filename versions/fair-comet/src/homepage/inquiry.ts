import { directContact, inquirySteps, inquiryTopics } from "../content";

export function inquirySection(
  title = "Want this built for your team?",
  body = "Bring us the messy workflow. We'll turn it into a tested, repeatable Claude skill.",
) {
  return `<section id="contact" class="contact band" data-ground="red" aria-labelledby="contact-title" data-press data-press-start="chapter" data-press-asset="consultation" data-press-position="0.81" data-press-name="Consultation room">
  <div data-console-face="contact" tabindex="0" role="region" aria-label="Consultation room console">
  <div class="contact-open"><p class="note section-label" data-press-copy="label">Let’s put it to work</p><h2 id="contact-title" class="display" data-press-copy="title">Talk to Found42</h2></div>
  <div class="contact-copy"><div class="form-actions"><a class="action" data-inquiry-email aria-label="Email Richard at ${directContact.email}" href="mailto:${directContact.email}">Email Found42</a><a class="link" aria-label="Call Found42 at ${directContact.phone}" href="tel:${directContact.tel}">Call Found42</a></div>
  <p data-inquiry-topic hidden></p><details class="inquiry-materials"><summary>What to bring</summary><p class="contact-prompt">${title}</p><p class="body contact-body" data-press-copy="description">${body}</p><p class="note--plain inquiry-note" data-press-copy="followup">Bring the decision, source material, and how the team reviews the output today.</p></details></div></div>
  <div data-console-face="receipt" tabindex="0" role="region" aria-labelledby="inquiry-next-title">
  <div class="inquiry-next"><h3 id="inquiry-next-title" data-press-copy="workflow">What happens next</h3><ol class="inquiry-steps">${inquirySteps.map((step, index) => `<li data-press-copy="step-${index + 1}">${step}</li>`).join("")}</ol></div></div></section>`;
}

export function inquiryTopicFor(link: HTMLAnchorElement) {
  const { service, interest, contact } = link.dataset;
  return service || interest || inquiryTopics.get(contact ?? "");
}

export function setInquiryTopic(
  room: HTMLElement,
  inquiry: string | undefined,
) {
  const topic = room.querySelector<HTMLElement>("[data-inquiry-topic]")!;
  const email = room.querySelector<HTMLAnchorElement>("[data-inquiry-email]")!;
  topic.hidden = !inquiry;
  topic.textContent = inquiry ? `I’d like to discuss ${inquiry}.` : "";
  const subject = inquiry
    ? `?subject=${encodeURIComponent(`Found42 inquiry: ${inquiry}`)}`
    : "";
  email.href = `mailto:${directContact.email}${subject}`;
}
