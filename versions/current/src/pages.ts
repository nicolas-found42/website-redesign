import {
  resources,
  industries,
  biography,
  principles,
  essays,
  claudeGloss,
  industryFounder,
  services,
  destinationRegister,
} from "./content";
import { previewNotice, siteHeader, siteFooter } from "./homepage/chrome";
import { inquirySection } from "./homepage/inquiry";
import { servicesSection } from "./homepage/services";
import { audiencesSection } from "./homepage/audiences";
import { sitePath } from "./paths";
import { folioGrip, workingObjects, type Study } from "./depth/exhibit-markup";
import { catalogSections } from "./catalog";
import { starterSkills } from "./resource-materials";
import { directoryKeys, dispatchLinks, pressStage } from "./depth/press-markup";
export const pageMeta: Record<string, { title: string; description: string }> =
  {
    "": {
      title: "Found42 — Hands-on Claude skills and training for business",
      description:
        "Found42 helps non-technical teams use AI in the work they already own: role-specific training, tailored skills and workflows, and automation of repeatable work.",
    },
    resources: {
      title: "Free Claude Resources | Found42",
      description:
        "Assess one workflow and explore playbooks, skills and practical training shaped around real work.",
    },
    services: {
      title: "Training Tracks, Formats & Services | Found42",
      description:
        "Explore five training tracks, six delivery formats, custom builds, advisory services and no-charge starting sessions.",
    },
    "industries/private-equity": {
      title: "AI for Private Equity | Found42",
      description:
        "Claude workflows shaped around your firm’s deal screening, diligence and review criteria.",
    },
    "industries/portfolio-companies": {
      title: "AI for Portfolio Companies | Found42",
      description:
        "Role-based training and Claude skills for portfolio operations, reviews, plans and team adoption.",
    },
    "industries/b2b-saas": {
      title: "AI for Software Companies | Found42",
      description:
        "Claude workflows shaped around your customer context, product feedback and go-to-market work.",
    },
    about: {
      title: "About Found42 | Richard Achée, Founder and CEO",
      description:
        "Meet Richard Achée and the business experience behind Found42’s practical, customized AI work.",
    },
    blog: {
      title: "Operator Notes | Found42",
      description:
        "Preview essays on role-specific Claude skills, workflow design and human review.",
    },
  };
const sectionLabel = (label: string) =>
  `<p class="note section-label">${label}</p>`;
/** An opening's lead, followed by what Claude is whenever the lead names it. */
const lead = (body: string) =>
  `<p class="lead">${body}</p>${body.includes("Claude") ? `<p class="note--plain gloss">${claudeGloss}</p>` : ""}`;
