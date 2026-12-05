import { expect, test } from "@playwright/test";
import { waitForRoom } from "./immersive-room";

test("a motion preference change settles the selected service in the active room", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This checks interruption of a rendered service-bay transition.
  test.skip(browserName !== "chromium", "Requires the modeled service floor.");
  await page.goto("/#services");
  const room = await waitForRoom(page, "#services");
  const automations = room.getByRole("button", {
    name: "Automations",
    exact: true,
  });
  await automations.press("Enter");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(automations).toHaveAttribute("aria-pressed", "true");
  await expect(room.locator("[data-workshop-floor]")).toHaveAttribute(
    "data-floor-room",
    "2",
  );
  await expect(room.locator("[data-workshop-floor]")).not.toHaveAttribute(
    "data-floor-moving",
    "",
  );
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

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

test("slow fonts do not reintroduce a native page", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- Requires the live press to verify its recovery after font load.
  test.skip(browserName !== "chromium", "Checks the live opening press.");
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
    await expect(
      page.getByRole("navigation", { name: "Room navigation" }),
    ).toBeVisible();
    await expect(
      page.locator(".site-header, .system-field, .services-stage"),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => [
        scrollY,
        document.scrollingElement!.scrollHeight - innerHeight,
      ]),
    ).toEqual([0, 0]);
    releaseFonts();
    await waitForRoom(page, "#hero");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Train teams. Build useful skills. Automate the work.",
    );
  } finally {
    releaseFonts();
  }
});
