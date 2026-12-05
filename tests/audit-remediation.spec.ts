import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Regression checks for the September 22 site audit. Each one reproduces a
 * defect a visitor could hit — see artifacts/site-audit/2026-09-22/report.md
 * for the finding it guards — and asserts what they should experience instead.
 */

const box = async (page: Page, selector: string) => {
  const bounds = await page.locator(selector).first().boundingBox();
  expect(bounds, selector).not.toBeNull();
  return bounds!;
};

const offsets = (page: Page) =>
  page.locator("#app[data-immersive]").evaluate((element) => ({
    document: window.scrollY,
    room: element.scrollTop,
  }));

async function consultation(page: Page) {
  await page.goto("/#contact");
  return page.locator("#contact").getByRole("link", { name: "Talk to us" });
}

test("F01: a wheel over the inquiry dialog scrolls the dialog, not the page behind it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await (await consultation(page)).press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const beforeWheel = await offsets(page);
  // The dialog is taller than the window, which is the case that failed.
  expect(await dialog.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
    true,
  );
  const bounds = await dialog.boundingBox();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + 200);
  await page.mouse.wheel(0, 400);
  await expect
    .poll(() => dialog.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await offsets(page)).toEqual(beforeWheel);
});

test("F01: a wheel over the open Directory leaves the viewport fixed and links reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 568 });
  await page.goto("/");
  const hero = page.locator("#hero");
  await expect(hero).toHaveAttribute("data-scene-ready", "", {
    timeout: 18_000,
  });
  const nav = hero.getByRole("navigation", { name: "Found42 directory" });
  await nav.getByRole("button", { name: "Site directory" }).click();
  const inquiry = nav.getByRole("link", { name: "Talk to us" });
  await expect(inquiry).toBeInViewport();
  const bounds = await inquiry.boundingBox();
  await page.mouse.move(
    bounds!.x + bounds!.width / 2,
    bounds!.y + bounds!.height / 2,
  );
  await page.mouse.wheel(0, 1250);
  await expect(
    nav.getByRole("button", { name: "Close directory" }),
  ).toBeInViewport();
  expect(await offsets(page)).toEqual({ document: 0, room: 0 });
  await expect(inquiry).toBeInViewport();
});

test("F02, F06: the inquiry backdrop and focus dismissal still work", async ({
  page,
}) => {
  const trigger = await consultation(page);
  await trigger.click();
  const dialog = page.getByRole("dialog");
  // A click inside the dialog's own box never dismisses it…
  const bounds = await dialog.boundingBox();
  await page.mouse.click(bounds!.x + 8, bounds!.y + 8);
  await expect(dialog).toBeVisible();
  // …a click on the dimmed backdrop does, and focus returns to the trigger.
  await page.mouse.click(4, 4);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("F03, F17: the live inquiry handoff is accessible and honest", async ({
  page,
}) => {
  await (await consultation(page)).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(
    "consultation inquiry, not reserving a meeting",
  );
  await expect(dialog.locator("form")).toHaveCount(0);
  await expect(
    dialog.getByRole("link", { name: "Open the live inquiry form" }),
  ).toHaveClass(/\baction\b/);
  const result = await new AxeBuilder({ page })
    .include("dialog")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("F05: the 3D Directory provides an explicit close action and handles Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const nav = page
    .locator("#hero")
    .getByRole("navigation", { name: "Found42 directory" });
  const open = nav.getByRole("button", { name: "Site directory" });
  const close = nav.getByRole("button", { name: "Close directory" });
  await open.click();
  await expect(close).toBeVisible();
  await close.press("Escape");
  await expect(close).toBeHidden();
  await expect(open).toBeFocused();
  await open.press("Enter");
  await close.click();
  await expect(open).toBeVisible();
});

test("F07: backwards tabbing in the Services catalog keeps the focused link inside its viewport", async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/services/#formats");
  const catalog = page.locator("#training-catalog");
  await expect(catalog).toHaveAttribute("data-hall-live", "", {
    timeout: 18_000,
  });
  const formatLinks = page
    .locator("#formats")
    .getByRole("link", { name: /^Inquire about/ });
  await formatLinks.nth(3).focus();
  const back =
    browserName === "webkit" && process.platform === "darwin"
      ? "Alt+Shift+Tab"
      : "Shift+Tab";
  for (const previous of [2, 1, 0]) {
    await page.keyboard.press(back);
    await expect(formatLinks.nth(previous)).toBeFocused();
    await expect(formatLinks.nth(previous)).toBeInViewport();
  }
  expect((await offsets(page)).document).toBe(0);
});

test("F10, F12: the resources column is centered, and industry grids draw one rule", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#resources");
  await expect(page.locator(".home-annex")).toHaveAttribute(
    "data-hall-live",
    "",
  );
  const grid = await box(page, ".resource-grid");
  const resources = await box(page, ".resources");
  const leftInset = grid.x - resources.x;
  const rightInset = resources.x + resources.width - (grid.x + grid.width);
  expect(Math.abs(leftInset - rightInset)).toBeLessThanOrEqual(1);

  await page.goto("/industries/private-equity/#industry-work");
  const industryHead = await box(page, ".on-ink .section-head");
  const industryGrid = await box(page, ".industry-grid");
  expect(
    await page
      .locator(".industry-grid")
      .evaluate((el) => getComputedStyle(el).borderTopWidth),
  ).toBe("0px");
  expect(
    industryGrid.y - (industryHead.y + industryHead.height),
  ).toBeLessThanOrEqual(72);
});

test("F15: page openings do not skip a heading level", async ({ page }) => {
  for (const path of [
    "/resources/",
    "/industries/private-equity/",
    "/industries/portfolio-companies/",
    "/industries/b2b-saas/",
    "/blog/",
  ]) {
    await page.goto(path);
    await expect(
      page.locator("[data-scene-room]:not([hidden])"),
    ).toHaveAttribute("data-scene-ready", "", { timeout: 18_000 });
    const result = await new AxeBuilder({ page })
      .withRules(["heading-order"])
      .analyze();
    expect(result.violations, path).toEqual([]);
  }
});
