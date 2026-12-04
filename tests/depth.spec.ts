import { expect, test, type Page } from "@playwright/test";

const preview = "http://127.0.0.1:4179/website-redesign/current/";
const artPath = /\/assets\/3d\/(?!folio|leaf|chapter)[^/]+\.glb$/;
const exhibit = (page: Page) => page.locator("[data-exhibit]");
const turn = (page: Page) =>
  page.getByRole("button", { name: "Turn object 45 degrees" });
const hasWebGL = (page: Page) =>
  page.evaluate(() =>
    Boolean(document.createElement("canvas").getContext("webgl2")),
  );

test.describe("no-script studies [production]", () => {
  test.use({ javaScriptEnabled: false });

  for (const [route, study] of [
    ["", "workshops"],
    ["services/", "workflows"],
    ["resources/", "resources"],
    ["industries/private-equity/", "diligence"],
    ["industries/portfolio-companies/", "portfolio"],
    ["industries/b2b-saas/", "software"],
    ["about/", "about"],
    ["blog/", "blog"],
  ]) {
    test(`${study} has a still and an ordinary heading`, async ({ page }) => {
      await page.goto(preview + route, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const poster = exhibit(page).locator("img");
      await expect(poster).toHaveAttribute(
        "src",
        new RegExp(`current/assets/3d/${study}\\.webp$`),
      );
      await expect
        .poll(() =>
          poster.evaluate((img: HTMLImageElement) => img.naturalWidth),
        )
        .toBe(840);
      await expect(exhibit(page).locator("canvas")).toHaveCount(0);
      await expect(exhibit(page).getByRole("button")).toHaveCount(0);
    });
  }
});

test("opening text, proof and art occupy separate planes at desktop and phone widths", async ({
  page,
}) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const composition = await page.evaluate(() => {
      const copy = document
        .querySelector(".hero-copy")!
        .getBoundingClientRect();
      const art = document
        .querySelector(".exhibit-ground")!
        .getBoundingClientRect();
      const stage = document
        .querySelector(".exhibit-stage")!
        .getBoundingClientRect();
      return {
        disjoint: copy.right <= art.left || copy.bottom <= art.top,
        centered:
          Math.abs((art.top + art.bottom - stage.top - stage.bottom) / 2) < 1,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(composition).toEqual({
      disjoint: true,
      centered: true,
      overflow: false,
    });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".hero-proof")).toContainText("Paul Keely");
  }
});

test("the collection switches by keyboard and fetches no model on selection", async ({
  page,
}) => {
  const modelRequests: string[] = [];
  page.on("request", (request) => {
    if (artPath.test(new URL(request.url()).pathname))
      modelRequests.push(request.url());
  });
  await page.goto("/");
  const jig = exhibit(page).getByRole("button", {
    name: "Show Workflows study",
  });
  await jig.focus();
  await jig.press("Enter");
  await expect(jig).toBeFocused();
  await expect(jig).toHaveAttribute("aria-pressed", "true");
  await expect(
    exhibit(page).getByRole("button", { pressed: true }),
  ).toHaveCount(1);
  await expect(exhibit(page).locator("figcaption")).toContainText(
    "The alignment jig",
  );
  await expect(exhibit(page).locator("img")).toHaveAttribute(
    "src",
    /workflows\.webp$/,
  );
  expect(modelRequests).toEqual([]);
});

test("review mode offers static study choices and retains stills across pages", async ({
  page,
}) => {
  await page.goto("/?review");
  await exhibit(page)
    .getByRole("button", { name: "Show Automations study" })
    .click();
  await expect(exhibit(page)).toHaveAttribute("data-study", "automations");
  await expect(turn(page)).toHaveCount(0);
  await expect(exhibit(page).locator("canvas")).toHaveCount(0);
  expect(
    await exhibit(page)
      .locator("img")
      .evaluate((img) => img.getAnimations().length),
  ).toBe(0);
  await page.goto("/industries/private-equity/");
  await expect(exhibit(page)).toHaveAttribute("data-study", "diligence");
  await expect(turn(page)).toHaveCount(0);
});

