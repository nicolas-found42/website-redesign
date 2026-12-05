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
    "#services[data-scene-ready] [data-workshop-floor]",
  );
  await expect(floor).toHaveAttribute("data-floor-room", "1", {
    timeout: 18_000,
  });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1366, height: 900 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    const orientation = viewport.width <= 700 ? "portrait" : "landscape";
    await expect(floor).toHaveAttribute("data-floor-orientation", orientation, {
      timeout: 18_000,
    });
    await expect(floor).toHaveAttribute("data-floor-room", "1", {
      timeout: 18_000,
    });
    const workflows = floor.getByRole("button", { name: "Workflows" });
    await expect(workflows).toHaveAttribute("aria-pressed", "true");
    await expect(workflows).toBeInViewport({ ratio: 0.95 });
    await expect(
      page.locator("[data-scene-room]:not([hidden])"),
    ).toHaveAttribute("id", "services");
    await expect(page.locator("#services .services-stage")).toBeHidden();
    await expect(page).toHaveURL(/\/services\/#service-automation$/);
    expect(
      await page.evaluate(() => [
        window.scrollY,
        document.documentElement.scrollWidth,
      ]),
    ).toEqual([0, viewport.width]);
  }
});
