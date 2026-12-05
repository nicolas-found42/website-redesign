import { failWorkshopModel } from "./workshop-recovery";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

/*
 * The stand-up follow-up: the services sequence on a phone, the homepage's
 * failure-mode figure and the scorecard answered on the page.
 */

const phone = { width: 390, height: 844 };

for (const width of [320, 390]) {
  test(`the service links still jump to offers if the model is unavailable (${width}px)`, async ({
    page,
  }) => {
    await failWorkshopModel(page.context());
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/#services");
    const services = page.locator("#services");
    const select = services.getByRole("button", {
      name: "Automations",
      exact: true,
    });
    await select.press("Enter");
    await expect(select).toHaveAttribute("aria-pressed", "true");
    const automation = services.getByRole("heading", {
      name: "Automations",
      exact: true,
    });
    await expect(automation).toBeInViewport();
  });
}

for (const height of [500, 600])
  test(`a short-phone choice survives scroll settlement and yields to reading (${height}px)`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 320, height },
      hasTouch: true,
    });
    await failWorkshopModel(context);
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#services");
    await expect(page.locator("[data-service-article]")).toHaveCount(3);
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
      document
        .querySelector("#services")!
        .scrollIntoView({ behavior: "instant" });
    });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const section = document.querySelector<HTMLElement>("#services")!;
          const rail = section.querySelector<HTMLElement>(".services-aside")!;
          const measured = Number.parseFloat(
            section.style.getPropertyValue("--services-rail"),
          );
          return Math.abs(measured - rail.offsetHeight);
        }),
      )
      .toBeLessThan(1);
    const automations = page.getByRole("button", {
      name: "Automations",
      exact: true,
    });
    await automations.tap();
    await expect(automations).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const box = document
            .querySelector('[data-service-article="2"]')!
            .getBoundingClientRect();
          return box.top < innerHeight - 20 && box.bottom > 20;
        }),
      )
      .toBe(true);
    // A short viewport can still show the previous article at its midpoint.
    // A completed rail jump remains the reader's explicit choice at rest.
    await expect(page.locator('[data-service-article="2"]')).toHaveClass(
      /is-current/,
    );
    await page.evaluate(() => window.dispatchEvent(new Event("scrollend")));
    await expect(automations).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => window.dispatchEvent(new Event("wheel")));
    await page.evaluate(() =>
      document
        .querySelector('[data-service-article="1"]')!
        .scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await expect(
      page.getByRole("button", { name: "Workflows", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await context.close();
  });

test("the homepage's published playbook is one click from its full inventory", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#resources h3")).toHaveText([
    "AI Readiness Scorecard",
    "C-Level AI Toolkit",
  ]);
  await page.getByRole("link", { name: "All free resources" }).click();
  const entry = page.getByRole("link", {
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
  const siteOrigin = new URL("/", baseURL).origin;
  const external: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== siteOrigin)
      external.push(request.url());
  });
  await page.goto("/resources/#scorecard");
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
  const app = page.getByRole("group", { name: "AI Readiness Scorecard" });
  for (let question = 1; question <= 18; question++) {
    await expect(app.getByText(`Question ${question} of 18`)).toBeVisible();
    await app.locator('[data-readiness-answer="0"]').press("Enter");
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

test("the header is lifted however the page got past the opening", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: phone });
  const page = await context.newPage();
  const header = page.locator(".site-header");
  // Opened at an anchor, and jumped far down before the first frame: in both
  // the opening goes from below the viewport to above it without crossing it.
  await page.goto("/#services");
  await expect(header).toHaveClass(/is-lifted/);
  await page.goto("/");
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  );
  await expect(header).toHaveClass(/is-lifted/);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(header).not.toHaveClass(/is-lifted/);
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
  await page.goto("/resources/");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const fits = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const app = page.getByRole("group", { name: "AI Readiness Scorecard" });
  expect(await fits()).toBe(true);
  for (let step = 1; step <= 18; step++) {
    await expect(app.getByText(`Question ${step} of 18`)).toBeVisible();
    await app.locator("[data-readiness-answer]").first().press("Enter");
    expect(await fits()).toBe(true);
  }
  expect(await fits()).toBe(true);
  await app.getByRole("button", { name: /See my report/ }).click();
  expect(await fits()).toBe(true);
});