test("the red mechanism changes actual rendered pixels, and the model turns", async ({
  page,
}) => {
  await page.goto("/");
  const supported = await hasWebGL(page);
  const station = exhibit(page);
  await station.getByRole("button", { name: "Show Automations study" }).click();
  // Reduced motion applies deliberate input in one frame, making two views
  // comparable without grabbing the intentionally intermediate poses.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const action = station.getByRole("button", { name: "Press to review" });
  await action.click();
  if (!supported) {
    await expect(station.getByRole("status")).toContainText(
      "The still is available.",
    );
    await expect(station.locator("img")).toBeVisible();
    return;
  }
  await expect(station.getByRole("status")).toHaveText(
    "Interactive view ready.",
  );
  const canvas = station.locator("canvas");
  await expect(canvas).toBeVisible();
  const lowered = await canvas.screenshot();
  await action.click();
  await expect(action).toHaveAttribute("aria-pressed", "false");
  expect((await canvas.screenshot()).equals(lowered)).toBe(false);
  const resting = await canvas.screenshot();
  await turn(page).click();
  expect((await canvas.screenshot()).equals(resting)).toBe(false);
  await station.getByRole("button", { name: "Show Workshops study" }).click();
  await expect(canvas).toHaveCount(0);
  await expect(station.locator("img")).toHaveCSS("opacity", "1");
});

test("a failed model preserves the still and leaves the control available for retry", async ({
  page,
}) => {
  await page.route(artPath, (route) => route.abort());
  await page.goto("/blog/");
  await turn(page).click();
  await expect(exhibit(page).getByRole("status")).toContainText(
    "The still is available.",
  );
  await expect(exhibit(page).locator("img")).toHaveCSS("opacity", "1");
  await expect(turn(page)).toBeEnabled();
  await expect(exhibit(page).locator("canvas")).toHaveCount(0);
});

test("a late model cannot replace a study selected during download", async ({
  page,
}) => {
  await page.goto("/");
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/workshops.glb", async (route) => {
    await delayed;
    await route.continue().catch(() => undefined);
  });
  const request = page.waitForRequest("**/workshops.glb");
  await turn(page).click();
  await request;
  await exhibit(page)
    .getByRole("button", { name: "Show Workflows study" })
    .click();
  release();
  await expect(exhibit(page)).toHaveAttribute("data-study", "workflows");
  await expect(exhibit(page).locator("canvas")).toHaveCount(0);
  await expect(exhibit(page).locator(".exhibit-tools")).not.toHaveAttribute(
    "aria-busy",
    "true",
  );
});

test("the folio uses a live model with solid lettering and changes model at the portrait breakpoint", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Live folio" }).click();
  const spread = page.locator("[data-folio]");
  const model = spread.locator(".folio-surface canvas");
  const supported = await hasWebGL(page);
  if (!supported) {
    await expect(model).toHaveCount(0);
    await expect(spread).toHaveCSS("background-image", /folio\.webp/);
    return;
  }
  await expect(spread).toHaveClass(/has-solid-lettering/);
  await expect(model).toHaveCount(1);
  await expect(spread.getByRole("heading", { level: 1 })).toHaveText(
    "Train teams. Build useful skills. Automate the work.",
  );
  const portrait = page.waitForResponse("**/assets/3d/leaf.glb");
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await portrait).ok()).toBe(true);
  await expect(spread).toHaveClass(/has-solid-lettering/);
  await expect(model).toHaveCount(1);
});

test("a failed folio model keeps the photographed leaf and native headline", async ({
  page,
}) => {
  await page.route("**/assets/3d/folio.glb", (route) => route.abort());
  await page.route("**/assets/3d/leaf.glb", (route) => route.abort());
  await page.goto("/resources/");
  await page.getByRole("button", { name: "Live folio" }).click();
  const spread = page.locator("[data-folio]");
  await expect(spread).not.toHaveClass(/has-solid-lettering/);
  await expect(spread.locator("canvas")).toHaveCount(0);
  await expect(spread).toHaveCSS("background-image", /(?:folio|leaf)\.webp/);
  await expect(spread.getByRole("heading", { level: 1 })).toHaveText(
    "Start with the work.",
  );
  await expect(
    spread.getByRole("link", { name: /Take the AI Readiness Scorecard/ }),
  ).toHaveAttribute("href", "#scorecard");
});

