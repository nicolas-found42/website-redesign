import { expect, test } from "@playwright/test";
import { waitForRoom } from "./immersive-room";

test.describe.configure({ mode: "parallel" });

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
    await waitForRoom(page);
    await expect(page.locator(".system-svg")).toHaveCount(0);
  });
}
