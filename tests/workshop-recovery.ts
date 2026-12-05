import type { BrowserContext } from "@playwright/test";

/** Select the service illustrations that remain usable after a model request fails. */
export function failWorkshopModel(context: BrowserContext) {
  return context.route("**/assets/3d/service-floor-*.glb", (route) =>
    route.abort("failed"),
  );
}
