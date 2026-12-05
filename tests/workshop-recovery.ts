import type { BrowserContext } from "@playwright/test";

/** Select the service illustrations that remain usable after a model request fails. */
export function failWorkshopModel(context: BrowserContext) {
  return context.route("**/assets/3d/service-floor-*.glb", (route) =>
    route.abort("failed"),
  );
}

/** Exercise the native navigation and styles after the scene cannot load. */
export function failOpeningModels(context: BrowserContext) {
  return context.route(
    /\/assets\/3d\/(?:(?:foundry|editorial|industries|services|service-floor|briefing|consultation|departure)-(?:landscape|portrait)\.glb|space-grotesk-outline\.json)$/,
    (route) => route.abort("failed"),
  );
}
