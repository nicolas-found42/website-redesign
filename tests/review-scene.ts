import { expect, type Locator, type Page } from "@playwright/test";

export const audienceHeading = "#audiences-title";
export const audienceTitle = "Find the work that sounds like yours";
export const audienceContext = `Home › ${audienceTitle}`;

/** Open the actual room before starting the picker, which intercepts scene links. */
export async function showReviewTarget(page: Page, target: Locator) {
  const room = await target.evaluate(
    (element) => element.closest("[data-scene-room]")?.id,
  );
  if (room) {
    const rooms = page.getByRole("combobox", { name: "Choose a room" });
    if ((await rooms.inputValue()) !== room) await rooms.selectOption(room);
    await expect(page.locator(`#${room}`)).toHaveAttribute(
      "data-scene-ready",
      "",
      { timeout: 20_000 },
    );
  }
  await target.scrollIntoViewIfNeeded();
}

export async function sceneServiceLink(page: Page) {
  const rooms = page.getByRole("combobox", { name: "Choose a room" });
  if ((await rooms.inputValue()) !== "hero") await rooms.selectOption("hero");
  const directory = page.locator("#hero [data-world-directory]");
  await directory.getByRole("button", { name: "Site directory" }).click({
    timeout: 20_000,
  });
  const link = directory.getByRole("link", { name: "Services", exact: true });
  await expect(link).toBeVisible();
  return link;
}
