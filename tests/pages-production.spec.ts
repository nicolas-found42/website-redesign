import { test, expect, type Request } from "@playwright/test";
import { readFileSync } from "node:fs";
import { waitForRoom } from "./immersive-room";

test.describe.configure({ mode: "parallel" });
const manifest = JSON.parse(
  readFileSync("artifacts/lovable-migration/2026-09-16/manifest.json", "utf8"),
);
const base = "http://127.0.0.1:4179/website-redesign/current";
const destinations = [
  ...manifest.pages.map((page: { destination: string }) => page.destination),
  "/industries/portfolio-companies/",
];
const entryScenes: Record<string, string> = {
  "/": "foundry",
  "/resources/": "foundry",
  "/services/": "services-catalog",
  "/industries/private-equity/": "private-equity",
  "/industries/portfolio-companies/": "portfolio-companies",
  "/industries/b2b-saas/": "b2b-saas",
  "/about/": "about",
  "/blog/": "blog",
};

test("the inline 3D frame withstands a failed full-size image [production]", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/services-catalog-portrait.webp", (route) =>
    route.abort(),
  );
  await page.route("**/*.glb", (route) => route.abort());
  await page.goto(base + "/services/");
  const entry = page.locator("#current-entry");
  await expect(entry).toBeVisible();
  await expect(entry).toHaveCSS("background-image", /^url\("data:image\/webp;/);
  await expect(entry.locator("img")).toBeHidden();
  await expect(entry.locator("[data-entry-actions]")).toBeHidden();
});

function entryAsset(
  destination: string,
  orientation: "portrait" | "landscape",
) {
  return `${entryScenes[destination]}-${orientation}${destination === "/resources/" ? "-dispatch" : ""}.webp`;
}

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
    await waitForRoom(page);
    await expect(page.locator("#current-entry")).toBeHidden();
    await expect(page.locator("main")).toHaveCount(1);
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
    expect(html).toContain(entryAsset(destination, "landscape"));
    expect(html).toContain(entryAsset(destination, "portrait"));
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

test("static GitHub Pages returns its own missing page [production]", async ({
  browser,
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

  const noScript = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 640 },
  });
  try {
    const fairComet = "http://127.0.0.1:4179/website-redesign/fair-comet/";
    const fallback = await noScript.newPage();
    for (const route of ["", "services/", "resources/"]) {
      await fallback.goto(fairComet + route);
      expect(
        await fallback.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320);
      await fallback.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });
      // Firefox does not settle the FontFaceSet promise in a script-free
      // context, even when its normal font loading has finished.
      await expect
        .poll(() => fallback.evaluate(() => document.fonts.status))
        .toBe("loaded");
      const clippedHeadings = await fallback
        .locator("main :is(h1, h2, h3)")
        .evaluateAll((headings) => {
          return headings
            .filter((heading) => {
              if (heading.getBoundingClientRect().width <= 1) return false;
              const range = document.createRange();
              range.selectNodeContents(heading);
              return Array.from(range.getClientRects()).some(
                (line) => line.left < -1 || line.right > innerWidth + 1,
              );
            })
            .map((heading) => heading.textContent);
        });
      expect(clippedHeadings).toEqual([]);
      expect(
        await fallback.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(320);
    }
    await fallback.mouse.move(160, 320);
    await fallback.mouse.wheel(0, 800);
    await expect
      .poll(() => fallback.evaluate(() => scrollY))
      .toBeGreaterThan(0);
    await fallback.goto(fairComet + "404.html");
    await expect(
      fallback.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
    await expect(
      fallback.getByRole("link", { name: "Back to the redesign hub" }),
    ).toHaveAttribute("href", "/website-redesign/");
  } finally {
    await noScript.close();
  }
});

test("browser Back and Forward restore the live destination scene [production]", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const assertOpening = async (path: string, heading: RegExp) => {
    await expect(page).toHaveURL(base + path);
    const room = await waitForRoom(page);
    await expect(room.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.locator("#current-entry")).toBeHidden();
    return room;
  };
  const servicesTitle = /Training, skills and automations/;
  const resourcesTitle = /Start with the work/;

  await page.goto(base + "/services/", { waitUntil: "domcontentloaded" });
  const services = await assertOpening("/services/", servicesTitle);
  await services
    .getByRole("link", { name: "Free resources", exact: true })
    .and(services.locator('[data-press-key="dispatch"]'))
    .click();
  await assertOpening("/resources/", resourcesTitle);

  await page.goBack({ waitUntil: "domcontentloaded" });
  await assertOpening("/services/", servicesTitle);
  await page.goForward({ waitUntil: "domcontentloaded" });
  await assertOpening("/resources/", resourcesTitle);
});

