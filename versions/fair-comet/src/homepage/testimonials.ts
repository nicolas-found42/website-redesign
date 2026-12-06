import { directoryKeys } from "../depth/press-markup";
import { sitePath } from "../paths";

import {
  robbHenshawAttribution,
  testimonials as homepageTestimonials,
} from "@shared/content/facts";

export { robbHenshawAttribution, homepageTestimonials };

const mobileCredits: Readonly<Record<string, string>> = {
  "Robb Henshaw": "Edgescale AI",
  "Paul Keely": "Palladium Security",
  "Carmen Paredes Ramirez": "Ruruka and Maraja",
  "Andrew Miller": "Cameyo",
  "Neville Louison": "Soulful Silverback",
};

function previewQuote(quote: string) {
  const first = quote.match(/^.*?[.!?](?=\s|”|$)/u)?.[0];
  if (first && first.length <= 92) return `${first}”`;
  const end = quote.lastIndexOf(" ", 80);
  return end > 0 ? `${quote.slice(0, end)}…”` : quote;
}

function testimonialCard(quote: (typeof homepageTestimonials)[number]) {
  const briefCredit = mobileCredits[quote.name] ?? quote.role;
  const extraCredit = quote.note
    ? `<small class="testimonial-role-note">${quote.note}</small>`
    : "";
  const fullCredit = quote.note
    ? `<p class="testimonial-full-role">${quote.note}</p>`
    : "";
  return `<figure class="testimonial-card">
    <figcaption><img src="${sitePath(`assets/${quote.image}`)}" alt="${quote.name}" width="64" height="64" decoding="async"><span><strong>${quote.name}</strong><span class="testimonial-role">${quote.role}</span><span class="testimonial-short-role">${briefCredit}</span>${extraCredit}</span></figcaption>
    <p class="testimonial-excerpt">${previewQuote(quote.quote)}</p>
    <details data-testimonial-quote>
      <summary>Read the full testimonial</summary>
      <p class="testimonial-full-role">${quote.role}</p>${fullCredit}
      <blockquote><p>${quote.quote}</p></blockquote>
    </details>
  </figure>`;
}

export function testimonialsSection() {
  return `<section id="testimonials" class="testimonials band" aria-labelledby="testimonials-title">${directoryKeys()}<div class="wrap">
   <div class="section-head"><div><h2 id="testimonials-title" class="display">Testimonials</h2></div><div class="testimonial-nav" hidden><button type="button" data-testimonial-step="-1" aria-label="Previous testimonial">←</button><span data-testimonial-count aria-live="polite">1 / ${homepageTestimonials.length}</span><button type="button" data-testimonial-step="1" aria-label="Next testimonial">→</button></div></div>
   <div class="testimonial-track" data-testimonial-track tabindex="0" aria-label="Testimonials">${homepageTestimonials.map(testimonialCard).join("")}</div>
  </div></section>`;
}

export function mountTestimonials(section: HTMLElement) {
  const track = section.querySelector<HTMLElement>(".testimonial-track")!;
  const nav = section.querySelector<HTMLElement>(".testimonial-nav")!;
  const count = section.querySelector<HTMLElement>("[data-testimonial-count]")!;
  const cards = [...track.querySelectorAll<HTMLElement>(".testimonial-card")];
  let current = 0;
  let touch: { id: number; x: number; y: number } | undefined;
  /** The mounted face owns vertical scrolling, including for an open quote. */
  const show = (index: number) => {
    current = (index + cards.length) % cards.length;
    for (const [position, card] of cards.entries())
      card.hidden = position !== current;
    const face = track.closest<HTMLElement>("[data-console-face]");
    if (face) face.scrollTop = 0;
    section.dataset.testimonialIndex = String(current);
    count.textContent = `${current + 1} / ${cards.length}`;
    section.dispatchEvent(
      new CustomEvent("testimonialchange", { detail: current }),
    );
  };
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>(
      "[data-testimonial-step]",
    );
    if (button) show(current + Number(button.dataset.testimonialStep));
  };
  const onKey = (event: KeyboardEvent) => {
    if (
      event.target !== track ||
      !["ArrowLeft", "ArrowRight"].includes(event.key)
    )
      return;
    event.preventDefault();
    show(current + (event.key === "ArrowRight" ? 1 : -1));
  };
  const onTouchStart = (event: TouchEvent) => {
    const first = event.touches.length === 1 ? event.touches[0] : undefined;
    touch = first && {
      id: first.identifier,
      x: first.clientX,
      y: first.clientY,
    };
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touch;
    touch = undefined;
    if (!start) return;
    const end = [...event.changedTouches].find(
      (point) => point.identifier === start.id,
    );
    if (!end) return;
    const x = end.clientX - start.x;
    const y = end.clientY - start.y;
    if (Math.abs(x) >= 48 && Math.abs(x) > 1.5 * Math.abs(y))
      show(current - Math.sign(x));
  };
  track.classList.add("is-carousel");
  nav.hidden = false;
  show(0);
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  section.addEventListener("click", onClick, { signal });
  track.addEventListener("keydown", onKey, { signal });
  track.addEventListener("touchstart", onTouchStart, { passive: true, signal });
  track.addEventListener("touchend", onTouchEnd, { passive: true, signal });
  return () => lifecycle.abort();
}
