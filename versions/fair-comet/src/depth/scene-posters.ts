import { routeFromPath, sitePath } from "../paths";

export interface ScenePoster {
  landscape: string;
  portrait: string;
}

function poster(scene: string, pose = ""): ScenePoster {
  return {
    landscape: sitePath(`assets/3d/${scene}-landscape${pose}.webp`),
    portrait: sitePath(`assets/3d/${scene}-portrait${pose}.webp`),
  };
}

const strike = poster("foundry");
const assembly = poster("foundry", "-workflows");
const dispatch = poster("foundry", "-dispatch");
const workshop = poster("service-floor");

const openings = new Map<string, ScenePoster>([
  ["", strike],
  ["services", poster("services-catalog")],
  ["resources", dispatch],
  ["industries/private-equity", poster("private-equity")],
  ["industries/portfolio-companies", poster("portfolio-companies")],
  ["industries/b2b-saas", poster("b2b-saas")],
  ["about", poster("about")],
  ["blog", poster("blog")],
]);

const rooms = new Map<string, ScenePoster | undefined>([
  ["hero", strike],
  ["opening-brief", poster("briefing")],
  ["companies", poster("company-conveyor")],
  ["services", workshop],
  ["testimonials", poster("testimonial-room")],
  ["engagements", poster("services-engagements")],
  ["training-catalog", poster("training-catalog-room")],
  ["scorecard", poster("scorecard-room")],
  ["resource-rack", poster("resource-rack-room")],
  ["contact", poster("consultation")],
  ["departure", poster("departure")],
  // The live capture of each of these rooms is a specific inner landing.
  ["audiences", undefined],
  ["founder-resources", undefined],
  ["registration", undefined],
  ["industry-archive", undefined],
  ["about-archive", undefined],
  ["essays", undefined],
]);

const anchorPosters = new Map<string, [roomId: string, image: ScenePoster]>([
  ["press-workflows", ["hero", assembly]],
  ["press-resources", ["hero", dispatch]],
  ["service-training", ["services", workshop]],
  ["service-automation", ["services", poster("service-floor-workflows")]],
  ["service-product", ["services", poster("service-floor-automations")]],
  ["audience-builders", ["audiences", poster("audience-builders-room")]],
  ["resources", ["founder-resources", poster("home-resources-room")]],
  ["tracks", ["training-catalog", poster("training-catalog-room")]],
  ["toolkit", ["resource-rack", poster("resource-rack-room")]],
  ["founder", ["about-archive", poster("about-founder-room")]],
  ["essay-2", ["essays", poster("essay-two-room")]],
]);

const registrations = new Map<string, ScenePoster>([
  ["services", poster("services-registration")],
  ["resources", poster("resources-registration")],
]);

const industryWork = new Map<string, ScenePoster>([
  ["industries/private-equity", poster("private-equity-work-room")],
  ["industries/portfolio-companies", poster("portfolio-companies-work-room")],
  ["industries/b2b-saas", poster("b2b-saas-work-room")],
]);

const liveWorkflow = poster("consultation-live-workflow");
const consultations = new Map<string, ScenePoster>([
  ["industries/private-equity", liveWorkflow],
  ["industries/portfolio-companies", liveWorkflow],
  ["industries/b2b-saas", poster("consultation-customer-workflow")],
]);

const routeRooms = new Map<string, readonly string[]>([
  [
    "",
    [
      "hero",
      "opening-brief",
      "companies",
      "audiences",
      "services",
      "testimonials",
      "founder-resources",
      "contact",
    ],
  ],
  [
    "services",
    [
      "opening",
      "registration",
      "engagements",
      "audiences",
      "services",
      "training-catalog",
      "contact",
    ],
  ],
  [
    "resources",
    ["opening", "registration", "scorecard", "resource-rack", "contact"],
  ],
  ["about", ["opening", "about-archive", "contact"]],
  ["blog", ["opening", "essays"]],
]);

/** A missing poster means the caller keeps the previous modeled scene until the target is live. */
export function scenePoster(
  roomId: string,
  route = "",
  fragment = "",
): ScenePoster | undefined {
  const anchor = fragment.replace(/^#/, "") || roomId;
  const page = routeFromPath(route);
  if (roomId === "opening" || roomId === "hero") {
    if (
      page === "" &&
      (anchor === "press-workflows" || anchor === "press-resources")
    )
      return anchorPosters.get(anchor)?.[1];
    return openings.get(roomId === "hero" ? "" : page);
  }
  if (roomId === "registration") return registrations.get(page);
  if (roomId === "contact") return consultations.get(page) ?? rooms.get(roomId);
  if (
    anchor === "industry-work" &&
    (roomId === "industry-archive" || roomId === anchor)
  )
    return industryWork.get(page);
  const alias = anchorPosters.get(anchor);
  if (alias && (alias[0] === roomId || anchor === roomId)) return alias[1];
  return anchor === roomId ? rooms.get(roomId) : undefined;
}

/** Cold landings can select their rendered pose before the scene module arrives. */
export function sceneEntryPosters(route: string): Record<string, ScenePoster> {
  const page = routeFromPath(route);
  const routeRoomIds =
    routeRooms.get(page) ??
    (industryWork.has(page)
      ? ["opening", "industry-archive", "contact"]
      : undefined);
  const entries: Record<string, ScenePoster> = {};
  if (!routeRoomIds) return entries;
  for (const roomId of [...routeRoomIds, "departure"]) {
    const image = scenePoster(roomId, page);
    if (image) entries[roomId] = image;
  }
  for (const [anchor, [roomId, image]] of anchorPosters) {
    if (routeRoomIds.includes(roomId)) entries[anchor] = image;
  }
  const work = industryWork.get(page);
  if (work) entries["industry-work"] = work;
  return entries;
}
