import { expect, test } from "@playwright/test";

const version = "http://127.0.0.1:4179/website-redesign/current/";

test("the opening stays operable after the press asset fails [production]", async ({
  page,
}) => {
  const model = page.waitForRequest(/\/foundry-(portrait|landscape)\.glb$/);
  await page.route(/\/foundry-(portrait|landscape)\.glb$/, (route) =>
    route.abort(),
  );
  await page.goto(version);
  await model;
  await expect(page.locator("[data-press-live]")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Train teams. Build useful skills. Automate the work.",
  );
  await page
    .locator("#hero")
    .getByRole("link", { name: "Talk to us", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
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
  const live = page.locator("[data-press-live]");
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
  const workflows = page.locator("#service-automation");
  await expect(
    workflows.getByRole("heading", { name: "Workflows", exact: true }),
  ).toBeVisible();

  await page.goto(version + "#press-workflows");
  const dispatch = live.getByRole("link", {
    name: "Free resources",
    exact: true,
  });
  await dispatch.click();
  const scorecard = live.getByRole("link", {
    name: "AI Readiness Scorecard",
    exact: true,
  });
  await expect(scorecard).toBeFocused();
  await page.goBack();
  await expect(next).toBeFocused();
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