const folioDestinations: Partial<Record<Study, string>> = {
  workflows: "engagements",
  resources: "scorecard",
  diligence: "industry-work",
  portfolio: "industry-work",
  software: "industry-work",
  about: "founder",
  blog: "essays",
};
interface Chapter {
  asset: "editorial" | "industries" | "services";
  still: string;
  position: number;
  links: string;
}
const opening = (
  label: string,
  title: string,
  body: string,
  aside: string,
  study?: Study,
  quickLinks = "",
  chapter?: Chapter,
) => {
  const dispatch = study === "resources";
  const press = chapter
    ? ` data-press data-press-start="chapter" data-press-asset="${chapter.asset}" data-press-position="${chapter.position}" data-press-name="${label}"`
    : dispatch
      ? ' data-press data-press-start="dispatch"'
      : "";
  const navigation = chapter?.links ?? (dispatch ? dispatchLinks(false) : "");
  const author =
    study === "blog" || study === "about" || chapter?.asset === "industries";
  const heading = `<h1 class="display" data-solid-lettering>${title}</h1>`;
  const openingCopy = `<div class="opening-copy${author ? " opening-archive-title" : ""}"${press && !author ? " data-reading-leaf" : ""}>${author ? heading : `${sectionLabel(label)}${heading}${lead(body)}<a class="action" href="${destinationRegister.liveInquiry}" data-dialog="contact">Talk to our team&nbsp;→</a>${quickLinks ? `<div class="opening-links">${quickLinks}</div>` : ""}`}</div>`;
  const ledger =
    press && !author
      ? `<div class="opening-ledger reading-world" data-reading-hall data-reading-machine="registration">${directoryKeys()}${openingCopy}</div>`
      : openingCopy;
  return `<section class="page-opening wrap folio-spread"${study ? " data-folio" : ""}${press}>
    ${press ? pressStage(chapter?.still) : ""}
    ${ledger}
    <div class="opening-companion">${study ? workingObjects(study, study === "workflows") : ""}${aside ? `<aside class="page-aside">${aside}</aside>` : ""}</div>
    ${study && folioDestinations[study] ? folioGrip(folioDestinations[study]) : ""}
    ${navigation ? `<nav class="press-chapters" aria-label="${label}">${navigation}</nav>` : ""}
  </section>`;
};
/** Deliver the original skill archives without requiring an email or Drive access. */
function resourceMaterials(id: string) {
  if (id === "library")
    return `<div id="starter-files" class="wrap resource-materials"><div class="starter-grid">${starterSkills.map((skill) => `<article data-reading-leaf><h3>${skill.title}</h3><p>${skill.description}</p><a class="link" href="${sitePath(`resources/skills/${skill.file}`)}" download="${skill.file}">Download ${skill.title.toLowerCase()} skill&nbsp;→</a></article>`).join("")}</div><p class="note--plain" data-reading-leaf>These are Claude custom skill packages. Upload the .skill file using Claude’s custom skill settings, then configure it for your work and review its outputs. A Claude account with custom skills enabled is required. See <a class="link" href="https://support.claude.com/en/articles/12512198-how-to-create-custom-skills">Claude’s custom skill instructions</a>.</p></div>`;
  if (id === "course")
    return `<div class="wrap resource-materials" data-reading-leaf><h3>Set up your advisor</h3><p>The package includes a context template and scenario prompts. Fill in references/my-context-template.md and save it as references/my-context.md to calibrate the advisor to your role, organization and priorities. Keep confidential context in your own copy.</p><a class="link" href="${sitePath("resources/skills/strategic-advisor.skill")}" download="strategic-advisor.skill">Download the strategic advisor skill&nbsp;→</a></div>`;
  return "";
}
function resourcesPage() {
  return (
    opening(
      "Free resources",
      "Start with the work.",
      "Five free resources to explore: a readiness check, workshop materials, a published playbook request, four Claude skill packages and a Strategic Advisor lesson.",
      '<p class="note page-aside-label">No abstract AI curriculum.</p>',
      "resources",
      '<a class="link" href="#scorecard">Take the AI Readiness Scorecard&nbsp;→</a>',
    ) +
    `<section id="scorecard" class="wrap band readiness-bay" data-reading-hall data-reading-machine="scorecard"><div class="content-split scorecard-split"><div class="scorecard-intro" data-reading-leaf><p class="note section-label">AI Readiness Scorecard</p><h2 class="display">How ready are you to get real work done with AI?</h2><p>Answer 18 quick questions about how you use AI today. You'll get a personal report showing your readiness stage, what's holding you back, and the changes that would get AI doing more of your work.</p><p>Your report includes an overall score, your readiness stage, five area results and practical next steps. Read it here and download a PDF.</p><p class="note--plain">No email required. Name and role are optional. Answers stay on this page and nothing is sent or saved by the site.</p></div><div id="scorecard-app" class="assessment scorecard" role="group" aria-label="AI Readiness Scorecard"><noscript><p class="assessment-body">Turn on JavaScript to answer the scorecard and generate your personal report and PDF in your browser. You can still explore the free resources below.</p></noscript></div></div><details class="workflow-preview" data-workflow-tray><summary>Try the four-question workflow preview · No email required</summary><p>From the redesign prototype: test one workflow against repetition, output clarity, review safety and frequency. It is separate from the AI Readiness Scorecard above, which looks at your AI use across five areas rather than one workflow.</p><div id="assessment" class="assessment" aria-label="Workflow discussion preview"></div></details></section>` +
    `<div class="reading-world" data-reading-hall data-reading-machine="dispatch">${directoryKeys()}` +
    resources
      .filter((resource) => resource.id !== "scorecard")
      .map((resource) => {
        const access =
          resource.id === "playbook"
            ? `<a class="link" href="${resource.href}">${resource.action}&nbsp;→</a><p class="note--plain">The published playbook is requested on found42.com. Its form asks for your email, LinkedIn profile and a human check.</p>`
            : `<a class="link" href="${resource.href}">${resource.action}&nbsp;→</a>`;
        return `<section id="${resource.id}" class="resource-detail"><div class="wrap content-split"><div data-reading-leaf><h2 class="display">${resource.title}</h2><p>${resource.description}</p><a class="link" href="${destinationRegister.liveInquiry}" data-dialog="contact" data-interest="${resource.title}">Want this tailored? Talk to us&nbsp;→</a></div><div class="resource-access" data-reading-leaf><h3>${resource.outcome}</h3><p class="note--plain">${resource.gate}</p>${access}</div></div>${resourceMaterials(resource.id)}</section>`;
      })
      .join("") +
    `<section class="wrap band closing-band" data-reading-leaf><h2 class="display">A pattern is a starting point.</h2><p>For publicly available workshop materials, explore the <a class="link" href="${destinationRegister.toolkit}">C-Level AI Toolkit&nbsp;→</a>: video, slides, fictional practice cases and custom GPT links. Its practice advisors are custom GPTs, so they need a ChatGPT account. The toolkit’s custom GPT exercises are separate from the Claude skill packages above.</p><p class="lead">Bespoke work adapts it to your responsibilities, source documents and company’s quality standard. Your expertise supplies the context.</p><a class="link" href="${sitePath("services/#tracks")}">Explore training and services&nbsp;→</a></section></div>` +
    inquirySection()
  );
}
/**
 * What an engagement asks and gives, before a visitor is asked to make an
 * inquiry: the question a buyer has first and the service descriptions below
 * leave open.
 */
