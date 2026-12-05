import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { waitForRoom } from "./immersive-room";

test("mobile Directory supports keyboard navigation and Escape returns focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const hero = await waitForRoom(page, "#hero");
  const open = hero.getByRole("button", { name: "Site directory" });
  const close = hero.getByRole("button", { name: "Close directory" });
  await open.press("Enter");
  await expect(close).toBeVisible();
  await close.press("Escape");
  await expect(close).toBeHidden();
  await expect(open).toBeFocused();
  await open.press("Enter");
  await expect(close).toBeFocused();
  await hero
    .getByRole("link", { name: "Free resources", exact: true })
    .press("Enter");
  await expect(page).toHaveURL(/\/resources\/$/);
  await waitForRoom(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Start with the work.",
  );
});

test("the testimonial rail is keyboard-operable and keeps every quote in the DOM", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#testimonials");
  await waitForRoom(page, "#testimonials");
  const cards = page.locator(".testimonial-card");
  await expect(cards).toHaveCount(5);
  const names = page.locator(".testimonial-card figcaption strong");
  const readingOrder = [
    "Robb Henshaw",
    "Paul Keely",
    "Carmen Paredes Ramirez",
    "Andrew Miller",
    "Neville Louison",
  ];
  await expect(names).toHaveText(readingOrder);
  const count = page.locator("[data-testimonial-count]");
  await expect(count).toHaveText("1 / 5");
  const track = page.locator(".testimonial-track");
  await track.focus();
  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("2 / 5");
  await page.keyboard.press("ArrowLeft");
  await expect(count).toHaveText("1 / 5");
  // Stepping the rail never removes or reorders a quote: all five stay in the
  // document in their authored reading order.
  await expect(cards).toHaveCount(5);
  await expect(names).toHaveText(readingOrder);
});

for (const width of [390, 768, 1440]) {
  test(`accessible live opening and viewport at ${width}px`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await waitForRoom(page, "#hero");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(audit.violations).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("enlarged text keeps modeled mobile resource controls reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/resources/#scorecard");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await waitForRoom(page);
  const scorecard = page.getByRole("group", { name: "AI Readiness Scorecard" });
  await expect(scorecard).toContainText("Question 1 of 18");
  await scorecard.getByRole("button").first().press("Enter");
  await expect(scorecard).toContainText("Question 2 of 18");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("the active room keeps the document bounded at narrow widths and doubled text", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [320, 390, 700, 960, 1024]) {
    for (const scale of ["100%", "200%"]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, scale);
      await waitForRoom(page, "#hero");
      const documentSize = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      }));
      expect(documentSize.width, `${width}px at ${scale}`).toBeLessThanOrEqual(
        width,
      );
      expect(documentSize.height, `${width}px at ${scale}`).toBeLessThanOrEqual(
        844,
      );
    }
  }
});
