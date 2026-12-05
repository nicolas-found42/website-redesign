import { expect, test } from "@playwright/test";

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
  test(`the original diagrams are absent from Current ${route}`, async ({
    page,
  }) => {
    const response = await page.goto(route);
    expect(response?.ok()).toBe(true);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator(".system-svg")).toHaveCount(0);
  });
}
