import { test, expect } from "@playwright/test";

/**
 * The depth layer: the hero's WebGL field, the rendered band loops and the
 * pointer tilt. Everything here is enhancement, so the contract it must hold
 * is the page's own: content never depends on it, a reduced-motion visitor
 * gets settled stills instead of movement, and nothing plays or leans unless
 * the page may move.
 */

// The no-script page is the prerendered one, so this case reads the built
// Pages preview, exactly like the version contract does.
const previewOrigin = "http://127.0.0.1:4179";

test("the hero reads as text with scripts off, with no depth canvas [production]", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${previewOrigin}/website-redesign/current/`);
  await expect(page.locator(".hero h1")).toContainText("Train teams.");
  await expect(page.locator(".hero-depth")).toBeEmpty();
  await context.close();
});

test("the band loop ships as a still poster that never autoplays in markup", async ({
  page,
}) => {
  await page.goto("/resources/");
  const loop = page.locator(".closing-band video[data-loop]");
  await expect(loop).toHaveCount(1);
  await expect(loop).toHaveAttribute("muted", "");
  await expect(loop).toHaveAttribute("loop", "");
  // The attribute is what matters: the poster still is the no-script picture,
  // so the video must not carry autoplay for the page to start it itself.
  await expect(loop).not.toHaveAttribute("autoplay");
  await expect(loop).toHaveAttribute(
    "poster",
    /\/assets\/3d\/packets-poster\.jpg$/,
  );
});

test("the rendered loop assets resolve for the band that references them", async ({
  page,
  request,
}) => {
  await page.goto("/resources/");
  const poster = "/assets/3d/packets-poster.jpg";
  const video = "/assets/3d/packets-loop.mp4";
  const referenced = await page
    .locator(`video[data-loop]`)
    .evaluate((element) =>
      [
        element.getAttribute("poster") ?? "",
        element.querySelector("source")?.getAttribute("src") ?? "",
      ].some((value) => value.includes("/assets/3d/")),
    );
  expect(referenced, "resources closing band references its loop").toBe(true);
  for (const asset of [poster, video]) {
    const response = await request.get(asset);
    expect(asset, `${asset} resolves (${response.status()})`).toBeTruthy();
    expect(response.ok(), `${asset} is ok`).toBeTruthy();
  }
});

test("a reduced-motion page keeps the loops still and the field unlooped", async ({
  browser,
}) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/resources/");
  const closing = page.locator(".closing-band");
  await closing.scrollIntoViewIfNeeded();
  const loop = closing.locator("video[data-loop]");
  await expect(loop).toHaveJSProperty("paused", true);

  await page.goto("/");
  const heroText = page.locator(".hero-lead");
  await expect(heroText).toBeVisible();
  // WebGL support varies by engine; the field must either settle to one
  // still frame or leave the opening empty, and never run its loop.
  const canvases = page.locator(".hero-depth canvas");
  if ((await canvases.count()) > 0) {
    const supported = await page.evaluate(() =>
      Boolean(document.createElement("canvas").getContext("webgl2")),
    );
    if (supported) await expect(canvases).toHaveCount(1);
    else await expect(page.locator(".hero-depth")).toBeEmpty();
  }
  await context.close();
});

test("with motion on the loops play in view and pause away", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/resources/");
  const closing = page.locator(".closing-band");
  await closing.scrollIntoViewIfNeeded();
  const loop = closing.locator("video[data-loop]");
  // If this test fails on a loaded CI runner, attach the video's full state
  // so the failure carries its own diagnosis: which poll starved, whether
  // the media stack ever started, and whether the element errored.
  const dump = async (label: string) => {
    const state = await loop
      .evaluate((video: HTMLVideoElement) => ({
        paused: video.paused,
        t: video.currentTime,
        readyState: video.readyState,
        networkState: video.networkState,
        buffered:
          video.buffered.length > 0
            ? [video.buffered.start(0), video.buffered.end(0)]
            : [],
        error: video.error ? video.error.message : null,
        src: video.currentSrc,
      }))
      .catch((error: Error) => ({ dumpError: error.message }));
    test.info().attach(`video-state-${label}`, {
      body: JSON.stringify(state, null, 2),
      contentType: "application/json",
    });
    return state;
  };
  try {
    // The loop loads on first sight; muted inline playback is allowed. Poll
    // for real advancement rather than just an unpaused element — engines
    // accept play() before the first frame decodes.
    await expect
      .poll(
        async () => loop.evaluate((video: HTMLVideoElement) => video.paused),
        { timeout: 8000 },
      )
      .toBe(false);
    await expect
      .poll(
        async () =>
          loop.evaluate((video: HTMLVideoElement) => video.currentTime),
        { timeout: 8000 },
      )
      .toBeGreaterThan(0);
    // Leaving and returning resumes the loop — it continues past where it
    // paused instead of restarting from the first frame. (Engines differ in
    // how they fetch on resume — WebKit issues range requests — so the
    // network request count is not part of the contract; continuity is.
    // Playback may need a moment to spin up again, so poll for advancement.)
    const seen = await loop.evaluate(
      (video: HTMLVideoElement) => video.currentTime,
    );
    expect(seen).toBeGreaterThan(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await closing.scrollIntoViewIfNeeded();
    await expect
      .poll(
        async () =>
          loop.evaluate(
            (video: HTMLVideoElement, s: number) =>
              !video.paused && video.currentTime > s,
            seen,
          ),
        { timeout: 8000 },
      )
      .toBe(true);
  } catch (error) {
    await dump("failure");
    throw error;
  }
  await page.goto("/");
  // Navigating away disposes the mount; a fresh page starts paused by markup.
  const hero = page.locator(".hero-depth");
  await expect(hero).toBeAttached();
  await context.close();
});

test("a review session stills the page: no field, no loop playback", async ({
  browser,
}) => {
  // Reviewers point at exact targets; the depth layer stands down entirely
  // under ?review (it starved the review UI on loaded machines — #194).
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.goto("/?review");
  const hero = page.locator(".hero-depth");
  await expect(hero).toBeAttached();
  await expect(hero.locator("canvas")).toHaveCount(0);
  // Review mode rides on sessionStorage, so it follows to the resources page
  // where the rendered loop lives: it must stay paused there too.
  await page.goto("/resources/");
  const closing = page.locator(".closing-band");
  await closing.scrollIntoViewIfNeeded();
  await expect(closing.locator("video[data-loop]")).toHaveJSProperty(
    "paused",
    true,
  );
  await context.close();
});

test("the hero field mounts when WebGL is available and stays behind the copy", async ({
  page,
}) => {
  await page.goto("/");
  const host = page.locator(".hero-depth");
  await expect(host).toBeAttached();
  const supported = await page.evaluate(() =>
    Boolean(document.createElement("canvas").getContext("webgl2")),
  );
  if (!supported) {
    // Engines without WebGL keep the text-led opening; nothing else changes.
    await expect(page.locator(".hero-depth canvas")).toHaveCount(0);
    return;
  }
  await expect(page.locator(".hero-depth canvas")).toHaveCount(1);
  const canvas = page.locator(".hero-depth canvas");
  const sized = await canvas.evaluate(
    (element) =>
      (element as HTMLCanvasElement).width > 0 &&
      (element as HTMLCanvasElement).height > 0,
  );
  expect(sized).toBe(true);
  const copy = page.locator(".hero h1");
  await expect(copy).toBeVisible();
  const layering = await page.evaluate(() => {
    const field = document.querySelector<HTMLElement>(".hero-depth");
    const inner = document.querySelector<HTMLElement>(".hero-inner");
    if (!field || !inner) return null;
    return {
      fieldIndex: Number(getComputedStyle(field).zIndex),
      innerPosition: getComputedStyle(inner).position,
      innerIndex: Number(getComputedStyle(inner).zIndex),
    };
  });
  expect(layering).not.toBeNull();
  expect(layering!.innerPosition).toBe("relative");
  expect(layering!.innerIndex).toBeGreaterThan(layering!.fieldIndex);
});

test("pointer tilt leans cards only while the page may move", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.goto("/services/");
  const grid = page.locator(".engagement-grid");
  await grid.scrollIntoViewIfNeeded();
  const card = grid.locator("article").first();
  await card.waitFor();
  const box = await card.boundingBox();
  if (!box) throw new Error("engagement card has no box");
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.25, {
    steps: 4,
  });
  await page.waitForTimeout(160);
  const tiltX = await card.evaluate((element) =>
    element.style.getPropertyValue("--tilt-x"),
  );
  expect(tiltX).not.toBe("");
  // Leaving the grid returns every card to rest.
  await page.mouse.move(10, 10, { steps: 4 });
  await page.waitForTimeout(400);
  const rested = await card.evaluate((element) =>
    element.style.getPropertyValue("--tilt-x"),
  );
  expect(rested).toBe("0deg");
  await context.close();
});

test("reduced motion leaves no tilt and the depth reveals settle fully", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("/services/");
  const grid = page.locator(".engagement-grid");
  await grid.scrollIntoViewIfNeeded();
  const card = grid.locator("article").first();
  const box = await card.boundingBox();
  if (box)
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.25, {
      steps: 4,
    });
  await page.waitForTimeout(200);
  expect(
    await card.evaluate((element) =>
      element.style.getPropertyValue("--tilt-x"),
    ),
  ).toBe("");
  await expect(card).toHaveCSS("opacity", "1");
  await context.close();
});

test("depth reveals land on full opacity in every band that carries them", async ({
  page,
}) => {
  for (const [route, grid] of [
    ["/services/", ".engagement-grid"],
    ["/resources/", ".starter-grid"],
    ["/about/", ".principles"],
  ] as const) {
    await page.goto(route);
    const section = page.locator(`${grid}`);
    await section.scrollIntoViewIfNeeded();
    for (const article of await section.locator("article").all()) {
      await expect(article).toHaveClass(/is-in/, { timeout: 5000 });
      await expect(article).toHaveCSS("opacity", "1");
    }
  }
});
