import { expect, type Page } from "@playwright/test";

export const currentBuild = "http://127.0.0.1:4179/website-redesign/current/";
export const currentRoom = (page: Page) =>
  page.locator("#app [data-scene-room][data-scene-ready]:not([hidden])");

export async function waitForRoom(page: Page, selector?: string) {
  const room = selector ? page.locator(selector) : currentRoom(page);
  await expect(room).toHaveAttribute("data-scene-ready", "", {
    timeout: 20_000,
  });
  await expect(currentRoom(page)).toHaveCount(1);
  await expect(room.locator("canvas").first()).toBeVisible();
  return room;
}

export async function openDirectory(page: Page) {
  const room = await waitForRoom(page);
  await room.getByRole("button", { name: "Site directory" }).click();
  const directory = room.getByRole("navigation", { name: "Found42 directory" });
  await expect(
    directory.getByRole("button", { name: "Close directory" }),
  ).toBeVisible({ timeout: 12_000 });
  return directory;
}
