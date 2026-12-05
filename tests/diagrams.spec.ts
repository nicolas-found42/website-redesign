import { expect, test } from "@playwright/test";

test("the original diagrams are absent from Current's reader routes", async ({
  page,
}) => {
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
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator(".system-svg")).toHaveCount(0);
  }
});
