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
  | "archive";

export interface StationSpec {
  id: StationId;
  /** File under `assets/3d`; chapter models ship a portrait layout too. */
  file: string;
  layouts: boolean;
  /** Grid cell in the world; see `cellSize`. */
  cell: readonly [number, number];
  /** Lit by a baked light map under the foundry rig rather than the plain rig. */
  baked?: boolean;
  /** Reading bays are the machines page content is docked against. */
  bay?: boolean;
  /** Wider screens show the landscape camera cropped by this aspect divisor. */
  landscapeAspect?: number;
}

export const cellSize = { x: 86, z: 74 } as const;

const table: StationSpec[] = [
  { id: "foundry", file: "foundry", layouts: true, cell: [0, 0], baked: true },
  { id: "briefing", file: "briefing", layouts: true, cell: [1, 0] },
  { id: "company", file: "company-register", layouts: false, cell: [2, 0] },
  {
    id: "audience",
    file: "audience-workbench",
    layouts: false,
    cell: [3, 0],
    bay: true,
  },
  {
    id: "service-floor",
    file: "service-floor",
    layouts: true,
    cell: [3, 1],
    baked: true,
    landscapeAspect: 2.03,
  },
  {
    id: "testimonials",
    file: "testimonial-carousel",
    layouts: false,
    cell: [2, 1],
  },
  {
    id: "dispatch",
    file: "dispatch-rack",
    layouts: false,
    cell: [1, 1],
    bay: true,
  },
  { id: "consultation", file: "consultation", layouts: true, cell: [0, 1] },
  { id: "departure", file: "departure", layouts: true, cell: [0, 2] },
  { id: "services", file: "services", layouts: true, cell: [1, 2] },
  { id: "industries", file: "industries", layouts: true, cell: [2, 2] },
  { id: "editorial", file: "editorial", layouts: true, cell: [3, 2] },
  {
    id: "registration",
    file: "registration-bridge",
    layouts: false,
    cell: [0, 3],
    bay: true,
  },
  {
    id: "archive",
    file: "archive-machine",
    layouts: false,
    cell: [1, 3],
    bay: true,
  },
];

export const stationSpecs = new Map(table.map((spec) => [spec.id, spec]));

export function stationOrigin(id: StationId) {
  const [x, z] = stationSpecs.get(id)!.cell;
  return { x: x * cellSize.x, z: z * cellSize.z };
}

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

/** Where in the world a page room stands and how the camera frames it. */
export interface Placement {
  station: StationId;
  /** Position in the station's authored camera shot, 0 to 1. */
  time: number;
}

const bayFor: Record<string, StationId> = {
  audience: "audience",
  registration: "registration",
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
