import { test, expect } from "@playwright/test";
import { openDirectory, waitForRoom } from "./immersive-room";

const destinations = [
  ["Private equity", "/industries/private-equity/"],
  ["Portfolio companies", "/industries/portfolio-companies/"],
  ["Software companies", "/industries/b2b-saas/"],
] as const;

for (const [width, textSize] of [
  [1440, "100%"],
  [1024, "100%"],
  [390, "100%"],
  [390, "200%"],
] as const) {
  test(`3D audience navigation stays readable at ${width}px with ${textSize} text`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/industries/portfolio-companies/");
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, textSize);
    const directory = await openDirectory(page);
    for (const [name, href] of destinations) {
      const link = directory.getByRole("link", { name, exact: true });
      await expect(link).toHaveAttribute("href", href);
      await expect(link).toBeInViewport({ ratio: 1 });
    }
    // The perspective projection can give two neighboring cards intersecting
    // bounding boxes. Their faces must still receive their own clicks.
    const blockedCenters = await directory.evaluate((root) =>
      [...root.querySelectorAll("[data-world-visible]")]
        .filter((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          const target = document.elementFromPoint(
            x + width / 2,
            y + height / 2,
          );
          return target?.closest("[data-world-key]") !== element;
        })
        .map((element) => element.getAttribute("data-world-key")),
    );
    expect(blockedCenters).toEqual([]);
    await directory.getByRole("link", { name: "Private equity" }).click();
    await expect(page).toHaveURL(/\/industries\/private-equity\/$/);
    await waitForRoom(page);
  });
}

test("portfolio-company and deal-work arcs retain their separate content and training destinations", async ({
  page,
}) => {
  await page.goto("/industries/portfolio-companies/");
  const opening = await waitForRoom(page);
  await expect(opening.getByRole("heading", { level: 1 })).toHaveText(
    "Useful skills for operating teams.",
  );
  await expect(
    opening.getByRole("link", { name: /Explore training tracks/ }),
  ).toHaveAttribute("href", "/services/#tracks");
  await page.goto("/industries/portfolio-companies/#industry-work");
  await waitForRoom(page);
  const content = page.locator(".industry-grid");
  await expect(content).toContainText("Portfolio operations");
  await expect(content).toContainText("Role-based training");
  await expect(content).not.toContainText("Deal screening");
  await page.goto("/industries/private-equity/#industry-work");
  await waitForRoom(page);
  await expect(content).toContainText("Deal screening");
  await expect(content).not.toContainText("Portfolio operations");
});

test("portfolio-company review selection saves the live route's context", async ({
  page,
}) => {
  await page.goto("/industries/portfolio-companies/?review");
  const opening = await waitForRoom(page);
  await page.getByRole("button", { name: "Add feedback" }).click();
  await opening
    .getByRole("link", { name: /Explore training tracks/ })
    .press("Enter");
  const form = page.getByRole("dialog");
  await form.getByLabel("Your name").fill("Route review test");
  await form
    .getByLabel("Change it to")
    .fill("See training for our operating teams.");
  await form
    .getByLabel("Why?", { exact: true })
    .fill("Check the route feedback context.");
  await form.getByRole("radio", { name: "Must change" }).check();
  await form.getByRole("button", { name: "Save feedback" }).click();
  const target = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("found42-review:feedback:current")!)
        .items[0].target,
  );
  expect(target.page).toBe("/industries/portfolio-companies/");
  expect(target.pageName).toBe("AI for Portfolio Companies");
});
