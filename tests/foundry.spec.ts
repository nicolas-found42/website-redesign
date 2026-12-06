import { expect as assert, test } from "@playwright/test";
import { waitForRoom } from "./immersive-room";

const expect = assert.configure({ timeout: 15_000 });
test.describe.configure({ mode: "parallel", timeout: 60_000 });

const version = "http://127.0.0.1:4179/website-redesign/current/";

test("the ordinary Chromium dev page enters the working 3D press", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- Live WebGL is required by the Chromium release project.
  test.skip(browserName !== "chromium", "This smoke test uses Chromium WebGL.");
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  const scene = page.locator('[data-press-live][data-press-room="strike"]');
  const canvas = scene.locator("[data-press-stage] canvas");
  await expect(canvas).toBeVisible();
  const surface = await canvas.elementHandle();

  await scene.getByRole("link", { name: "Workflows", exact: true }).click();
  const assembly = page.locator(
    '[data-press-live][data-press-room="assembly"]',
  );
  await expect(
    assembly.getByRole("link", { name: "Explore workflows" }),
  ).toBeVisible();
  const nextSurface = await assembly
    .locator("[data-press-stage] canvas")
    .elementHandle();
  expect(
    await surface!.evaluate((element, next) => element === next, nextSurface),
  ).toBe(true);
});

test("a failed model keeps room recovery operable without a flat page [production]", async ({
  page,
}) => {
  const model = /\/foundry-(portrait|landscape)\.glb$/;
  await page.route(model, (route) => route.abort());
  await page.goto(version);
  await expect(page.locator("[data-press-live]")).toHaveCount(0);
  await expect(page.locator("#current-entry picture img")).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: /couldn’t open/ }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload room" })).toBeVisible();
  await expect(
    page.locator(".scene-recovery").getByRole("link", { name: "All versions" }),
  ).toBeVisible();
  await expect(
    page.locator(".site-header, .services-stage, [data-exhibit]"),
  ).toHaveCount(0);
  await expect(page.locator("#hero")).toHaveAttribute("inert", "");
  await page.mouse.wheel(0, 8000);
  expect(
    await page.evaluate(() => [
      scrollY,
      document.scrollingElement!.scrollHeight - innerHeight,
    ]),
  ).toEqual([0, 0]);
});

test("a delayed first model frame still enters the 3D press [production]", async ({
  browserName,
  page,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- The worker WebGL path is required by the Chromium release project.
  test.skip(
    browserName !== "chromium",
    "This test delays a worker WebGL frame.",
  );
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      set onmessage(listener: ((event: MessageEvent) => void) | null) {
        let firstFrame = true;
        super.onmessage = (event) => {
          if (firstFrame && event.data?.type === "frame") {
            firstFrame = false;
            document.documentElement.dataset.delayedPressFrame = "";
            setTimeout(() => listener?.call(this, event), 3200);
          } else listener?.call(this, event);
        };
      }
    };
  });
  await page.goto(version);
  await expect(page.locator("html")).toHaveAttribute(
    "data-delayed-press-frame",
    "",
    { timeout: 35_000 },
  );
  await expect(
    page.locator("[data-press-live] [data-press-stage] canvas"),
  ).toBeVisible({ timeout: 20_000 });
});

test("a scorecard anchor waits inside the selected room during a delayed renderer [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This checks live authored WebGL.
  test.skip(browserName !== "chromium", "Requires the live scorecard hall.");
  const outline = "**/space-grotesk-reading.json";
  let release!: () => void;
  const pending = new Promise<void>((resume) => (release = resume));
  await page.route(outline, async (route) => {
    await pending;
    await route.continue();
  });
  const requested = page.waitForRequest(outline);
  try {
    await page.goto(version + "resources/#scorecard", {
      waitUntil: "domcontentloaded",
    });
    await requested;
    const scorecard = page.locator("#scorecard");
    await expect(scorecard).toHaveAttribute("inert", "");
    await expect(page.locator("#current-entry picture img")).toBeVisible();
    await expect(page.locator(".scene-recovery")).toBeHidden();
    await expect(
      page.getByRole("button", { name: "ChatGPT", exact: true }),
    ).toHaveCount(0);
    await page.mouse.wheel(0, 6000);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    release();
    await waitForRoom(page, "#scorecard");
    await page.getByRole("button", { name: "ChatGPT", exact: true }).click();
    await expect(page.getByText("Question 2 of 18")).toBeVisible();
  } finally {
    release();
  }
});

