import { claudeGloss, destinationRegister } from "../content";
import { arrow, icon } from "../icons";
import { sitePath } from "../paths";
import { folioGrip, workingObjects } from "../depth/exhibit-markup";

/**
 * The opening spread. The headline says what Found42 does in plain words —
 * training teams, building useful skills and automating repeatable work. The
 * two actions give consultation and self-serve visitors clear routes: the
 * consultation action opens the existing dialog; the resource action opens
 * the full resource page. The attributed
 * workshop account sits under the actions, in the same column.
 *
 * The exhibit sits in its own column, away from all reading and actions.
 */
export function hero() {
  return `<section id="hero" class="hero" aria-labelledby="hero-title" data-press>
 <div class="press-stage" data-press-stage>
  <picture class="press-still">
   <source media="(max-width: 700px)" srcset="${sitePath("assets/3d/foundry-portrait.webp")}">
   <img alt="" src="${sitePath("assets/3d/foundry-landscape.webp")}" width="448" height="252">
  </picture>
  <picture class="press-still press-still--workflows">
   <source media="(max-width: 700px)" srcset="${sitePath("assets/3d/foundry-portrait-workflows.webp")}">
   <img alt="" src="${sitePath("assets/3d/foundry-landscape-workflows.webp")}" width="448" height="252" loading="lazy">
  </picture>
  <p class="press-announcement" role="status"></p>
 </div>
 <div class="wrap hero-inner folio-spread" data-folio>
  <div class="hero-copy">
   <p class="note section-label hero-eyebrow">Claude skills and training for business</p>
   <h1 id="hero-title" class="display" data-solid-lettering><span class="sentence">Train teams.</span> <span class="sentence">Build useful skills.</span> <span class="sentence"><span class="signal">Automate the work.</span></span></h1>
   <p class="lead hero-lead">Found42 helps non-technical teams use AI in the work they already own. We train people how to create and use Claude Skills tailored to their roles, and automate repeatable work while judgment stays with your team.</p>
   <p class="note--plain hero-gloss">${claudeGloss}</p>
   <div class="hero-actions">
    <a class="action" href="${destinationRegister.liveInquiry}" data-dialog="contact" data-press-key="contact">Talk to us ${icon("right")}</a>
    <a class="action action--ghost" href="${sitePath("resources/")}" data-press-key="resources">Explore free resources ${arrow}</a>
   </div>
  </div>
  ${workingObjects("workshops", true)}
  <figure class="hero-proof" aria-labelledby="hero-proof-title">
   <p class="note" id="hero-proof-title">What a participant said</p>
   <blockquote><p>“What stood out in the C-Level AI workshop was how practical it was.”</p></blockquote>
   <figcaption>Paul Keely · Co-founder and Managing Director, Palladium Security LLC</figcaption>
  </figure>
  ${folioGrip("companies")}
 </div>
 <nav class="press-chapters" aria-label="Press chapters">
  <a href="${sitePath("services/#service-training")}" data-press-key="workshops">Workshops</a>
  <a href="${sitePath("services/#service-automation")}" data-press-key="workflows">Workflows</a>
  <a href="${sitePath("services/#service-product")}" data-press-key="automations">Automations</a>
  <a href="${sitePath("services/#service-automation")}" data-press-key="explore-workflows">Explore workflows</a>
  <a href="#hero" data-press-key="return">Return to opening</a>
 </nav>
 <label class="press-reading"><input type="checkbox" data-reading-mode hidden> Reading view</label>
</section>`;
}
