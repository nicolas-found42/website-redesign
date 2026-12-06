/**
 * The whole site is one world. Every room is a model standing at its own place
 * in it, and moving between pages is the camera travelling there, never a page
 * load or a fade. This file is the map: where each station stands, which model
 * it is, and how a piece of page markup finds its station and camera shot.
 */
export type StationId =
  | "foundry"
  | "briefing"
  | "company"
  | "audience"
  | "service-floor"
  | "testimonials"
  | "dispatch"
  | "consultation"
  | "departure"
  | "services"
  | "industries"
  | "editorial"
  | "registration"
  | "scorecard"
  | "archive";

export interface StationSpec {
  id: StationId;
  /** File under `assets/3d`; chapter models ship a portrait layout too. */
  file: string;
  layouts: boolean;
  /** Position in the shared workshop, in authored scene units. */
  position: readonly [number, number];
  /** Lit by a baked light map under the foundry rig rather than the plain rig. */
  baked?: boolean;
  /** Wider screens show the landscape camera cropped by this aspect divisor. */
  landscapeAspect?: number;
}

export const floorY = -0.18;
export const workshop = {
  left: -26,
  right: 112,
  back: -17,
  front: 80,
  ceiling: 19,
} as const;

const table: StationSpec[] = [
  {
    id: "foundry",
    file: "foundry",
    layouts: true,
    position: [0, 0],
    baked: true,
  },
  { id: "briefing", file: "briefing", layouts: true, position: [41, 0] },
  {
    id: "company",
    file: "company-register",
    layouts: false,
    position: [65, 0],
  },
  {
    id: "audience",
    file: "audience-workbench",
    layouts: false,
    position: [79, 0],
  },
  {
    id: "service-floor",
    file: "service-floor",
    layouts: true,
    position: [28, 28],
    baked: true,
    landscapeAspect: 2.03,
  },
  {
    id: "testimonials",
    file: "testimonial-carousel",
    layouts: false,
    position: [93, 0],
  },
  {
    id: "dispatch",
    file: "dispatch-rack",
    layouts: false,
    position: [63, 28],
  },
  {
    id: "consultation",
    file: "consultation",
    layouts: true,
    position: [0, 28],
  },
  { id: "departure", file: "departure", layouts: true, position: [0, 56] },
  { id: "services", file: "services", layouts: true, position: [28, 56] },
  { id: "industries", file: "industries", layouts: true, position: [58, 56] },
  { id: "editorial", file: "editorial", layouts: true, position: [90, 56] },
  {
    id: "registration",
    file: "registration-bridge",
    layouts: false,
    position: [77, 28],
  },
  {
    id: "archive",
    file: "archive-machine",
    layouts: false,
    position: [89, 28],
  },
  {
    id: "scorecard",
    file: "archive-machine",
    layouts: false,
    position: [101, 28],
  },
];

export const stationSpecs = new Map(table.map((spec) => [spec.id, spec]));

/** Camera times in the foundry's one authored shot, as the page hash names them. */
export const foundryShots = {
  strike: { time: 0, hash: "hero" },
  assembly: { time: 0.54, hash: "press-workflows" },
  dispatch: { time: 1, hash: "press-resources" },
} as const;
export type FoundryShot = keyof typeof foundryShots;

/** The three service bays on the floor, in the order their buttons appear. */
export const floorStops = [0.14, 0.54, 0.97] as const;
export const floorAnchors = [
  "service-training",
  "service-automation",
  "service-product",
] as const;

export function serviceBay(time: number) {
  return Math.max(
    0,
    floorStops.findIndex((stop) => stop === time),
  );
}

/** Where in the world a page room stands and how the camera frames it. */
export interface Placement {
  station: StationId;
  /** Position in the station's authored camera shot, 0 to 1. */
  time: number;
}

const bayFor: Record<string, StationId> = {
  audience: "audience",
  registration: "registration",
  scorecard: "scorecard",
  dispatch: "dispatch",
};

const chapterStation: Record<string, StationId> = {
  briefing: "briefing",
  consultation: "consultation",
  departure: "departure",
  editorial: "editorial",
  industries: "industries",
  services: "services",
};

/**
 * Finds the placement of one room element. `fragment` is the address fragment
 * that names a camera shot inside the foundry or the service floor.
 */
export function placementOf(room: HTMLElement, fragment = ""): Placement {
  const asset = room.dataset.pressAsset;
  if (room.hasAttribute("data-press")) {
    if (asset && chapterStation[asset])
      return {
        station: chapterStation[asset],
        time: Number(room.dataset.pressPosition ?? 0),
      };
    const start =
      room.dataset.pressStart === "dispatch" ? "dispatch" : "strike";
    const named = Object.entries(foundryShots).find(
      ([, shot]) => shot.hash === fragment,
    )?.[0] as FoundryShot | undefined;
    return { station: "foundry", time: foundryShots[named ?? start].time };
  }
  if (room.id === "services") {
    const stop = floorAnchors.indexOf(
      fragment as (typeof floorAnchors)[number],
    );
    return { station: "service-floor", time: floorStops[Math.max(0, stop)] };
  }
  if (room.id === "companies") return { station: "company", time: 0 };
  if (room.id === "testimonials") return { station: "testimonials", time: 0 };
  const machine = room.dataset.readingMachine ?? "";
  return { station: bayFor[machine] ?? "archive", time: 0 };
}
