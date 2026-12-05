import { expect, test } from "@playwright/test";
import { failWorkshopModel } from "./workshop-recovery";

for (const timing of [
  "before the jump frame",
  "without a frame wait",
  "after the jump frame",
]) {
  test(`a reduced-motion service jump lands after later layout handlers (${timing})`, async ({
    page,
  }) => {
    await failWorkshopModel(page.context());
    await page.goto("/#services");
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate((holdFrame) => {
      // Hold animation frames until the media event has reached all subscribers,
      // so the before-frame case exercises cancellation of the pending click.
      const raf = requestAnimationFrame;
      const cancel = cancelAnimationFrame;
      const pending = new Map<number, FrameRequestCallback>();
      let nextId = -1;
      if (holdFrame) {
        window.requestAnimationFrame = (callback) => {
          const id = nextId--;
          pending.set(id, callback);
          return id;
        };
        window.cancelAnimationFrame = (id) => {
          if (id < 0) pending.delete(id);
          else cancel(id);
        };
      }
      // Native smooth scrolling can suppress scroll anchoring. Model a later
      // motion subscriber restoring content after the reading handler runs.
      document.documentElement.style.overflowAnchor = "none";
      matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
        "change",
        () => {
          document.querySelector<HTMLElement>("#services")!.style.paddingTop =
            "1200px";
          if (holdFrame) {
            window.requestAnimationFrame = raf;
            window.cancelAnimationFrame = cancel;
            for (const callback of pending.values()) raf(callback);
            pending.clear();
          }
        },
        { once: true },
      );
      document.querySelector<HTMLButtonElement>('[data-service="2"]')!.click();
    }, timing === "before the jump frame");
    if (timing === "after the jump frame") {
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
          ),
      );
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect
      .poll(() =>
        page.locator('[data-service-article="2"]').evaluate((article) => {
          const box = article.getBoundingClientRect();
          return Math.abs(box.top + box.height / 2 - innerHeight / 2);
        }),
      )
      .toBeLessThan(60);
    await expect(
      page.getByRole("button", { name: "Automations", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });
}

for (const route of [
  "/",
  "/services/",
  "/resources/",
  "/about/",
  "/blog/",
  "/industries/private-equity/",
  "/industries/portfolio-companies/",
  "/industries/b2b-saas/",
]) {
  test(`the manual motion toggle is absent on ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(
      page.getByRole("button", {
        name: /Pause motion|Play motion|Resume motion/,
      }),
    ).toHaveCount(0);
  });
}

test("the opening headline stays visible without the old visual field", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("#hero .system-field")).toHaveCount(0);
});

test("a slow font does not hold the opening headline back", async ({
  page,
}) => {
  // The solid lettering waits for measurement. The native title must stay
  // readable while the font request is held.
  let releaseFonts = () => {};
  const fontsHeld = new Promise<void>((resolve) => {
    releaseFonts = resolve;
  });
  await page.route("**/*.woff2", async (route) => {
    await fontsHeld;
    await route.continue();
  });

  try {
    await page.goto("/", { waitUntil: "commit" });

    const headline = page.getByRole("heading", { level: 1 });
    await expect(headline).toBeVisible();
    await expect(headline).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
    await expect(page.locator("[data-press-stage] canvas")).toHaveCount(0);
    await expect(headline).toHaveText(
      "Train teams. Build useful skills. Automate the work.",
    );
  } finally {
    releaseFonts();
  }
});
