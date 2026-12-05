import { claudeGloss, destinationRegister } from "../content";
import { arrow, icon } from "../icons";
import { sitePath } from "../paths";
import { folioGrip, workingObjects } from "../depth/exhibit-markup";
import { dispatchLinks, pressStage } from "../depth/press-markup";

/**
 * The opening spread. The headline says what Found42 does in plain words —
 * training teams, building useful skills and automating repeatable work. The
 * two actions give consultation and self-serve visitors clear routes: the
 * consultation action opens the existing dialog; the resource action opens
 * the full resource page. The attributed
 * workshop account sits under the actions, in the same column.
 *
 * The press carries the opening actions to the assembly floor and dispatch.
 */
export function hero() {
  return `<section id="hero" class="hero" aria-labelledby="hero-title" data-press>
 ${pressStage()}
 <div class="wrap hero-inner folio-spread" data-folio>
  <div class="hero-copy">
   <p class="note section-label hero-eyebrow" data-press-copy="label">Claude skills and training for business</p>
   <h1 id="hero-title" class="display" data-solid-lettering><span class="sentence">Train teams.</span> <span class="sentence">Build useful skills.</span> <span class="sentence"><span class="signal">Automate the work.</span></span></h1>
   <p class="lead hero-lead" data-press-copy="lead">Found42 helps non-technical teams use AI in the work they already own. We train people how to create and use Claude Skills tailored to their roles, and automate repeatable work while judgment stays with your team.</p>
   <p class="note--plain hero-gloss" data-press-copy="gloss">${claudeGloss}</p>
   <div class="hero-actions">
    <a class="action" href="${destinationRegister.liveInquiry}" data-dialog="contact" data-press-key="contact" data-press-controls="strike">Talk to us ${icon("right")}</a>
    <a class="action action--ghost" href="${sitePath("resources/")}" data-press-key="resources" data-press-controls="strike">Explore free resources ${arrow}</a>
   </div>
  </div>
  ${workingObjects("workshops", true)}
  <figure class="hero-proof" aria-labelledby="hero-proof-title">
   <p class="note" id="hero-proof-title" data-press-copy="participant-heading">What a participant said</p>
   <blockquote><p data-press-copy="quotation">“What stood out in the C-Level AI workshop was how practical it was.”</p></blockquote>
   <figcaption data-press-copy="attribution">Paul Keely · Co-founder and Managing Director, Palladium Security LLC</figcaption>
  </figure>
  ${folioGrip("companies")}
 </div>
 <nav class="press-chapters" aria-label="Press chapters">
  <a href="${sitePath("services/#service-training")}" data-press-key="workshops" data-press-controls="strike">Workshops</a>
  <a href="${sitePath("services/#service-automation")}" data-press-key="workflows" data-press-controls="strike">Workflows</a>
  <a href="${sitePath("services/#service-product")}" data-press-key="automations" data-press-controls="strike">Automations</a>
  <a href="${sitePath("services/#service-automation")}" data-press-key="explore-workflows" data-press-controls="assembly">Explore workflows</a>
  <a href="#hero" data-press-key="return" data-press-controls="assembly">Return to opening</a>
  <a href="${sitePath("services/#service-training")}" data-press-key="workshops-service" data-press-controls="assembly">Explore workshops</a>
  <a href="${sitePath("services/#service-product")}" data-press-key="automations-service" data-press-controls="assembly">Explore automations</a>
  <a href="${sitePath("resources/")}" data-press-key="dispatch" data-press-controls="assembly">Free resources</a>
  ${dispatchLinks(true)}
 </nav>
</section>
<div class="opening-brief" data-press data-press-start="chapter" data-press-asset="briefing" data-press-position="0.22" data-press-name="Opening brief">
 ${pressStage("briefing")}
</div>`;
}
