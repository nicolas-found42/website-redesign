import { failWorkshopModel } from "./workshop-recovery";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { waitForRoom } from "./immersive-room";

test.describe.configure({ mode: "parallel" });

/*
 * The stand-up follow-up: the services sequence on a phone, the homepage's
 * failure-mode figure and the scorecard answered on the page.
 */

const phone = { width: 390, height: 844 };

for (const width of [320, 390]) {
  test(`an unavailable workshop offers recovery and restores the selected offer (${width}px)`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await failWorkshopModel(page.context());
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/#service-product");
    const rooms = page.getByRole("combobox", { name: "Choose a room" });
    await expect(rooms).toHaveValue("services");
    const retry = page.getByRole("button", { name: "Reload room" });
    await expect(retry).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("#services .services-stage")).toBeHidden();

    await page.context().unroute("**/assets/3d/service-floor-*.glb");
    await retry.click();
    const services = page.locator("#services");
    const selected = services.getByRole("button", {
      name: "Automations",
      exact: true,
    });
    await expect(selected).toHaveAttribute("aria-pressed", "true", {
      timeout: 20_000,
    });
    await expect(selected).toBeInViewport();
    await expect(retry).toBeHidden();
    await expect(page).toHaveURL(/#service-product$/);
  });
}

for (const height of [500, 600])
  test(`short-phone workshop choices stay in the scene and restore with Back (${height}px)`, async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext({
      viewport: { width: 320, height },
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#service-training");
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    const services = page.locator("#services[data-scene-ready]");
    const workshops = services.getByRole("button", {
      name: "Workshops",
      exact: true,
    });
    const automations = services.getByRole("button", {
      name: "Automations",
      exact: true,
    });
    await expect(workshops).toHaveAttribute("aria-pressed", "true", {
      timeout: 20_000,
    });
    await automations.tap();
    await expect(automations).toHaveAttribute("aria-pressed", "true");
    await expect(automations).toBeInViewport();
    await expect(page).toHaveURL(/#service-product$/);
    await page.goBack();
    await expect(workshops).toHaveAttribute("aria-pressed", "true");
    await expect(workshops).toBeInViewport();
    await expect(page).toHaveURL(/#service-training$/);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await context.close();
  });

test("the homepage's Dispatch links to the full inventory and the published playbook", async ({
  page,
}) => {
  await page.goto("/#resources");
  await expect(page.locator("#resources h3")).toHaveText([
    "AI Readiness Scorecard",
    "C-Level AI Toolkit",
  ]);
  await page.getByRole("link", { name: "All free resources" }).click();
  await expect(page).toHaveURL(/\/resources\/$/);
  const dispatch = page.locator(".page-opening[data-scene-ready]");
  await dispatch
    .getByRole("link", { name: "AI Failure Modes Playbook" })
    .press("Enter");
  await expect(page).toHaveURL(/\/resources\/#playbook$/);
  const entry = page.locator("#playbook").getByRole("link", {
    name: "Request the published AI Failure Modes Playbook",
  });
  await expect(entry).toHaveAttribute(
    "href",
    "https://www.found42.com/ai-failure-modes-playbook",
  );
  await expect(page.locator("#playbook")).toContainText(
    "Failure Modes Playbook",
  );
});

test("the scorecard keeps answers and optional personalization local", async ({
  baseURL,
  page,
}) => {
  // Leave room for all 18 real answers and the report on shared CI runners.
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const siteOrigin = new URL("/", baseURL).origin;
  const external: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== siteOrigin)
      external.push(request.url());
  });
  await page.goto("/resources/#scorecard");
  await waitForRoom(page, "#scorecard");
  const app = page.getByRole("group", { name: "AI Readiness Scorecard" });
  await app.getByRole("button", { name: "ChatGPT", exact: true }).click();
  await expect(app).toContainText("Question 2 of 18");
  await expect(app.locator("h3")).toBeFocused();
  await app.getByRole("button", { name: "← Back" }).click();
  await expect(
    app.getByRole("button", { name: "ChatGPT", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await app.getByRole("button", { name: "ChatGPT", exact: true }).click();
  for (let question = 2; question <= 18; question++) {
    await expect(app.getByText(`Question ${question} of 18`)).toBeVisible();
    await app.locator('[data-readiness-answer="0"]').press("Enter");
    await expect(app.locator("h3")).toBeFocused();
  }
  const typed = 'Board pack <img src=x onerror="window.injected=true">';
  await app.getByLabel("First name (optional)").fill(typed);
  await app
    .getByLabel("Your role (optional)")
    .selectOption("Founder or executive");
  await app.getByRole("button", { name: "← Back" }).click();
  await app.locator('[data-readiness-answer="0"]').click();
  await expect(app.getByLabel("First name (optional)")).toHaveValue(typed);
  await app.getByRole("button", { name: /See my report/ }).click();
  await expect(app.locator("h3")).toContainText(typed);
  await expect(app.locator("h3")).toBeFocused();
  await expect(app).toContainText("Stage 1 of 3: Foundations");
  await expect(app).toContainText("0 of 51 points");
  await expect(app.locator(".scorecard-areas li")).toHaveCount(5);
  await expect(app.locator(".scorecard-next > li")).toHaveCount(3);
  await expect(app).toContainText("You mostly use ChatGPT");
  await expect(app.locator("img")).toHaveCount(0);
  expect(await page.evaluate(() => "injected" in window)).toBe(false);
  const audit = await new AxeBuilder({ page })
    .include("#scorecard")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  await app.getByRole("button", { name: "Change my answers" }).click();
  await expect(app.locator("h3")).toBeInViewport();
  await expect(
    app.getByRole("button", { name: "ChatGPT", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(external).toEqual([]);
});

test("a pending PDF download keeps the report that was visible before retaking", async ({
  baseURL,
  page,
}) => {
  // Leave room for all 18 real answers and the report on shared CI runners.
  test.setTimeout(90_000);
  const siteOrigin = new URL("/", baseURL).origin;
  const remote: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== siteOrigin)
      remote.push(request.url());
  });
  await page.goto("/resources/#scorecard");
  await waitForRoom(page, "#scorecard");
  const app = page.getByRole("group", { name: "AI Readiness Scorecard" });
  for (let question = 1; question <= 18; question++) {
    await expect(app.getByText(`Question ${question} of 18`)).toBeVisible();
    await app.locator('[data-readiness-answer="0"]').press("Enter");
    await expect(app.locator("h3")).toBeFocused();
  }
  await app.getByRole("button", { name: /See my report/ }).click();
  await expect(app).toContainText("Stage 1 of 3: Foundations");
  // A slow PDF chunk must still export the report that was visible when clicked.
  let releaseChunk!: () => void;
  const chunkHeld = new Promise<void>((resolve) => (releaseChunk = resolve));
  let chunkRequested!: () => void;
  const requested = new Promise<void>((resolve) => (chunkRequested = resolve));
  await page.route(
    /\/(?:src\/readiness-pdf\.ts|assets\/readiness-pdf[^/]*\.js)(?:\?|$)/,
    async (route) => {
      chunkRequested();
      await chunkHeld;
      await route.continue();
    },
  );
  const downloadPromise = page.waitForEvent("download");
  await app.getByRole("button", { name: /Download my PDF report/ }).click();
  await requested;
  await app.getByRole("button", { name: "Start again" }).click();
  const reset = app.getByRole("dialog", {
    name: "Clear your scorecard answers?",
  });
  await reset.getByRole("button", { name: "Cancel" }).click();
  await expect(reset).toBeHidden();
  await expect(app).toContainText("Stage 1 of 3: Foundations");
  await app.getByRole("button", { name: "Start again" }).click();
  await reset
    .getByRole("button", { name: "Clear answers and start again" })
    .click();
  await expect(app).toContainText("Question 1 of 18");
  releaseChunk();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Found42-AI-Readiness-Report.pdf");
  expect(await download.failure()).toBeNull();
  const pdfPath = test.info().outputPath("readiness-report.pdf");
  await download.saveAs(pdfPath);
  expect((await readFile(pdfPath)).subarray(0, 5).toString()).toBe("%PDF-");
  expect(remote).toEqual([]);
});

test("direct room entry and modeled reading keep the document viewport fixed", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: phone });
  const page = await context.newPage();
  await page.goto("/resources/#scorecard");
  const room = page.locator("#scorecard[data-scene-ready]");
  await expect(room).toBeVisible({ timeout: 20_000 });
  const chooser = page.getByRole("combobox", { name: "Choose a room" });
  await expect(chooser).toHaveValue("scorecard");
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 380);
  await expect
    .poll(() => page.locator("#app").evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await expect(chooser).toHaveValue("scorecard");
  await expect(page).toHaveURL(/\/resources\/#scorecard$/);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await context.close();
});

test("every scorecard state reflows at 320px with doubled text, before the fonts arrive", async ({
  page,
}) => {
  test.setTimeout(60_000);
  // Fallback faces are wider than the page's own, so this is the worst case a
  // slow font leaves a visitor in.
  await page.route(/\.woff2(\?|$)/, (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/resources/#scorecard");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await waitForRoom(page, "#scorecard");
  const fits = () =>
    page
      .locator("#app")
      .evaluate((room) => room.scrollWidth <= room.clientWidth);
  const app = page.getByRole("group", { name: "AI Readiness Scorecard" });
  expect(await fits()).toBe(true);
  for (let step = 1; step <= 18; step++) {
    await expect(app.getByText(`Question ${step} of 18`)).toBeVisible();
    await app.locator("[data-readiness-answer]").first().press("Enter");
    await expect(app.locator("h3")).toBeFocused();
    expect(await fits()).toBe(true);
  }
  expect(await fits()).toBe(true);
  await app.getByRole("button", { name: /See my report/ }).click();
  expect(await fits()).toBe(true);
});
