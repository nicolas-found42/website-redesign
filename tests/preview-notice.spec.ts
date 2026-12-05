import { test, expect } from "@playwright/test";

// The modeled directory carries the preview notice across the eight routes.
const routes = [
  "/",
  "/resources/",
  "/services/",
  "/industries/private-equity/",
  "/industries/portfolio-companies/",
  "/industries/b2b-saas/",
  "/about/",
  "/blog/",
];

/** The copy a visitor reads, as a single sentence. */
const noticeCopy =
  "Design preview: nothing you type here is sent, and requested resources are not delivered yet.";

for (const route of routes) {
  test(`#148: the scene Directory describes preview limits on ${route}`, async ({
    page,
  }) => {
    await page.goto(route);
    const notice = page.locator("main > #preview-note");
    await expect(notice, route).toHaveCount(1);
    await expect(notice, route).toContainText(noticeCopy);
    await expect(
      page.locator("[data-world-directory]").first(),
    ).toHaveAttribute("aria-describedby", "preview-note");
    await expect(notice).toHaveCSS("clip-path", "inset(50%)");
  });
}

test("#148: the notice states the limits only — no contact link inside it", async ({
  page,
}) => {
  await page.goto("/resources/");
  const notice = page.locator("main > #preview-note");
  await expect(notice).toContainText(noticeCopy);
  await expect(notice.getByRole("link")).toHaveCount(0);
});

test("#148: the preview notice leaves noindex in place", async ({ page }) => {
  await page.goto("/resources/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
});