test("a slow opening cannot replace a later room selection [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This checks selection while a live GLB request is pending.
  test.skip(browserName !== "chromium", "Requires the live consultation room.");
  const asset = /\/foundry-(portrait|landscape)\.glb$/;
  let release!: () => void;
  const loading = new Promise<void>((resume) => (release = resume));
  await page.route(asset, async (route) => {
    await loading;
    await route.continue().catch(() => undefined);
  });
  const requested = page.waitForRequest(asset);
  try {
    await page.goto(version, { waitUntil: "domcontentloaded" });
    await requested;
    await page
      .getByRole("combobox", { name: "Choose a room" })
      .selectOption("contact");
    await waitForRoom(page, "#contact");
    release();
    await expect(page.locator("#hero")).toBeHidden();
    await expect(page.locator("#contact")).toHaveAttribute(
      "data-scene-ready",
      "",
    );
    expect(await page.evaluate(() => scrollY)).toBe(0);
  } finally {
    release();
  }
});

test("the modeled press follows back, restores focus and opens the work [production]", async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(version);
  if (browserName !== "chromium") {
    // This engine may choose the native route when worker WebGL is unavailable.
    await expect(
      page.locator("#hero").getByRole("heading", { level: 1 }),
    ).toBeVisible();
    return;
  }
  const live = page.locator("#hero[data-press-live]");
  await expect(live).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Reading view" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Live folio|Pause motion/ }),
  ).toHaveCount(0);
  const enter = live.getByRole("link", { name: "Workflows", exact: true });
  const next = live.getByRole("link", {
    name: "Explore workflows",
    exact: true,
  });
  await enter.focus();
  await page.keyboard.press("Enter");
  await expect(next).toBeFocused();
  await page.goBack();
  await expect(enter).toBeFocused();

  const landscape = page.waitForResponse("**/foundry-landscape.glb");
  await page.setViewportSize({ width: 900, height: 550 });
  expect((await landscape).ok()).toBe(true);
  await expect(enter).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(version + "services/#service-automation");
  const workflows = page.locator("#services[data-floor-live]");
  await expect(workflows).toBeVisible({ timeout: 18_000 });
  await expect(workflows.locator("[data-workshop-floor]")).toHaveAttribute(
    "data-floor-room",
    "1",
  );
});

test("the modeled dispatch restores focus and reaches the scorecard [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This passage uses the worker-backed opening.
  test.skip(
    browserName !== "chromium",
    "Requires the worker-backed press passage.",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 900, height: 550 });
  await page.goto(version + "#press-workflows");
  const assembly = page.locator("#hero[data-press-live]");
  const dispatch = assembly.getByRole("link", {
    name: "Free resources",
    exact: true,
  });
  await dispatch.click();
  await expect(page).toHaveURL(version + "resources/");
  const scorecard = page
    .locator(".page-opening[data-press-live]")
    .getByRole("link", {
      name: "AI Readiness Scorecard",
      exact: true,
    });
  await expect(scorecard).toBeFocused();
  await page.goBack();
  await expect(dispatch).toBeFocused();
  await dispatch.click();
  await expect(scorecard).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(version + "resources/#scorecard");
  await expect(
    page.getByRole("heading", {
      name: "How ready are you to get real work done with AI?",
    }),
  ).toBeVisible();
});

