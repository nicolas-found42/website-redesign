import { test, expect, type Request } from "@playwright/test";
import { readFileSync } from "node:fs";
import { openDirectory, waitForRoom } from "./immersive-room";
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
    const assetRoot = new URL(base).host + new URL(base).pathname + "/assets/";
    const pending = new Set<Request>();
    let previousRequests = new Set<Request>();
    let reloading = false;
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
        // WebKit can discard a renderer fetch before it reports the request.
        // Bound the exception to same-origin graphics during reload and check
        // the asset's HTTP status independently below.
        const asset = error.message.match(
          /\/assets\/(3d\/(?:[\w-]+\.glb|space-grotesk-(?:outline|reading)\.json)) due to access control checks\.$/,
        )?.[1];
        if (asset && error.message.includes(assetRoot + asset))
          interruptedGraphics.add(base + "/assets/" + asset);
        else failures.push(error.message);
      } else failures.push(error.message);
    });
    page.on("request", (started) => pending.add(started));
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
    await expect(page.locator("#current-entry")).toHaveCount(0);
    await waitForRoom(page);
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
    await waitForRoom(page);
    const html = await (await request.get(url)).text();
    expect(html).toContain('id="current-entry"');
    expect(html).not.toContain('id="main"');
    expect(html).not.toContain("preview-note");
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
  expect(missingHtml).toContain('data-current-entry="missing"');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + "/resources/");
  const directory = await openDirectory(page);
  await directory.getByRole("link", { name: "Services", exact: true }).click();
  await expect(page).toHaveURL(base + "/services/");
  await page.goBack();
  await expect(page).toHaveURL(base + "/resources/");
  await page.goForward();
  await expect(page).toHaveURL(base + "/services/");
});

test("every Current route keeps a bounded entry message and hub link with JavaScript disabled [production]", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  for (const destination of destinations) {
    await page.goto(base + destination);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "The 3D site needs JavaScript",
    );
    await expect(
      page.getByRole("link", { name: "Back to the redesign hub" }),
    ).toHaveAttribute("href", "/website-redesign/");
    await expect(page.locator("#app > :not(#current-entry)")).toHaveCount(0);
    const viewport = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
      maxWidth: innerWidth,
      maxHeight: innerHeight,
    }));
    expect(viewport.width).toBeLessThanOrEqual(viewport.maxWidth);
    expect(viewport.height).toBeLessThanOrEqual(viewport.maxHeight);
  }
  await page.getByRole("link", { name: "Back to the redesign hub" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4179/website-redesign/");
  await context.close();
});

test("Current recovers to its entry message when the module cannot load [production]", async ({
  page,
}) => {
  await page.route(/\/website-redesign\/current\/assets\/[^/]+\.js$/, (route) =>
    route.abort(),
  );
  await page.goto(base + "/resources/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The 3D site could not open",
  );
  await expect(page.locator("#app > :not(#current-entry)")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Back to the redesign hub" }),
  ).toHaveAttribute("href", "/website-redesign/");
});

test("Current restores the entry after a partially mounted scene fails [production]", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const innerHTML = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "innerHTML",
    )!;
    Object.defineProperty(Element.prototype, "innerHTML", {
      ...innerHTML,
      set(this: Element, markup: string) {
        if (this.id !== "app" || !markup.includes('id="main"')) {
          innerHTML.set!.call(this, markup);
          return;
        }
        Object.defineProperty(Element.prototype, "innerHTML", innerHTML);
        innerHTML.set!.call(this, "<p>Interrupted scene mount</p>");
        this.setAttribute("data-immersive", "");
        throw new Error("Test: scene initialization failed");
      },
    });
  });
  await page.goto(base + "/about/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The 3D site could not open",
  );
  await expect(page.locator("#app[data-immersive]")).toHaveCount(0);
  await expect(page.locator("#app > :not(#current-entry)")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Back to the redesign hub" }),
  ).toBeVisible();
});
