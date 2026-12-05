import { expect, test } from "@playwright/test";
import { currentBuild } from "./immersive-room";

test("the inquiry opens on the first cast desk frame [production]", async ({
  browserName,
  page,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This run holds the modeled WebGL desk renderer.
  test.skip(browserName !== "chromium", "The live desk uses WebGL.");
  await page.setViewportSize({ width: 1366, height: 900 });
  const asset = /\/inquiry-desk-[^/]+\.js$/;
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(asset, async (route) => {
    await held;
    await route.continue();
  });
  const requested = page.waitForRequest(asset);

  try {
    await page.goto(currentBuild);
    const opening = page.locator("#hero[data-world-mounted]");
    const room = opening.locator("canvas").first();
    const trigger = opening.getByRole("link", {
      name: "Talk to us",
      exact: true,
    });
    await expect(trigger).toBeVisible({ timeout: 20_000 });
    await page.locator(".site-dialog").evaluate((element) => {
      const observer = new MutationObserver(() => {
        if (!element.hasAttribute("open")) return;
        observer.disconnect();
        const cast =
          element.hasAttribute("data-inquiry-desk") &&
          Boolean(element.querySelector("canvas.inquiry-desk-canvas"));
        element.setAttribute("data-test-first-frame-cast", String(cast));
      });
      observer.observe(element, { attributeFilter: ["open"] });
    });
    await trigger.press("Enter");
    await requested;

    const dialog = page.getByRole("dialog", { name: "Talk to our team" });
    const close = dialog.getByRole("button", { name: "Close dialog" });
    const action = dialog.getByRole("link", {
      name: /Open the live inquiry form/,
    });
    await expect(dialog).toBeHidden();
    await expect(room).toBeVisible();
    await expect(trigger).toBeFocused();

    release();
    await expect(dialog.locator("canvas.inquiry-desk-canvas")).toBeVisible({
      timeout: 15_000,
    });
    await expect(dialog).toHaveAttribute("data-test-first-frame-cast", "true");
    await expect(close).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(action).toBeFocused();
    await expect(action).toHaveAttribute(
      "href",
      "https://www.found42.com/contact",
    );
    await expect(action).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(action).toHaveCSS("transition-property", "none");
    await expect(action).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  } finally {
    release();
  }
});