for (const [width, height] of [
  [320, 568],
  [1366, 900],
]) {
  test(`the camera crosses the modeled passage in both directions at ${width}px [production]`, async ({
    page,
    browserName,
  }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- The exact retained worker is the Chromium release surface.
    test.skip(
      browserName !== "chromium",
      "Requires the worker-backed passage.",
    );
    await page.setViewportSize({ width, height });
    const gate = page.waitForResponse("**/dispatch-threshold.glb");
    await page.goto(version + "#press-workflows");
    const entrance = page.locator(
      "#main > [data-press][data-press-live]:first-of-type",
    );
    const canvas = entrance.locator(":scope > [data-press-stage] > canvas");
    await expect(entrance).toHaveAttribute("data-press-room", "assembly");
    expect((await gate).ok()).toBe(true);
    const original = await canvas.elementHandle();
    if (!original) throw new Error("The press has no live canvas.");

    await entrance
      .getByRole("link", { name: "Free resources", exact: true })
      .click();
    await expect(page).toHaveURL(version + "resources/");
    await expect(entrance).toHaveAttribute("data-press-moving", "");
    await expect(entrance).toHaveAttribute("data-press-room", "dispatch");
    await expect(
      entrance.getByRole("button", { name: "Site directory" }),
    ).toBeInViewport();
    expect(await original.evaluate((surface) => surface.isConnected)).toBe(
      true,
    );
    await entrance
      .getByRole("link", { name: "AI Readiness Scorecard", exact: true })
      .click();
    await expect(page).toHaveURL(version + "resources/#scorecard");
    await page.getByRole("button", { name: "Claude", exact: true }).click();
    await expect(page.getByText("Question 2 of 18")).toBeVisible();
    await page.goBack();
    const resumedDispatch = await canvas.elementHandle();

    await entrance
      .getByRole("link", { name: "Return to assembly", exact: true })
      .click();
    await expect(page).toHaveURL(version + "#press-workflows");
    await expect(entrance).toHaveAttribute("data-press-moving", "");
    await expect(entrance).toHaveAttribute("data-press-room", "assembly");
    expect(
      await resumedDispatch?.evaluate((surface) => surface.isConnected),
    ).toBe(true);
    await page.goBack();
    await expect(entrance).toHaveAttribute("data-press-room", "dispatch");
    await expect(page.getByText("Question 2 of 18")).toBeAttached();
    expect(await original.evaluate((surface) => surface.isConnected)).toBe(
      false,
    );
  });
}

test("a pending gate model does not block the existing assembly [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- Assert the worker has presented the assembly with its companion fetch still pending.
  test.skip(browserName !== "chromium", "Requires the worker-backed assembly.");
  const url = "**/dispatch-threshold.glb";
  let release!: () => void;
  const pending = new Promise<void>((resume) => (release = resume));
  await page.route(url, async (route) => {
    await pending;
    await route.abort();
  });
  const requested = page.waitForRequest(url);
  try {
    await page.goto(version + "#press-workflows");
    await requested;
    const assembly = page.locator(
      '[data-press-live][data-press-room="assembly"]',
    );
    await expect(assembly.locator("[data-press-stage] canvas")).toBeVisible();
    await expect(
      assembly.getByRole("link", { name: "Explore workflows" }),
    ).toBeVisible();
  } finally {
    release();
  }
});

test("Back follows the latest resource anchor across active rooms [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- Requires the live dispatch and reading rooms.
  test.skip(browserName !== "chromium", "Requires the worker-backed passage.");
  await page.goto(version + "resources/");
  const opening = await waitForRoom(page, "#opening");
  await opening
    .getByRole("link", { name: "AI Readiness Scorecard", exact: true })
    .click();
  await waitForRoom(page, "#scorecard");
  await page
    .getByRole("combobox", { name: "Choose a room" })
    .selectOption("opening");
  await waitForRoom(page, "#opening");
  await opening
    .getByRole("link", { name: "C-Level AI Toolkit", exact: true })
    .click();
  await expect(page).toHaveURL(version + "resources/#toolkit");
  await waitForRoom(page, "#resource-rack");
  await expect(page.locator("#toolkit h2")).toBeInViewport();

  await page.goBack();
  await waitForRoom(page, "#opening");
  await page.goBack();
  await expect(page).toHaveURL(version + "resources/#scorecard");
  await waitForRoom(page, "#scorecard");
  await expect(page.locator("#scorecard h2")).toBeInViewport();
});

