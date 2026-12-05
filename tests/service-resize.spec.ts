import { expect, test } from "@playwright/test";

test("the modeled workshop keeps its bay when the viewport changes orientation [production]", async ({
  page,
  browserName,
}) => {
  // Allow four renderer starts while keeping the per-pose timeout below.
  test.setTimeout(90_000);
  // eslint-disable-next-line playwright/no-skipped-test -- This check requires live WebGL output.
  test.skip(
    browserName !== "chromium",
    "The hosted release verifies the live model in Chromium.",
  );
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(
    "http://127.0.0.1:4179/website-redesign/current/services/#service-automation",
  );
  const floor = page.locator(
    "#services[data-floor-live] [data-workshop-floor]",
  );
  await expect(floor).toHaveAttribute("data-floor-room", "1", {
    timeout: 18_000,
  });
  for (const width of [390, 1366, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(floor).toHaveAttribute("data-floor-room", "1", {
      timeout: 18_000,
    });
    await expect(
      floor.getByRole("button", { name: "Workflows" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});