function engagementsBand() {
  const rows = [
    ["Starts with", "startsWith"],
    ["You provide", "youProvide"],
    ["You get", "youGet"],
  ] as const;
  return `<section id="engagements" class="wrap band engagements reading-world" data-reading-hall data-reading-machine="catalog" aria-labelledby="engagements-title">
    ${directoryKeys()}<div class="archive-intro" data-reading-leaf>
    ${sectionLabel("What an engagement looks like")}<h2 id="engagements-title" class="display">What working with us looks like.</h2></div><div class="engagement-grid">${services.map((service) => `<article data-reading-leaf><h3>${service.title}</h3><dl>${rows.map(([term, key]) => `<div><dt class="note">${term}</dt><dd>${service.engagement[key]}</dd></div>`).join("")}</dl></article>`).join("")}</div></section>`;
}
function servicesPage() {
  return (
    opening(
      "Services",
      'Training, skills and automations<br><span class="signal">for your real work.</span>',
      "Explore five training tracks, six delivery formats and ongoing services. Start with a no-charge session or inquire about the work your team needs.",
      "",
      "workflows",
      `<p class="note page-aside-label">On this page</p><ul class="page-jumps"><li><a class="link" href="#tracks">Training tracks</a></li><li><a class="link" href="#formats">Delivery formats</a></li><li><a class="link" href="#beyond-training">Beyond training</a></li><li><a class="link" href="#start-free">Start free</a></li></ul>`,
      {
        asset: "services",
        still: "services-catalog",
        position: 0.54,
        links:
          chapterLink("return", sitePath(""), "Return to opening") +
          chapterLink("dispatch", sitePath("resources/"), "Free resources") +
          chapterLink(
            "workshops-service",
            "#service-training",
            "Explore workshops",
          ) +
          chapterLink(
            "explore-workflows",
            "#service-automation",
            "Explore workflows",
          ) +
          chapterLink(
            "automations-service",
            "#service-product",
            "Explore automations",
          ),
      },
    ) +
    engagementsBand() +
    audiencesSection() +
    servicesSection() +
    catalogSections() +
    inquirySection()
  );
}
/**
 * Who a reader would be dealing with, for an industry whose first question is
 * whether anyone here has done this before. The About page carries the rest.
 */
const founderBand = (lines: readonly string[]) =>
  `<section class="wrap band biography founder-band" aria-labelledby="founder-title"><figure class="portrait" data-reading-leaf><img src="${sitePath("assets/richard-achee.png")}" alt="Richard Achée, Founder and CEO of Found42" width="750" height="750" loading="lazy"><figcaption class="note">Richard Achée, Founder and CEO</figcaption></figure><div data-reading-leaf>${sectionLabel("Founder and CEO")}<h2 id="founder-title" class="display">Richard Achée</h2>${lines.map((line) => `<p>${line}</p>`).join("")}<a class="link" href="${sitePath("about/")}">Meet Richard Achée&nbsp;→</a></div></section>`;
