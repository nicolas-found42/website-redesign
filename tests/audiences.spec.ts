import { expect, test } from "@playwright/test";
import { waitForRoom } from "./immersive-room";

test.describe.configure({ mode: "parallel" });

for (const route of ["/", "/services/"]) {
  test(`each audience has a complete article and a direct jump from ${route}`, async ({
    page,
    browserName,
  }) => {
    // Each of the three projected article links also makes a return trip.
    test.setTimeout(120_000);
    // eslint-disable-next-line playwright/no-skipped-test -- Projected reading controls require live WebGL.
    test.skip(
      browserName !== "chromium",
      "Checks the modeled audience workbench.",
    );
    await page.goto(route + "#audiences", { waitUntil: "domcontentloaded" });
    const section = await waitForRoom(page, "#audiences");
    const directory = section.getByRole("navigation", {
      name: "Choose an audience",
    });
    const links = directory.getByRole("link");
    await expect(links).toHaveCount(3);
    for (const [index, track] of [
      "c-level-ai",
      "role-based",
      "ai-builders",
    ].entries()) {
      const link = links.nth(index);
      const fragment = await link.getAttribute("href");
      const article = section.locator(`article${fragment}`);
      await link.press("Enter");
      await expect(page).toHaveURL(route + fragment);
      await expect(article.locator(".body")).not.toBeEmpty();
      await expect(article.locator(".scope-list li")).toHaveCount(3);
      await expect(
        article.locator('a[href*="/services/#track-"]'),
      ).toHaveAttribute("href", "/services/#track-" + track);
      await article
        .getByRole("link", { name: "Back to directory" })
        .press("Enter");
      await expect(page).toHaveURL(route + "#audiences");
    }
  });
}

test("the playbook page explains the verified request route", async ({
  page,
}) => {
  await page.goto("/resources/#playbook");
  await expect(
    page.locator(
      '#playbook a[href="https://www.found42.com/ai-failure-modes-playbook"]',
    ),
  ).toHaveAttribute(
    "href",
    "https://www.found42.com/ai-failure-modes-playbook",
  );
});

test("public copy no longer says “no fluff” on any route", async ({ page }) => {
  for (const route of [
    "",
    "resources/",
    "services/",
    "industries/private-equity/",
    "industries/b2b-saas/",
    "about/",
    "blog/",
  ]) {
    await page.goto(`/${route}`);
    const text = await page.evaluate(() => document.documentElement.outerHTML);
    expect(text, route).not.toMatch(/no[\s-]*fluff/i);
  }
});

const INTRO =
  "Whether you are an executive, an individual contributor, or an AI builder, we have workshops tailored to your role that will put Claude to work and save you 4-8 hours every week.";

test("the approved audience introduction appears wherever the audiences do", async ({
  page,
}) => {
  for (const route of ["/", "/services/"]) {
    await page.goto(route);
    await expect(page.locator("#audiences .archive-intro .lead")).toHaveText(
      INTRO,
    );
  }
});

test("Services names the people Customized Role-Based Training serves", async ({
  page,
}) => {
  await page.goto("/services/#track-role-based");
  const audience = page.locator("#track-role-based .track-audience");
  await expect(audience.locator(".track-term")).toHaveText("For");
  await expect(audience).toContainText("Individual Contributors and Teams");
  await expect(audience).not.toContainText(/any function|don.t cover/i);
  await expect(page.locator("#track-role-based-title")).toHaveText(
    "Customized Role-Based Training",
  );
});