test("a late landscape model cannot replace the portrait stage [production]", async ({
  page,
  browserName,
}) => {
  if (browserName !== "chromium") {
    await page.goto(version + "#press-workflows");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    return;
  }
  await page.setViewportSize({ width: 1366, height: 860 });
  let release = () => {};
  let finish = () => {};
  const gate = new Promise<void>((done) => (release = done));
  const released = new Promise<void>((done) => (finish = done));
  await page.route("**/foundry-landscape.glb", async (route) => {
    await gate;
    try {
      await route.continue();
    } catch {
      // Switching orientation may cancel the landscape fetch.
    } finally {
      finish();
    }
  });
  const landscape = page.waitForRequest("**/foundry-landscape.glb");
  await page.goto(version);
  try {
    await landscape;
    const portrait = page.waitForResponse("**/foundry-portrait.glb");
    await page.setViewportSize({ width: 390, height: 844 });
    expect((await portrait).ok()).toBe(true);
    const stage = page.locator("[data-press-live] [data-press-stage]");
    const canvas = stage.locator("canvas");
    await expect(canvas).toHaveCount(1);
    const surface = await canvas.elementHandle();
    release();
    await released;
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    expect(await surface?.evaluate((element) => element.isConnected)).toBe(
      true,
    );
    await expect(canvas).toHaveCount(1);
    await expect(
      page
        .locator("[data-press-live]")
        .getByRole("link", { name: "Workflows", exact: true }),
    ).toBeVisible();
  } finally {
    release();
  }
});

test("forced colors keeps the modeled room and its semantic heading [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- Checks a live press with deliberately unavailable supplemental glyphs.
  test.skip(browserName !== "chromium", "Requires the live press.");
  await page.route("**/space-grotesk-outline.json", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(version + "about/");
  await waitForRoom(page, "#opening");
  await expect(
    page.getByRole("heading", { name: "Built for operators." }),
  ).toBeAttached();
  await expect(page.locator(".site-header, [data-exhibit]")).toHaveCount(0);
});

test("the narrow essay press keeps each physical tap on its own plate [production]", async ({
  browser,
  browserName,
}) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: browserName !== "firefox",
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.goto(version + "blog/");
    const live = page.locator("#opening[data-press-live][data-scene-ready]");
    await expect(live.locator("canvas")).toBeVisible();
    const essay = live.locator('[data-press-key="blog-essay-2"]');
    const targets = await live.locator("[data-press-key]").evaluateAll((keys) =>
      keys.map((key) => {
        const box = key.getBoundingClientRect();
        const center = document.elementFromPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        );
        return {
          width: box.width,
          height: box.height,
          onKey: center?.closest("[data-press-key]") === key,
        };
      }),
    );
    expect(targets).toHaveLength(5);
    for (const target of targets) {
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.onKey).toBe(true);
    }
    await essay.tap();
    await expect(page).toHaveURL(version + "blog/#essay-2");
    await expect(
      page.locator("#essays[data-scene-ready] canvas"),
    ).toBeVisible();
    await expect(page.locator("#essay-2 details")).toHaveAttribute("open", "");
    await expect(page.locator("#essay-3 details")).not.toHaveAttribute("open");
  } finally {
    await context.close();
  }
});

test("resizing a live press leaves the document within the viewport [production]", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(version);
  if (browserName === "chromium") {
    await expect(
      page.locator("[data-press-live] canvas").first(),
    ).toBeVisible();
    await page.route("**/foundry-portrait.glb", (route) => route.abort());
  }
  for (const width of [1024, 768, 430, 384, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `page width after resizing to ${width}`,
    ).toBeLessThanOrEqual(width);
  }
  await expect(page.locator(".scene-navigation")).toBeVisible();
  expect(
    await page.evaluate(() => [
      scrollY,
      document.scrollingElement!.scrollHeight - innerHeight,
    ]),
  ).toEqual([0, 0]);
});