test("a chapter cut waits for the decoded study and ignores the stale response", async ({
  page,
}) => {
  await page.goto("/");
  const station = exhibit(page);
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/workflows.webp", async (route) => {
    await delayed;
    await route.continue().catch(() => undefined);
  });
  const held = page.waitForRequest("**/workflows.webp");
  await station.getByRole("button", { name: "Show Workflows study" }).click();
  await held;
  await expect(station.locator("figcaption")).toContainText(
    "The composing square",
  );
  await expect(station.locator("img")).toHaveAttribute(
    "src",
    /workshops\.webp$/,
  );
  await station.getByRole("button", { name: "Show Automations study" }).click();
  await expect(station).toHaveAttribute("data-study", "automations");
  release();
  await expect(station.locator("img")).toHaveAttribute(
    "src",
    /automations\.webp$/,
  );
});

test("bad lettering keeps the native heading and leaves no WebGL in forced colors", async ({
  page,
}) => {
  await page.route("**/space-grotesk-outline.json", (route) =>
    route.fulfill({ json: {} }),
  );
  const outline = page.waitForResponse("**/space-grotesk-outline.json");
  await page.goto("/");
  await page.getByRole("button", { name: "Live folio" }).click();
  await outline;
  const spread = page.locator("[data-folio]");
  if (await hasWebGL(page)) await expect(spread).toHaveClass(/has-folio-world/);
  await expect(spread).not.toHaveClass(/has-solid-lettering/);
  await expect(spread.getByRole("heading", { level: 1 })).toBeVisible();
  await page.emulateMedia({ forcedColors: "active" });
  await expect(spread.locator(".folio-surface canvas")).toHaveCount(0);
});

test("a valid but empty object cannot replace the working still", async ({
  page,
}) => {
  await page.route("**/workshops.glb", (route) =>
    route.fulfill({
      json: { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [] }] },
    }),
  );
  await page.goto("/");
  await turn(page).click();
  const station = exhibit(page);
  await expect(station.getByRole("status")).toContainText(
    "The still is available.",
  );
  await expect(station.locator("canvas")).toHaveCount(0);
  await expect(station.locator("img")).toHaveCSS("opacity", "1");
});

test("a held wide build cannot clear the narrow folio after the breakpoint changes", async ({
  page,
}) => {
  const supported = await hasWebGL(page);
  await page.setViewportSize({ width: 1150, height: 840 });
  await page.addInitScript(() => {
    const getter = Object.getOwnPropertyDescriptor(
      FontFaceSet.prototype,
      "ready",
    )!.get!;
    let held = false;
    const wait = new Promise<void>((resolve) => {
      window.addEventListener("release-test-folio", () => resolve(), {
        once: true,
      });
    });
    Object.defineProperty(document.fonts, "ready", {
      configurable: true,
      get() {
        if (!held && new Error().stack?.includes("folio-world")) {
          held = true;
          document.documentElement.dataset.testWideHeld = "true";
          return wait;
        }
        return getter.call(document.fonts) as Promise<FontFaceSet>;
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Live folio" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-test-wide-held",
    "true",
  );
  const host = page.locator("[data-folio]");
  await expect(host.locator(".folio-surface")).toHaveCount(0);
  await page.setViewportSize({ width: 930, height: 840 });
  if (supported) await expect(host).toHaveClass(/has-solid-lettering/);
  await page.evaluate(async () => {
    dispatchEvent(new Event("release-test-folio"));
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await expect(host.locator(".folio-surface")).toHaveCount(supported ? 1 : 0);
  if (supported) await expect(host).toHaveClass(/has-solid-lettering/);
});
