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
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page);
    await expect(status(page)).toHaveText("Opening press");
    await expect(page.locator("#app canvas, body > canvas")).toHaveCount(1);
    await expect(
      page.locator("#app [data-scene-room][hidden]:visible"),
    ).toHaveCount(0);
    const contact = page.locator('#hero [data-press-key="contact"]');
    await expect(contact).toHaveAttribute("data-key-live", "");
    await expect(contact).toBeInViewport({ ratio: 1 });
    const actions = page.getByRole("button", { name: /scene actions/i });
    const resources = page.locator('#hero [data-press-key="resources"]');
    await resources.click({ trial: true });
    await page.locator("html").evaluate((root) => {
      root.style.fontSize = "200%";
    });
    await actions.press("Enter");
    await expect(actions).toHaveAttribute("aria-expanded", "true");
    await expect(resources).toHaveCSS("font-size", "28px");
    await resources.click({ trial: true });
    await resources.press("Escape");
    await expect(actions).toHaveAttribute("aria-expanded", "false");
    await expect(actions).toBeFocused();
    await resources.click({ trial: true });
    await expect(page.locator("#app select, [data-room-picker]")).toHaveCount(
      0,
    );
  });

  for (const version of ["current", "fair-comet"]) {
    test(`${version} keeps scene action focus across a portrait-to-landscape rebuild`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 700 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(new URL(`../${version}/`, base).href);
      const toggle = page.getByRole("button", { name: "Show scene actions" });
      await toggle.focus({ timeout: 30_000 });
      await expect(toggle).toBeFocused();
      await page.setViewportSize({ width: 1100, height: 800 });
      await expect(toggle).toHaveCount(0);
      await expect(page.locator("#hero [data-press-key]:focus")).toBeVisible({
        timeout: 30_000,
      });
    });
  }

  test("opens a linked room in review mode and keeps room controls reachable on phones", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 568 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "?review#companies");
    await expect(status(page)).toHaveText("Teams we have worked with");

    const review = page.getByRole("region", { name: "Review mode" });
    const more = review.getByRole("button", { name: "More review actions" });
    await more.click();
    const options = review.getByRole("group", { name: "More review actions" });
    await expect(options).toContainText("will be posted publicly on GitHub");
    await options.locator("summary").click();
    await expect(options).toContainText("A first name is enough.");
    await page.keyboard.press("Escape");
    await expect(options).toBeHidden();
    await page.locator(".atlas-steps [data-step='1']").click();
    await expect(status(page)).toHaveText("Audience workbench");
    await page.goBack();
    await expect(status(page)).toHaveText("Teams we have worked with");
    await expect(review).toBeVisible();
  });

  test("retries the destination room after a model fails during travel", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route(/\/editorial(?:-portrait|-landscape)?\.glb$/, (route) =>
      route.abort(),
    );
    await open(page);
    await page
      .locator('[data-world-key="directory-about"]')
      .evaluate((link) => {
        (link as HTMLAnchorElement).click();
      });
    await expect(page).toHaveURL(`${base}about/`);
    const reload = page.getByRole("link", { name: "Reload scene" });
    await expect(reload).toBeVisible();
    await expect(reload).toHaveAttribute("href", `${base}about/`);
  });

  test("keeps failed-scene recovery reachable when review opens after the model fails", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 320 });
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.style.fontSize = "200%";
        document.documentElement.dir = "rtl";
      });
    });
    const recovery = page.locator('[data-current-entry="unavailable"]');
    await page.route("**/*.glb", (route) => route.abort());
    await page.route("**/assets/review-*.js", async (route) => {
      await recovery.waitFor({ state: "attached" });
      await route.continue();
    });
    await page.goto(`${base}?review`, { waitUntil: "domcontentloaded" });
    const review = page.getByRole("region", { name: "Review mode" });
    await expect(
      review.getByRole("button", { name: "More review actions" }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 360 });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    await expect(recovery).toBeVisible();
    await expect(
      page.locator("#app[data-scene-live], body > canvas"),
    ).toHaveCount(0);
    await recovery
      .getByRole("link", { name: "Reload scene" })
      .click({ trial: true });
    await recovery
      .getByRole("link", { name: "Back to the redesign hub" })
      .click({ trial: true });
  });

  test("settles the directory and camera when reduced motion is enabled mid-move", async ({
    page,
  }) => {
    await open(page);
    const atlas = page.locator("#app");
    const directory = page.locator("#app > [data-world-directory]");
    const showDirectory = directory.getByRole("button", {
      name: "Site directory",
    });
    const closeDirectory = directory.getByRole("button", {
      name: "Close directory",
    });

    // Keep the transition in progress even if software rendering is slow.
    await page.evaluate(() => {
      const now = performance.now.bind(performance);
      const raf = requestAnimationFrame.bind(window);
      const origin = now();
      const slow = (time: number) => origin + (time - origin) / 30;
      performance.now = () => slow(now());
      window.requestAnimationFrame = (callback) =>
        raf((time) => callback(slow(time)));
    });

    const unprojectedClose = directory.locator(
      '[data-world-key="directory-close"]',
    );
    await expect(unprojectedClose).toHaveAttribute("inert", "");
    await expect(unprojectedClose).not.toHaveAttribute("data-key-live", "");
    await showDirectory.press("Enter");
    await expect(atlas).toHaveAttribute("data-world-moving", "");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(atlas).toHaveAttribute("data-world-open", "");
    await expect(atlas).not.toHaveAttribute("data-world-moving", "");
    await expect(closeDirectory).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(showDirectory).toBeFocused();

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator('.atlas-steps [data-step="1"]').click();
    await expect(atlas).toHaveAttribute("data-atlas-moving", "");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(atlas).not.toHaveAttribute("data-atlas-moving", "");
    await expect(status(page)).toHaveText("Opening brief");

    // With the shutter settled, a projected link accepts a real pointer click.
    await showDirectory.click();
    await directory.getByRole("link", { name: "About", exact: true }).click();
    await expect(page).toHaveURL(`${base}about/`);
    await expect(status(page)).toHaveText("Who we are");
    expect(await sameDocument(page)).toBe(true);
  });

  test("keeps inquiry swipes and keyboard page scrolling in their active surface", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 640 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await page.locator('#hero [data-press-key="contact"]').click();
    const inquiry = page.getByRole("dialog", { name: "Talk to our team" });
    await expect(inquiry).toBeVisible();
    await inquiry.evaluate((dialog) => {
      const target = dialog.querySelector("p") ?? dialog;
      const start = new Touch({ identifier: 1, target, clientY: 420 });
      const end = new Touch({ identifier: 1, target, clientY: 250 });
      target.dispatchEvent(
        new TouchEvent("touchstart", {
          bubbles: true,
          touches: [start],
          changedTouches: [start],
        }),
      );
      target.dispatchEvent(
        new TouchEvent("touchend", { bubbles: true, changedTouches: [end] }),
      );
    });
    await expect(page).toHaveURL(base);
    await expect(inquiry).toBeVisible();

    await open(page, "about/#about-archive");
    const atlas = page.locator("#app");
    await page.locator('.atlas-steps [data-step="1"]').focus();
    await page.keyboard.press("PageDown");
    await expect
      .poll(() => atlas.evaluate((root) => root.scrollTop))
      .toBeGreaterThan(0);
    await expect(page).toHaveURL(`${base}about/#about-archive`);
    await atlas.evaluate((root) => (root.scrollTop = root.scrollHeight));
    await page.keyboard.press("PageDown");
    await expect(page).toHaveURL(`${base}about/#contact`);
    await expect(atlas).toHaveAttribute("data-atlas-room", "contact");
  });

  test("a review reminder leaves the next room control reachable on a phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 568 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      localStorage.setItem(
        "found42-review:feedback:fair-comet",
        JSON.stringify({ version: 1, items: [{ id: "saved-draft" }] }),
      );
    });
    await open(page);
    await expect(
      page.getByRole("link", { name: "Resume review" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Opening brief" }).click();
    await expect(page).toHaveURL(/#opening-brief$/);
  });

  test("opening another version from the hub starts in visitor mode", async ({
    page,
  }) => {
    const hub = new URL("../", base).href;
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "?review");
    await expect(
      page.getByRole("region", { name: "Review mode" }),
    ).toBeVisible();

    await page
      .getByRole("navigation", { name: "Redesign hub" })
      .getByRole("link", { name: "All versions" })
      .click();
    const current = page.locator('li.card[data-version="current"]');
    const reviewRequests: string[] = [];
    page.on("request", (request) => {
      if (/\/current\/assets\/review-/.test(request.url()))
        reviewRequests.push(request.url());
    });
    await current.getByRole("link", { name: /^Open site/ }).click();
    await expect(page).toHaveURL(`${hub}current/`);
    await expect(page.locator("#hero[data-scene-ready]")).toBeVisible({
      timeout: 30_000,
    });
    expect(reviewRequests).toEqual([]);
    await expect(page.locator("#found42-review")).toHaveCount(0);

    await page
      .getByRole("navigation", { name: "Redesign hub" })
      .getByRole("link", { name: "All versions" })
      .click();
    await page
      .locator('li.card[data-version="fair-comet"]')
      .getByRole("link", { name: /^Open site/ })
      .click();
    await expect(
      page.getByRole("region", { name: "Review mode" }),
    ).toBeVisible();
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