test("every Current route keeps its responsive 3D still and a hub link with JavaScript disabled [production]", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  for (const destination of destinations) {
    await page.goto(base + destination, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "The 3D site needs JavaScript",
    );
    await expect(
      page.getByRole("link", { name: "Back to the redesign hub" }),
    ).toHaveAttribute("href", "/website-redesign/");
    const still = page.locator("#current-entry img");
    await expect(still).toBeVisible();
    const poster = entryAsset(destination, "portrait");
    await expect
      .poll(() =>
        still.evaluate(
          (img: HTMLImageElement, expected) =>
            img.currentSrc.endsWith(expected) && img.naturalWidth > 0,
          poster,
        ),
      )
      .toBe(true);
    await expect(page.locator("#app")).toBeEmpty();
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

for (const [width, pose, destination, asset] of [
  [390, "portrait opening", "/services/", entryAsset("/services/", "portrait")],
  [
    1440,
    "landscape opening",
    "/services/",
    entryAsset("/services/", "landscape"),
  ],
  [
    390,
    "direct assembly",
    "/#press-workflows",
    "foundry-portrait-workflows.webp",
  ],
  [
    1440,
    "direct dispatch",
    "/#press-resources",
    "foundry-landscape-dispatch.webp",
  ],
] as const) {
  test(`the ${pose} scene paints before module startup without overlay text [production]`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      /\/website-redesign\/current\/assets\/index-[^/]+\.js$/,
      async (route) => {
        await held;
        await route.abort();
      },
    );
    try {
      await page.goto(base + destination, { waitUntil: "commit" });
      const still = page.locator("#current-entry img");
      await expect(still).toBeVisible();
      await expect
        .poll(() => still.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      expect(
        await still.evaluate((img: HTMLImageElement) => img.currentSrc),
      ).toContain(asset);
      const strip = page.getByRole("navigation", { name: "Redesign hub" });
      await expect(strip).toBeVisible();
      await expect(
        strip.getByRole("link", { name: "All versions" }),
      ).toHaveAttribute("href", "/website-redesign/");
      // The early still fills the scene viewport below the hub strip. The
      // module adds the room chooser later, once it owns the scene.
      await expect
        .poll(() =>
          still.evaluate((img) => {
            const frame = img.getBoundingClientRect();
            const hub = document
              .getElementById("found42-hub-strip")!
              .getBoundingClientRect();
            return {
              strip: [hub.left, hub.top, hub.right],
              frame: [
                frame.left,
                frame.top - Math.ceil(hub.bottom),
                frame.right,
                frame.bottom,
              ],
            };
          }),
        )
        .toEqual({ strip: [0, 0, width], frame: [0, 0, width, 800] });
      await expect(
        page.locator("#current-entry [data-entry-actions]"),
      ).toBeHidden();
      await expect(
        page.getByRole("navigation", { name: "Room navigation" }),
      ).toHaveCount(0);
      await expect(page.locator("#app")).toBeEmpty();
    } finally {
      release();
    }
  });
}

test("Current retains the same 3D still and shows recovery actions when its module cannot load [production]", async ({
  page,
}) => {
  await page.route(/\/website-redesign\/current\/assets\/[^/]+\.js$/, (route) =>
    route.abort(),
  );
  await page.goto(base + "/resources/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The 3D scene could not open",
  );
  await expect(page.locator("#current-entry img")).toBeVisible();
  await expect(page.locator("#app")).toBeEmpty();
  await expect(page.getByRole("link", { name: "Reload scene" })).toBeVisible();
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
    "The 3D scene could not open",
  );
  await expect(page.locator("#app[data-immersive]")).toHaveCount(0);
  await expect(page.locator("#app")).toBeEmpty();
  await expect(page.locator("#current-entry img")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Back to the redesign hub" }),
  ).toBeVisible();
});
