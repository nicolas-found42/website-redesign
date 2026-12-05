import { audiences } from "../audiences";
import { directoryKeys } from "../depth/press-markup";

export function audiencesSection() {
  const audienceLinks = audiences
    .map(
      ({ id, choice }) =>
        `<a class="link" href="#audience-${id}">${choice}</a>`,
    )
    .join("");
  const articles = audiences
    .map(
      (audience) =>
        `<article class="audience-panel" id="audience-${audience.id}" aria-labelledby="audience-${audience.id}-title">
      <div class="audience-heading">
        <p class="audience-kicker note">${audience.kicker}</p>
        <h3 id="audience-${audience.id}-title" class="audience-scene-title">${audience.choice}</h3>
      </div>
      <div class="audience-brief">
        <p class="body">${audience.proposition}</p>
        <ul class="scope-list audience-points">${audience.points.map((point) => `<li>${point}</li>`).join("")}</ul>
        <div class="reading-jumps">
          <a class="link" href="${audience.link.href}">${audience.link.label}&nbsp;→</a>
          <a class="link" href="#audiences">Back to directory</a>
        </div>
      </div>
    </article>`,
    )
    .join("");
  return `<section id="audiences" class="band wrap audiences" data-reading-hall data-reading-machine="audience" aria-labelledby="audiences-title">
 ${directoryKeys()}
 <div class="archive-intro" data-reading-leaf>
   <p class="note section-label">Who we help</p>
   <h2 id="audiences-title" class="display">Find the work that sounds like yours</h2>
   <p class="lead">Whether you are an executive, an individual contributor, or an AI builder, we have workshops tailored to your role that will put Claude to work and save you 4-8 hours every week.</p>
   <nav class="reading-jumps" aria-label="Choose an audience">${audienceLinks}</nav>
 </div>
 ${articles}
</section>`;
}
