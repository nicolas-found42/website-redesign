import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "parallel" });

/**
 * The "one scene" version is a single 3D world: every page is a room in it, the
 * site opens on the opening press, and getting from any page to any other is
 * the camera travelling there. These tests run against the built Pages output
 * and assert the properties that make it one scene: no document load between
 * pages, one canvas for the whole site, and an animated journey every time.
 */

const base = "http://127.0.0.1:4179/website-redesign/fair-comet/";
const status = (page: Page) => page.locator(".atlas-status");

async function open(page: Page, path = "") {
  await page.goto(`${base}${path}`);
  await expect(page.locator("#app[data-scene-live]")).toHaveCount(1, {
    timeout: 30_000,
  });
  // Marks this document so a reload anywhere later is detectable.
  await page.evaluate(() => {
    (window as unknown as { __oneDocument: boolean }).__oneDocument = true;
  });
}

const sameDocument = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __oneDocument?: boolean }).__oneDocument === true,
  );

/** Navigates the way a visitor's click does and returns whether it animated. */
async function travel(page: Page, path: string) {
  const watching = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const root = document.querySelector("#app")!;
        const timer = setTimeout(() => resolve(false), 6_000);
        const observer = new MutationObserver(() => {
          if (root.hasAttribute("data-atlas-moving")) {
            clearTimeout(timer);
            observer.disconnect();
            resolve(true);
          }
        });
        observer.observe(root, { attributes: true });
      }),
  );
  await page.evaluate((target) => {
    const link = document.createElement("a");
    link.href = target;
    link.hidden = true;
    document.querySelector("#app")!.append(link);
    link.click();
    link.remove();
  }, `${base}${path}`);
  const animated = await watching;
  await expect(page.locator("#app[data-atlas-moving]")).toHaveCount(0, {
    timeout: 15_000,
  });
  return animated;
}

/** A closed walk over a complete directed graph that uses every edge once. */
function eulerWalk(count: number) {
  const unused = Array.from({ length: count }, (_, from) =>
    Array.from({ length: count }, (_, to) => to).filter((to) => to !== from),
  );
  const stack = [0];
  const walk: number[] = [];
  while (stack.length) {
    const at = stack[stack.length - 1];
    const next = unused[at].pop();
    if (next === undefined) walk.push(stack.pop()!);
    else stack.push(next);
  }
  return walk.reverse();
}

const rooms: Array<[string, string, RegExp]> = [
  ["", "Opening press", /Train teams/],
  ["#companies", "Teams we have worked with", /Teams we have worked with/],
  ["services/#service-automation", "Service floor", /Three ways we help/],
  ["industries/b2b-saas/", "Software companies", /Make expertise repeatable/],
  ["about/", "Who we are", /Built for operators/],
  ["resources/", "Dispatch", /Start with the work/],
];

test.describe("one scene [production]", () => {
  // Every journey is a software-rendered flight, and CI runner load moves a
  // test's duration by 1.6x or more between runs of the same commit, so the
  // 60 s default is too tight for any test that makes more than one flight.
  test.describe.configure({ timeout: 300_000 });

  test("opens on the opening press as the home screen, with no room picker", async ({
    page,
  }) => {
    await open(page);
    await expect(status(page)).toHaveText("Opening press");
    await expect(page.locator("#app canvas, body > canvas")).toHaveCount(1);
    await expect(page.locator("#app select, [data-room-picker]")).toHaveCount(
      0,
    );
  });

  test("every page is a room in the same canvas", async ({ page }) => {
    await open(page);
    for (const [path, label, heading] of rooms) {
      await travel(page, path);
      await expect(status(page), path).toHaveText(label);
      await expect(
        page.locator('#app [data-atlas="docked"]').getByText(heading).first(),
        path,
      ).toBeVisible();
      expect(await sameDocument(page), `${path} reloaded the document`).toBe(
        true,
      );
    }
    await expect(page.locator("canvas")).toHaveCount(1);
  });

  test(
    "going from any page to any other flies there",
    { tag: "@ci-dedicated" },
    async ({ page }) => {
      test.setTimeout(420_000);
      await open(page);
      const stops = ["", "services/", "about/", "resources/"];
      // One closed walk that crosses every ordered pair of distinct stops once.
      const walk = eulerWalk(stops.length);
      await expect(page).toHaveURL(base);
      for (const [from, to] of walk.slice(1).map((n, i) => [walk[i], n])) {
        const animated = await travel(page, stops[to]);
        expect(
          animated,
          `${stops[from] || "home"} → ${stops[to] || "home"} did not animate`,
        ).toBe(true);
      }
      expect(await sameDocument(page)).toBe(true);
    },
  );

  test("the press keys move the camera inside the press", async ({ page }) => {
    await open(page);
    expect(await travel(page, "#press-workflows")).toBe(true);
    await expect(page).toHaveURL(/#press-workflows$/);
    expect(await travel(page, "#press-resources")).toBe(true);
    await expect(page).toHaveURL(/#press-resources$/);
    expect(await travel(page, "#hero")).toBe(true);
    expect(await sameDocument(page)).toBe(true);
  });

  test("browser history travels back the same way", async ({ page }) => {
    await open(page);
    await travel(page, "about/");
    await travel(page, "blog/");
    await page.goBack();
    await expect(status(page)).toHaveText("Who we are", { timeout: 15_000 });
    await page.goForward();
    await expect(status(page)).toHaveText("Operator notes", {
      timeout: 15_000,
    });
    expect(await sameDocument(page)).toBe(true);
  });

  test("direct entry to a page lands in its room and the rest of the world is one step away", async ({
    page,
  }) => {
    await open(page, "industries/private-equity/");
    await expect(status(page)).toHaveText("Private equity");
    await travel(page, "");
    await expect(status(page)).toHaveText("Opening press");
    expect(await sameDocument(page)).toBe(true);
  });
});
