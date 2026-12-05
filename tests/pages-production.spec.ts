import { test, expect, type Request } from "@playwright/test";
import { readFileSync } from "node:fs";
import { failOpeningModels } from "./workshop-recovery";
const manifest = JSON.parse(
  readFileSync("artifacts/lovable-migration/2026-09-16/manifest.json", "utf8"),
);
const base = "http://127.0.0.1:4179/website-redesign/current";
const destinations = [
  ...manifest.pages.map((page: { destination: string }) => page.destination),
  "/industries/portfolio-companies/",
];

for (const destination of destinations) {
  test(`static GitHub Pages opens ${destination} directly, reloads and serves its links [production]`, async ({
    browserName,
    page,
    request,
  }) => {
    const failures: string[] = [];
    const interruptedGraphics = new Set<string>();
    const firstDocumentAssets = new Set<string>();
    const assetRoot = new URL(base).host + new URL(base).pathname + "/assets/";
    const pending = new Set<Request>();
    let previousRequests = new Set<Request>();
    let reloading = false;
    let documentLoads = 0;
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) documentLoads++;
    });
    page.on("pageerror", (error) => {
      const cancelledModule = Array.from(previousRequests).find(
        (entry) =>
          entry.url().startsWith(base + "/assets/press-render.worker-") &&
          error.message.endsWith("due to access control checks.") &&
          error.message.includes(
            new URL(entry.url()).host + new URL(entry.url()).pathname,
          ),
      );
      if (cancelledModule) interruptedGraphics.add(cancelledModule.url());
      else if (browserName === "webkit" && reloading) {
        // WebKit can report a discarded document's renderer fetch as an
        // access check during reload. Require the same previously requested
        // asset and check its HTTP status independently below.
        const asset = error.message.match(
          /\/assets\/(3d\/(?:[\w-]+\.glb|space-grotesk-(?:outline|reading)\.json)) due to access control checks\.$/,
        )?.[1];
        const url = base + "/assets/" + asset;
        if (
          asset &&
          error.message.includes(assetRoot + asset) &&
          firstDocumentAssets.has(url)
        )
          interruptedGraphics.add(url);
        else failures.push(error.message);
      } else failures.push(error.message);
    });
    page.on("request", (started) => {
      pending.add(started);
      if (documentLoads < 2) firstDocumentAssets.add(started.url());
    });
    page.on("requestfinished", (finished) => pending.delete(finished));
    page.on("requestfailed", (failed) => {
      pending.delete(failed);
      const url = failed.url();
      const reason = failed.failure()?.errorText ?? "";
      const wasCancelled =
        /^(cancelled|Load request cancelled|net::ERR_ABORTED|NS_BINDING_ABORTED)$/.test(
          reason,
        );
      const servedAsset = url.startsWith(base + "/assets/");
      if (
        (reloading || previousRequests.has(failed)) &&
        wasCancelled &&
        servedAsset
      )
        interruptedGraphics.add(url);
      else failures.push(`${reason} ${url}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 400)
        failures.push(`${response.status()} ${response.url()}`);
    });
    const url = base + destination;
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const title = await page.title();
    expect(title).not.toBe("Page not found | Found42");
    previousRequests = new Set(pending);
    reloading = true;
    try {
      await page.reload();
    } finally {
      reloading = false;
    }
    await expect(page).toHaveTitle(title);
    const html = await (await request.get(url)).text();
    expect(html).toContain('<main id="main">');
    expect(html).toContain("preview-note");
    expect(html).toContain("Design preview");
    expect(html).toContain("noindex");
    const links = await page
      .locator("a")
      .evaluateAll((nodes) => nodes.map((link) => link.href));
    const local = new Set(interruptedGraphics);
    for (const href of links) {
      expect(href).not.toContain("lovable.app");
      if (href.startsWith(base)) local.add(href.split("#")[0]);
    }
    for (const href of local) {
      const response = await request.head(href);
      expect(response.status(), href).toBe(200);
    }
    if (destination !== "/") {
      const response = await request.get(base + destination.slice(0, -1), {
        maxRedirects: 0,
      });
      expect(response.status()).toBe(301);
    }
    expect(failures).toEqual([]);
  });
}

test("static GitHub Pages returns its own missing page, and browser history follows destination links [production]", async ({
  page,
  request,
}) => {
  const missing = await page.goto(base + "/missing-route");
  expect(missing?.status()).toBe(404);
  // GitHub Pages serves only the site-root 404.html, which is the hub's, so a
  // missing path under a version lands on the hub's own not-found page.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found",
  );
  await expect(
    page.getByRole("link", { name: "Back to the hub" }),
  ).toHaveAttribute("href", "/website-redesign/");
  // #148: the notice is scoped to the eight content pages; the 404 opening
  // already carries its own preview line.
  const missingHtml = await (await request.get(base + "/404.html")).text();
  expect(missingHtml).not.toContain("preview-note");
  expect(missingHtml).toContain(
    "This destination is not part of the Found42 preview.",
  );
  await failOpeningModels(page.context());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + "/resources/");
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Services", exact: true })
    .click();
  await expect(page).toHaveURL(base + "/services/");
  await page.goBack();
  await expect(page).toHaveURL(base + "/resources/");
  await page.goForward();
  await expect(page).toHaveURL(base + "/services/");
});

test("prerendered content survives script failure and forms cannot submit accidentally [production]", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(base + "/resources/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Start with the work.",
  );
  // No active local email form remains: the playbook, verified lesson and
  // toolkit each open their published destination, while unavailable items
  // stay honest and the consultation uses the live contact route.
  await expect(
    page.getByRole("link", { name: /Request the published AI Failure Modes/ }),
  ).toHaveAttribute(
    "href",
    "https://www.found42.com/ai-failure-modes-playbook",
  );
  await expect(page.locator("#library form")).toHaveCount(0);
  await page.goto(base + "/");
  await expect(page.locator(".audience-panel")).toHaveCount(3);
  for (const panel of await page.locator(".audience-panel").all()) {
    await expect(panel).toBeVisible();
    await expect(panel.locator('a[href*="/services/#track-"]')).toHaveAttribute(
      "href",
      /services\/#track-/,
    );
  }
  await page.goto(base + "/industries/portfolio-companies/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Useful skills for operating teams.",
  );
  await expect(
    page.getByRole("heading", { name: "Portfolio operations", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Portfolio companies", exact: true }),
  ).toHaveAttribute(
    "href",
    "/website-redesign/current/industries/portfolio-companies/",
  );
  await page.goto(base + "/about/");
  await expect(
    page.getByText(
      "As a board advisor and fractional GTM lead, he has supported lean start-ups in the US, EMEA, and APAC.",
    ),
  ).toBeVisible();
  await context.close();
});

test("a phone without script can reach the complete homepage and catalog [production]", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto(base + "/");
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await expect(navigation).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Talk to us" }),
  ).toHaveAttribute("href", "https://www.found42.com/contact");
  await expect(
    page.locator("#hero").getByRole("link", { name: "Talk to us" }),
  ).toHaveAttribute("href", "https://www.found42.com/contact");
  await expect(page.locator(".testimonial-card")).toHaveCount(5);
  for (const card of await page.locator(".testimonial-card").all())
    await expect(card).toBeVisible();
  await navigation.getByRole("link", { name: "Services", exact: true }).click();
  await expect(page).toHaveURL(base + "/services/");
  await expect(page.locator("#tracks .track")).toHaveCount(5);
  for (const section of [
    "#tracks",
    "#formats",
    "#beyond-training",
    "#start-free",
    ".catalog-start",
  ]) {
    const inquiry = page
      .locator(section)
      .getByRole("link", { name: /Inquire about/ })
      .first();
    await expect(inquiry).toHaveAttribute(
      "href",
      "https://www.found42.com/contact",
    );
  }
  await expect(page.locator("main button[data-dialog]")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await context.close();
});
