import { expect, test } from "@playwright/test";
import { currentBuild, currentRoom, waitForRoom } from "./immersive-room";

test.describe.configure({ mode: "parallel" });

for (const width of [1440, 390]) {
  test(`the live opening stays onscreen when the wheel and scroll keys move at ${width}px [production]`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(currentBuild);
    const hero = await waitForRoom(page, "#hero");
    await expect(hero).toHaveAttribute("data-press-room", "strike");
    const initial = await hero.boundingBox();
    await page.mouse.move(width / 2, 460);
    await page.mouse.wheel(60, 60);
    await page.mouse.wheel(0, 2850);
    await page.keyboard.press("PageDown");
    await page.keyboard.press("End");
    await page.mouse.wheel(0, -900);
    await expect(hero).toHaveAttribute("data-press-room", "strike");
    await expect(page.locator("#companies")).toBeHidden();
    await expect(page.locator("#services")).toBeHidden();
    expect(await hero.boundingBox()).toEqual(initial);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(844);
  });
}

test("the Workflows lever changes the live opening canvas and restores it on return [production]", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(currentBuild);
  const hero = await waitForRoom(page, "#hero");
  const canvas = hero.locator("canvas").first();
  const strike = await canvas.screenshot();
  await hero
    .getByRole("link", { name: "Workflows", exact: true })
    .press("Enter");
  await expect(hero).toHaveAttribute("data-press-room", "assembly", {
    timeout: 20_000,
  });
  expect((await canvas.screenshot()).equals(strike)).toBe(false);
  await hero.getByRole("link", { name: "Return to opening" }).press("Enter");
  await expect(hero).toHaveAttribute("data-press-room", "strike", {
    timeout: 20_000,
  });
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("review mode opens the same live scene and never the editorial fallback [production]", async ({
  page,
}) => {
  await page.goto(currentBuild + "?review");
  const hero = await waitForRoom(page, "#hero");
  await expect(page.getByRole("region", { name: "Review mode" })).toBeVisible();
  await expect(hero.locator("[data-exhibit]")).toBeHidden();
  await expect(page.locator("#testimonials")).toBeHidden();
  await expect(
    page.getByRole("combobox", { name: "Choose a room" }),
  ).toBeVisible();
});

for (const room of ["hero", "audiences"]) {
  test(`from ${room}, an unfinished room keeps the recorded scene and yields to a newer selection [production]`, async ({
    page,
  }) => {
    let releaseModel = () => {};
    let sawRequest = false;
    const delayed = new Promise<void>((done) => {
      releaseModel = done;
    });
    await page.route("**/company-register.glb", async (route) => {
      sawRequest = true;
      await delayed;
      await route.continue().catch(() => {});
    });
    try {
      const destination =
        room === "hero" ? currentBuild : currentBuild + "#audiences";
      await page.goto(destination);
      await waitForRoom(page, `#${room}`);
      const chooser = page.getByRole("combobox", { name: "Choose a room" });
      await chooser.selectOption("companies");
      await expect.poll(() => sawRequest).toBe(true);
      await expect(page.locator(".scene-recovery")).toBeHidden();
      const outgoing = page.locator("#current-entry .scene-frozen-frame");
      await expect(outgoing).toBeVisible();
      expect(
        await outgoing.evaluate((element) => {
          const canvas = element as HTMLCanvasElement;
          const context = canvas.getContext("2d")!;
          const colors = context.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
          ).data;
          const sampled = new Set<string>();
          for (let i = 0; i < colors.length; i += 4096)
            sampled.add(colors.slice(i, i + 3).join(","));
          return sampled.size;
        }),
      ).toBeGreaterThan(20);
      await expect(page.locator("#companies")).toHaveAttribute(
        "data-scene-preparing",
        "",
      );
      await expect(page.locator("#companies h2")).toBeHidden();
      await expect(page.locator(`#${room}`)).toBeHidden();
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await chooser.selectOption("testimonials");
      await waitForRoom(page, "#testimonials");
      await expect(outgoing).toHaveCount(0);
      releaseModel();
      await expect(currentRoom(page)).toHaveAttribute("id", "testimonials");
      await expect(page.locator("#companies")).toBeHidden();
    } finally {
      releaseModel();
    }
  });
}
