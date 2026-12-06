import { resources, type PublicResource } from "../content";
import { sitePath } from "../paths";

/** A short preview of the complete Free Resources inventory. */
const preview = resources.filter((resource) =>
  ["scorecard", "toolkit"].includes(resource.id),
);

/** The full catalog owns access and fulfillment; the homepage shows only a taste. */
const resourceLink = (resource: PublicResource) => {
  const href =
    resource.id === "scorecard"
      ? sitePath("resources/#scorecard")
      : sitePath("resources/#toolkit");
  return `<a class="link" href="${href}">${resource.action}&nbsp;→</a>`;
};

const resourceCard = (resource: PublicResource) => `
  <article class="resource material-card" data-reading-leaf>
   <h3>${resource.title}</h3>
   <p class="body">${resource.id === "scorecard" ? "Assess your AI use, data practices and workflow readiness before deciding where to focus." : "Rehearse an executive decision with a fictional workshop brief."}</p>
   <p class="note--plain access">${resource.id === "scorecard" ? "18 quick questions · Personal report and PDF · No email required" : "Three executive practice exercises"}</p>
   ${resourceLink(resource)}
  </article>`;

/**
 * Start Here: a deliberately short preview of useful first steps. The scorecard
 * runs on the full Resources page; the toolkit opens the practice exercises in the resource rack.
 */
export function resourcesSection() {
  return `<section id="resources" class="band wrap resources" aria-labelledby="resources-title">
 <div class="section-head" data-reading-leaf>
  <div><p class="note section-label">Free resources</p><h2 id="resources-title" class="display">Not ready to talk? Start here</h2></div>
  <a class="link" href="${sitePath("resources/")}">All free resources&nbsp;→</a>
 </div>
 <div class="resource-grid resource-grid--preview">${preview.map(resourceCard).join("")}</div>
</section>`;
}