const industryStudy: Record<keyof typeof industries, Study> = {
  "private-equity": "diligence",
  "portfolio-companies": "portfolio",
  "b2b-saas": "software",
};

function chapterLink(
  key: string,
  target: string,
  name: string,
  options: { article?: string; position?: number } = {},
) {
  const { article, position } = options;
  return `<a href="${target}" data-press-key="${key}" data-press-controls="chapter"${article ? ` data-press-article="${article}"` : ""}${position !== undefined ? ` data-press-travel="${position}"` : ""}>${name}</a>`;
}

const industryPositions: Record<keyof typeof industries, number> = {
  "private-equity": 0,
  "portfolio-companies": 83 / 167,
  "b2b-saas": 1,
};

function industryPage(key: keyof typeof industries) {
  const d = industries[key];
  const founder = industryFounder[key];
  return (
    opening(
      d.name,
      d.title,
      d.intro,
      `<p class="page-stat">${d.aside}</p><h2 class="heading-h3">${d.asideTitle}</h2>${d.asideBody ? `<p>${d.asideBody}</p>` : ""}`,
      industryStudy[key],
      "",
      {
        asset: "industries",
        still: key,
        position: industryPositions[key],
        links:
          chapterLink(`industry-${key}-contact`, "#contact", d.cta) +
          chapterLink(
            `industry-${key}-training-tracks`,
            sitePath("services/#tracks"),
            "Explore training tracks",
          ) +
          chapterLink(
            `industry-${key}-scorecard`,
            sitePath("resources/#scorecard"),
            "Take the AI Readiness Scorecard",
          ),
      },
    ) +
    `<div class="reading-world" data-reading-hall data-reading-machine="industry">
    ${directoryKeys()}
    <div class="wrap archive-intro" data-reading-leaf>
      ${sectionLabel(d.name)}${lead(d.intro)}<p class="note">${d.aside}</p><h2 class="heading-h3">${d.asideTitle}</h2>${d.asideBody ? `<p>${d.asideBody}</p>` : ""}
      <a class="action" href="${destinationRegister.liveInquiry}" data-dialog="contact">Talk to our team&nbsp;→</a>
    </div>
    <section id="industry-work" class="band on-ink" data-ground="ink">
      <div class="wrap">
        <div class="section-head" data-reading-leaf><div>${sectionLabel("Where we work")}<h2 class="display">${d.heading}</h2></div><p class="lead">${d.context}</p></div>
        <div class="industry-grid">${d.items.map(([t, b]) => `<article data-reading-leaf><h3>${t}</h3><p>${b}</p></article>`).join("")}</div>
      </div>
    </section>
    ${founder ? founderBand(founder) : ""}
    <section class="wrap band" data-reading-leaf>
      ${sectionLabel("Built around your company")}<h2 class="display">Context in.<br>Judgment throughout.</h2><p>Built around your role, your industry, and your company—not a generic AI curriculum.</p>
      <a class="link" href="${sitePath("services/#tracks")}">Explore training tracks&nbsp;→</a><a class="link" href="${sitePath("resources/#scorecard")}">Take the AI Readiness Scorecard&nbsp;→</a>
    </section></div>` +
    inquirySection(d.cta, d.ctaBody)
  );
}
function aboutPage() {
  const introduction =
    "Found42 helps non-technical teams make Claude useful in the work they already own, without outsourcing judgment or buying into theatre.";
  const purpose =
    "The goal is not more AI activity. It is better work, with less drag.";
  return (
    opening(
      "Who we are",
      "Built for operators.",
      introduction,
      "",
      "about",
      "",
      {
        asset: "editorial",
        still: "about",
        position: 0,
        links:
          chapterLink("about-founder", "#founder", "Meet Richard Achée") +
          chapterLink("about-blog", sitePath("blog/"), "Operator notes", {
            position: 1,
          }),
      },
    ) +
    `<div class="reading-world" data-reading-hall>${directoryKeys()}<div class="wrap archive-intro" data-reading-leaf>${sectionLabel("Who we are")}${lead(introduction)}<p>${purpose}</p><a class="action" href="${destinationRegister.liveInquiry}" data-dialog="contact">Talk to our team&nbsp;→</a></div><section id="founder" class="wrap band biography"><figure class="portrait" data-reading-leaf><img src="${sitePath("assets/richard-achee.png")}" alt="Richard Achée, Founder and CEO of Found42" width="750" height="750"><figcaption class="note">Richard Achée, Founder and CEO</figcaption></figure><div data-reading-leaf>${sectionLabel("Founder and CEO")}<h2 class="display">Richard Achée</h2><p>${biography[0]}</p><ul class="scope-list">${biography
      .slice(1, 4)
      .map((t) => `<li>${t}</li>`)
      .join("")}</ul>${biography
      .slice(4)
      .map((t) => `<p>${t}</p>`)
      .join(
        "",
      )}</div></section><section class="on-ink band" data-ground="ink"><div class="wrap"><div data-reading-leaf>${sectionLabel("Operating principles")}<h2 class="display">Useful. Testable. Owned.</h2></div><div class="principles">${principles.map(([t, b]) => `<article data-reading-leaf><h3>${t}</h3><p>${b}</p></article>`).join("")}</div><p class="lead" data-reading-leaf>That means training and systems shaped around the knowledge owners: their role, industry, company and standards for good work.</p></div></section></div>` +
    inquirySection()
  );
}
function blogPage() {
  const blogLead =
    "Field notes on training teams, designing Claude skills, and deciding what should, and should not, be automated.";
  return (
    opening(
      "Operator notes",
      'Useful thinking,<br><span class="signal">plainly written.</span>',
      blogLead,
      "",
      "blog",
      "",
      {
        asset: "editorial",
        still: "blog",
        position: 1,
        links:
          chapterLink("blog-essays", "#essays", "Read the notes") +
          chapterLink(
            "blog-about",
            sitePath("about/#founder"),
            "Meet the founder",
            { position: 0 },
          ) +
          essays
            .map((essay, index) =>
              chapterLink(
                `blog-essay-${index + 1}`,
                `#essay-${index + 1}`,
                essay.title,
                { article: `essay-${index + 1}` },
              ),
            )
            .join(""),
      },
    ) +
    `<section id="essays" class="wrap band essay-list" data-reading-hall aria-label="Essay excerpts">${directoryKeys()}<div class="archive-intro" data-reading-leaf><p class="note">Operator notes</p>${lead(blogLead)}<p>Three method excerpts from Found42’s existing essay drafts. No newsletter subscription is available yet.</p><a class="action" href="${destinationRegister.liveInquiry}" data-dialog="contact">Talk to our team&nbsp;→</a></div>${essays.map((essay, index) => `<article id="essay-${index + 1}" data-proof-panel><p class="note">Draft excerpt</p><div><h2>${essay.title}</h2><p>${essay.description}</p><details class="essay-body"><summary>Read ${essay.title.toLowerCase()}</summary>${essay.sections.map((section) => `<section><h3>${section.title}</h3>${section.paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join("")}</section>`).join("")}</details></div></article>`).join("")}<p class="note--plain">Selected method sections from existing Found42 drafts, edited for this preview. Full articles await editorial review.</p><a class="link" href="${sitePath("resources/#scorecard")}">Try the readiness check now&nbsp;→</a></section>`
  );
}
export function renderPage(route: string) {
  const content =
    route === "resources"
      ? resourcesPage()
      : route === "services"
        ? servicesPage()
        : route === "about"
          ? aboutPage()
          : route === "blog"
            ? blogPage()
            : route === "industries/private-equity"
              ? industryPage("private-equity")
              : route === "industries/portfolio-companies"
                ? industryPage("portfolio-companies")
                : route === "industries/b2b-saas"
                  ? industryPage("b2b-saas")
                  : `<section class="reading-world missing-room band" data-reading-hall aria-labelledby="missing-page">
                    ${directoryKeys()}
                    <div class="wrap archive-intro" data-reading-leaf>
                      ${sectionLabel("404")}<h1 id="missing-page" class="display">Page not found.</h1>
                      <p>This destination is not part of the Found42 preview.</p>
                      <a class="action" href="${sitePath()}">Return home&nbsp;→</a>
                    </div>
                  </section>`;
  // #148 scopes the notice to the eight content pages. The 404 opening already
  // says it is not part of the preview, so the notice would repeat it there.
  const notice = route === "404" ? "" : previewNotice();
  return (
    siteHeader() + `<main id="main">${notice}${content}</main>` + siteFooter()
  );
}