test("editorial rooms keep one world during route and history changes [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- Checks actual retained WebGL across camera history.
  test.skip(browserName !== "chromium", "Requires live editorial rooms.");
  test.setTimeout(100_000);
  await page.goto(version + "about/");
  const live = page.locator("[data-press-live]");
  const canvas = live.locator("[data-press-stage] canvas");
  await expect(canvas).toHaveCount(1);
  const surface = await canvas.elementHandle();
  await live.evaluate((room) => {
    const watchMotion = new MutationObserver((changes) => {
      if (
        room.hasAttribute("data-press-moving") ||
        changes.some((change) => change.oldValue !== null)
      ) {
        room.setAttribute("data-seen-editorial-motion", "");
        watchMotion.disconnect();
      }
    });
    watchMotion.observe(room, {
      attributeFilter: ["data-press-moving"],
      attributeOldValue: true,
    });
  });
  await live.getByRole("link", { name: "Operator notes" }).click();
  await expect(page).toHaveURL(version + "blog/");
  await expect(live).toHaveAttribute("data-seen-editorial-motion", "");
  await expect(live).not.toHaveAttribute("data-press-moving", "", {
    timeout: 26_000,
  });
  await page.goBack();
  await expect(page).toHaveURL(version + "about/");
  await expect(live.getByRole("link", { name: "Operator notes" })).toBeVisible({
    timeout: 26_000,
  });
  await page.goForward();
  const essay = live.locator('[data-press-key="blog-essay-2"]');
  await expect(essay).toBeVisible({ timeout: 26_000 });
  expect(await surface?.evaluate((node) => node.isConnected)).toBe(true);
  await essay.click();
  await expect(page).toHaveURL(version + "blog/#essay-2");
  await waitForRoom(page, "#essays");
  await expect(page.locator("#essay-2 details")).toHaveAttribute("open", "");
  await surface?.dispose();
});

test("the real scorecard carries its result into the proof and keeps its actions [production]", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(version + "resources/#scorecard");
  await waitForRoom(page, "#scorecard");
  const host = page.getByRole("group", { name: "AI Readiness Scorecard" });
  for (let step = 1; step <= 18; step++) {
    await expect(host.getByText(`Question ${step} of 18`)).toBeVisible();
    await host.locator("[data-readiness-answer]").first().click();
  }
  const name = host.getByLabel("First name (optional)");
  await name.fill("W".repeat(80));
  await host.getByLabel("Your role (optional)").focus();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320);
  await name.fill("李🙂");
  await host.getByRole("button", { name: "See my report" }).click();
  if (browserName === "chromium") {
    await expect(host.locator("canvas.report-cast")).toBeVisible();
    await expect(host.locator("header[data-report-cast]")).toContainText(
      "李🙂",
    );
  }
  await expect(
    host.getByRole("heading", { name: "李🙂, here's where you stand" }),
  ).toBeVisible();
  const answers = host.getByText("See all your answers", { exact: true });
  await answers.click();
  await expect(host.locator(".readiness-answers")).toHaveAttribute("open", "");
  await answers.click();
  await expect(host.locator(".readiness-answers")).not.toHaveAttribute("open");
  await expect(
    host.locator(".readiness-answers li[data-report-cast]"),
  ).toHaveCount(0);
  const download = page.waitForEvent("download");
  await host.getByRole("button", { name: "Download my PDF report" }).click();
  expect((await download).suggestedFilename()).toBe(
    "Found42-AI-Readiness-Report.pdf",
  );
  await expect(host.getByText("Your PDF is ready to save.")).toBeVisible();
  await host.getByRole("button", { name: "Change my answers" }).click();
  await expect(host.getByText("Question 1 of 18")).toBeVisible();
  await expect(host.locator("canvas.report-cast")).toHaveCount(0);
});

test("a still press opening paints once on a stable frame [production]", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  if (browserName !== "chromium") {
    await page.goto(version);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    return;
  }
  await page.addInitScript(() => {
    const native = Worker.prototype.postMessage;
    const frames: unknown[] = [];
    Worker.prototype.postMessage = function (
      this: Worker,
      message: unknown,
      transfer?: Transferable[] | StructuredSerializeOptions,
    ) {
      if (
        message &&
        typeof message === "object" &&
        "type" in message &&
        message.type === "draw"
      ) {
        frames.push(message);
        document.documentElement.dataset.testPressFrames = String(
          frames.length,
        );
      }
      if (Array.isArray(transfer)) native.call(this, message, { transfer });
      else native.call(this, message, transfer);
    };
  });
  await page.goto(version);
  const live = page.locator("[data-press-live]");
  await expect(live.locator("[data-press-stage] canvas")).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(page.locator("html")).toHaveAttribute(
    "data-test-press-frames",
    "1",
  );
  await live.getByRole("link", { name: "Workflows", exact: true }).click();
  await expect(
    live.getByRole("link", { name: "Explore workflows" }),
  ).toBeVisible();
});
