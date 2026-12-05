import { expect, test } from "@playwright/test";
import { currentBuild, currentRoom, waitForRoom } from "./immersive-room";

test("the room selector follows the approved homepage story", async ({
  page,
}) => {
  await page.goto("/");
  await waitForRoom(page, "#hero");
  const chooser = page.getByRole("combobox", { name: "Choose a room" });
  await expect(
    chooser
      .getByRole("option")
      .evaluateAll((options) =>
        options.map((option) => (option as HTMLOptionElement).value),
      ),
  ).resolves.toEqual([
    "hero",
    "opening-brief",
    "companies",
    "audiences",
    "services",
    "testimonials",
    "founder-resources",
    "contact",
    "departure",
  ]);
  await expect(currentRoom(page)).toHaveAttribute("id", "hero");
  await expect(page.locator(".hero-art")).toHaveCount(0);
});

test("#168: the direct testimonial anchor selects its carrier [production]", async ({
  page,
}) => {
  await page.goto(currentBuild + "#testimonials");
  const room = await waitForRoom(page, "#testimonials");
  await expect(
    room.getByRole("heading", { name: "What founders are saying" }),
  ).toBeVisible();
  await expect(room.locator(".testimonial-card")).toHaveCount(5);
  await expect(page.locator("#resources")).toBeHidden();
  await expect(page.locator("#services")).toBeHidden();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("all five complete testimonials remain reachable with bundled portraits", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/#testimonials");
  await waitForRoom(page, "#testimonials");
  const cards = page.locator(".testimonial-card");
  await expect(cards).toHaveCount(5);
  for (const name of [
    "Robb Henshaw",
    "Paul Keely",
    "Carmen Paredes Ramirez",
    "Andrew Miller",
    "Neville Louison",
  ]) {
    const image = cards.locator(`img[alt="${name}"]`);
    await expect(image).toHaveCount(1);
    await expect(image).toHaveJSProperty("complete", true);
    await expect(image).not.toHaveJSProperty("naturalWidth", 0);
  }
  const next = page.getByRole("button", { name: "Next testimonial" });
  for (let index = 2; index <= 5; index++) {
    await next.click();
    await expect(page.locator("[data-testimonial-count]")).toHaveText(
      `${index} / 5`,
    );
  }
  await page.locator(".testimonial-track").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-testimonial-count]")).toHaveText("1 / 5");
});

test("Services has the complete public catalog and contextual inquiry handoff", async ({
  page,
}) => {
  await page.goto("/services/#tracks");
  await waitForRoom(page);
  await expect(page.locator("#tracks .track")).toHaveCount(5);
  const trackCaptionSizes = await page
    .locator("#tracks :is(.track-term, .track-format)")
    .evaluateAll((elements) =>
      elements.map((element) => parseFloat(getComputedStyle(element).fontSize)),
    );
  expect(trackCaptionSizes.length).toBeGreaterThanOrEqual(5);
  for (const size of trackCaptionSizes) expect(size).toBeGreaterThanOrEqual(16);
  await expect(page.locator("#formats .catalog-option")).toHaveCount(6);
  await expect(page.locator("#beyond-training .catalog-option")).toHaveCount(4);
  await expect(page.locator("#start-free article")).toHaveCount(2);
  await expect(page.locator(".catalog-quotes .quote")).toHaveCount(3);
  await expect(
    page.getByRole("heading", { name: "About Richard Achée" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "A useful place to begin" }),
  ).toBeVisible();
  await expect(page.locator("#tracks .track a[data-dialog]")).toHaveCount(5);
  await expect(
    page.locator("#beyond-training .catalog-option a[data-dialog]"),
  ).toHaveCount(4);
  await page
    .locator("#track-ai-builders")
    .getByRole("link", { name: /Inquire about AI Builders/ })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("AI Builders");
  await expect(dialog).toContainText(
    "Add “the AI Builders track” to your message",
  );
  await expect(
    dialog.getByRole("link", { name: "Open the live inquiry form" }),
  ).toHaveAttribute("href", "https://www.found42.com/contact");
  await expect(page.locator("main")).not.toContainText(
    /\$\d|Price range|Prepared for Seidler|Confidential/,
  );
});
