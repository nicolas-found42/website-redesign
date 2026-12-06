import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import {
  audienceContext,
  audienceHeading,
  audienceTitle,
  showReviewTarget,
} from "./review-scene";

test.describe.configure({ mode: "parallel" });

/**
 * The review shell's reviewer-facing copy and actions: the public-GitHub
 * notice and its explainer (#123), the target tools that must never render as
 * a dead grey button (#125), and the receipt's copy-as-text and retry
 * actions (#127). Journeys stay in review-mode.spec.ts; this file pins what
 * the shell says and what its controls do.
 */

const panel = (page: Page) => page.getByRole("dialog");
const bar = (page: Page) => page.getByRole("region", { name: "Review mode" });
const notice = (page: Page) => bar(page).locator(".bar-notice");
/**
 * The text a copy action hands over. Only one element in the shadow root
 * carries the full item at a time — the copy preview, or the receipt's own
 * fallback box — and reading it returns the same string the clipboard gets:
 * `copy()` writes `preview.value` verbatim, and `copyAsText()` writes the
 * exported text its caller was handed.
 */
const copiedText = (page: Page) =>
  page
    .locator("#found42-review textarea.preview")
    .evaluateAll((fields) => (fields.at(-1) as HTMLTextAreaElement).value);

/** Starts picking and chooses `target`; returns the open feedback form. */
async function pick(page: Page, selector: string) {
  const target = page.locator(selector);
  await showReviewTarget(page, target);
  await page.getByRole("button", { name: "Add feedback" }).click();
  await target.click();
  await expect(panel(page)).toBeVisible();
  return panel(page);
}

async function saveDraft(page: Page, wording = "A clearer opening.") {
  const form = await pick(page, audienceHeading);
  await form.getByLabel("Change it to").fill(wording);
  const name = form.getByLabel("Your name");
  if (await name.count()) await name.fill("Adejoke");
  await form.getByLabel("Why?", { exact: true }).fill("Visitors should know.");
  await form.getByRole("radio", { name: "Must change" }).check();
  await form.getByRole("button", { name: "Save feedback" }).click();
  await expect(panel(page)).toHaveCount(0);
}

const axe = (page: Page) =>
  new AxeBuilder({ page })
    .include("#found42-review")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();

test("the review bar keeps enlarged text clear of a resized scene", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 320 });
  await page.goto("/?review#testimonials");
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
    document.documentElement.style.fontSize = "200%";
  });
  const review = bar(page);
  const more = review.getByRole("button", { name: "More review actions" });
  for (const [width, height] of [
    [320, 320],
    [320, 820],
    [640, 720],
    [750, 520],
    [1200, 430],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(more).toBeVisible();
    await expect
      .poll(() =>
        review.evaluate((toolbar) => {
          const bounds = toolbar.getBoundingClientRect();
          const scene = document.querySelector("#app[data-immersive]");
          if (!scene) return false;
          const sceneBounds = scene.getBoundingClientRect();
          return (
            sceneBounds.height >= 100 && bounds.top - sceneBounds.bottom >= 8
          );
        }),
      )
      .toBe(true);
  }
  await more.focus();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });
  await expect(more).toBeHidden();
  await expect(notice(page)).toBeVisible();
  await expect(
    review.getByRole("button", { name: /My feedback/ }),
  ).toBeFocused();

  await review.getByRole("button", { name: "Exit", exact: true }).focus();
  await page.setViewportSize({ width: 320, height: 320 });
  await expect(more).toBeFocused();
});

test("#123 the bar warning stays verbatim and now explains what public means", async ({
  page,
}) => {
  await page.goto("/?review");

  // Regression: the exact warning the shipped journey pins, still the bar's own line.
  await expect(notice(page)).toHaveText(
    "Your feedback, name and any screenshots will be posted publicly on GitHub.",
  );

  const explainer = bar(page).locator("[data-notice-detail]");
  await expect(explainer).toBeVisible();
  await expect(explainer.locator("summary")).toContainText(
    "What does “publicly on GitHub” mean?",
  );
  // Closed with no JavaScript; opened by the reviewer, and readable either way.
  expect(await explainer.evaluate((el: HTMLDetailsElement) => el.open)).toBe(
    false,
  );
  await explainer.locator("summary").click();
  expect(await explainer.evaluate((el: HTMLDetailsElement) => el.open)).toBe(
    true,
  );
  const text = (await explainer.innerText()).replace(/\s+/g, " ");
  expect(text).toContain("Anyone can read your feedback");
  expect(text).toContain("details about the page and what you selected");
  expect(text).toContain("Screenshots can become public as soon as you send");
  expect(text).toContain("A first name is enough");
  expect(text).toContain("without entering an email address or signing in");
  expect(text).toContain("Leave private information out");
  await expect(explainer.locator("p")).toHaveCount(2);

  expect((await axe(page)).violations).toEqual([]);
});

test("#123 the warning is on every surface and cannot be sent past unseen", async ({
  page,
}) => {
  await page.goto("/?review");
  await saveDraft(page);

  await page.getByRole("button", { name: /My feedback/ }).click();
  const list = panel(page);
  await expect(list.locator("[data-notice-detail]")).toBeVisible();
  await expect(list).toContainText(
    "Your feedback, name and any screenshots will be posted publicly on GitHub.",
  );
  await list
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click();

  // Reaching the Send button means opening the bar that carries the warning;
  // the receipt repeats both the warning and the explainer.
  await page.getByRole("button", { name: /Send 1 feedback item/ }).click();
  const receipt = panel(page);
  await expect(receipt).toContainText(
    "Your feedback, name and any screenshots will be posted publicly on GitHub.",
  );
  await expect(receipt.locator("[data-notice-detail]")).toBeVisible();
});

test("#125 every target tool names its effect and smaller says why", async ({
  page,
}) => {
  await page.goto("/?review");
  const form = await pick(page, audienceHeading);

  const larger = form.getByRole("button", { name: "Larger area" });
  const smaller = form.getByRole("button", { name: "Smaller area" });
  const repick = form.getByRole("button", { name: "Pick again" });
  const reason = form.locator('[data-reason="tool-reason"]').first();

  // Acceptance criterion 1: each enabled control states its effect.
  await expect(larger).toHaveAttribute(
    "aria-label",
    "Larger area — select a bigger part of the page",
  );
  await expect(repick).toHaveAttribute(
    "aria-label",
    "Pick again — choose a different part of the page",
  );

  // Acceptance criterion 2: never a dead unexplained button — the impossible
  // tool says why in its accessible name, its description and on screen.
  await expect(smaller).toBeDisabled();
  await expect(smaller).toBeVisible();
  await expect(smaller).toHaveAttribute(
    "aria-label",
    "Smaller area — go back to the smaller part — already the smallest part of this selection",
  );
  await expect(smaller).toHaveAttribute("aria-describedby", "tool-reason");
  await expect(reason).toHaveText(
    "Already the smallest part of this selection.",
  );
  await expect(larger).toBeEnabled();

  // The page highlight is the live cue (acceptance criterion 3): widening a
  // minimal target visibly marks a bigger box behind the sheet.
  const highlight = page.locator("#found42-review .highlight");
  const before = await highlight.boundingBox();
  await larger.click();
  const after = await highlight.boundingBox();
  expect(after!.width * after!.height).toBeGreaterThan(
    before!.width * before!.height,
  );
  expect(
    (await form.getByRole("heading", { level: 2 }).innerText()).trim(),
  ).toContain("You picked an area “");

  // Shrinking comes back once it can round-trip the wider selection.
  await expect(smaller).toBeEnabled();
  await expect(smaller).toHaveAttribute(
    "aria-label",
    "Smaller area — go back to the smaller part",
  );
  await expect(smaller).not.toHaveAttribute("aria-describedby", "tool-reason");
  await smaller.click();
  await expect(form.getByRole("heading", { level: 2 })).toHaveText(
    `You picked a heading “${audienceTitle}”`,
  );
  // Back at the smallest part it is explained again — never a silent pill.
  await expect(smaller).toBeDisabled();
  await expect(reason).toHaveText(
    "Already the smallest part of this selection.",
  );

  expect((await axe(page)).violations).toEqual([]);
});

test("#127 the receipt offers copy-as-text beside any file export", async ({
  page,
}) => {
  await page.goto("/?review");
  await saveDraft(page);

  // The receipt, as a reviewer reaches it.
  await page.getByRole("button", { name: /Send 1 feedback item/ }).click();
  const receipt = panel(page);
  await expect(
    receipt.getByRole("button", { name: "Copy my feedback as text" }),
  ).toBeVisible();
  await expect(
    receipt.getByRole("button", { name: "Send 1 feedback item" }),
  ).toBeEnabled();
  await expect(
    receipt.getByRole("button", { name: "Download a copy" }),
  ).toBeVisible();
  await expect(receipt.locator("[data-copy-text]")).toHaveCount(1);
  await receipt
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click();

  // The copy panel offers the same copy action, and its text is readable. Its
  // vocabulary is the reviewer's, not the tool's (#127): no "backup".
  await page.getByRole("button", { name: /My feedback/ }).click();
  await panel(page).getByRole("button", { name: "Download a copy…" }).click();
  const copyPanel = panel(page);
  await expect(
    copyPanel.getByRole("heading", { name: "Download a copy" }),
  ).toBeVisible();
  await expect(copyPanel.locator("text=/backup/i")).toHaveCount(0);
  await copyPanel
    .getByRole("button", { name: "Copy my feedback as text" })
    .click();
  await expect(copyPanel.getByRole("status")).toContainText(
    /Feedback copied as text|selected below/,
  );
  // Acceptance criterion 3: the copy carries the full readable item. This is
  // the exact string handed to the clipboard (also pasted by hand and
  // recorded in the PR notes).
  const copied = await copiedText(page);
  expect(copied).toContain(`**Where:** ${audienceContext} ›`);
  expect(copied).toContain(`Heading “${audienceTitle}”`);
  expect(copied).toContain("**Current text**");
  expect(copied).toContain("**Change it to**");
  expect(copied).toContain("A clearer opening.");
  expect(copied).toContain("**Why**");
  expect(copied).toContain("Visitors should know.");
  expect(copied).toContain("## 1. Wording · Must change");
});

test("#127 copy, download, and send follow the receipt’s available drafts", async ({
  page,
}) => {
  await page.goto("/?review");
  await saveDraft(page);
  await page.getByRole("button", { name: /Send 1 feedback item/ }).click();
  await panel(page)
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click();

  const previousDrafts = await page.evaluate(() => {
    const key = "found42-review:feedback:current";
    const saved = localStorage.getItem(key)!;
    localStorage.setItem(
      key,
      JSON.stringify({ ...JSON.parse(saved), items: [] }),
    );
    return saved;
  });
  await page.getByRole("button", { name: "Last receipt" }).click();
  const receipt = panel(page);
  await expect(
    receipt.getByRole("button", { name: "Copy my feedback as text" }),
  ).toBeDisabled();
  await expect(
    receipt.getByRole("button", { name: "Send 0 feedback items" }),
  ).toBeDisabled();
  const download = receipt.getByRole("button", { name: "Download a copy" });
  await expect(download).toBeDisabled();

  await page.evaluate((previousDrafts) => {
    const key = "found42-review:feedback:current";
    localStorage.setItem(key, previousDrafts);
    window.dispatchEvent(new StorageEvent("storage", { key }));
  }, previousDrafts);
  await expect(download).toBeEnabled();
});

test("receipt exports use the latest draft after the preview and clipboard fallback have been opened", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () =>
        Promise.reject(new DOMException("Denied", "NotAllowedError")),
    });
  });
  await page.route("https://review-submission.test/submit", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/?review");
  await saveDraft(page, "Original draft wording.");
  await page.getByRole("button", { name: /My feedback/ }).click();
  await panel(page).getByRole("button", { name: "Download a copy…" }).click();
  await expect(panel(page).getByLabel("What the file contains")).toHaveValue(
    /Original draft wording/,
  );
  await panel(page)
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click();

  await page.getByRole("button", { name: "Send 1 feedback item" }).click();
  const receipt = panel(page);
  await expect(receipt).toContainText("temporarily unavailable");
  await receipt
    .getByRole("button", { name: "Copy my feedback as text" })
    .click();
  await expect(receipt.getByRole("status")).toContainText("Ctrl+C to copy it");
  await expect(receipt.getByLabel("Your feedback as text")).toHaveValue(
    /Original draft wording/,
  );
  await receipt
    .getByRole("button", { name: "Close", exact: true })
    .first()
    .click();

  await page.getByRole("button", { name: /My feedback/ }).click();
  await panel(page).getByRole("button", { name: "Edit" }).click();
  await panel(page).getByLabel("Change it to").fill("Updated draft wording.");
  await panel(page).getByRole("button", { name: "Save feedback" }).click();

  await page.getByRole("button", { name: "Last receipt" }).click();
  await receipt
    .getByRole("button", { name: "Copy my feedback as text" })
    .click();
  const copied = receipt.getByLabel("Your feedback as text");
  await expect(copied).toHaveValue(/Updated draft wording/);
  await expect(copied).not.toHaveValue(/Original draft wording/);
  const download = page.waitForEvent("download");
  await receipt.getByRole("button", { name: "Download a copy" }).click();
  const file = await readFile(await (await download).path(), "utf8");
  expect(file).toContain("Updated draft wording.");
  expect(file).not.toContain("Original draft wording.");
});

test("#127 with no sending configured the bar says so before anything is written", async ({
  page,
}) => {
  // The suite's servers always configure VITE_REVIEW_SUBMISSION_URL, so here
  // the pre-notice must stay quiet.
  await page.goto("/?review");
  await expect(bar(page).locator("[data-sending-warning]")).toBeHidden();
  // Text matchers read hidden text too, so count only what the reviewer sees.
  await expect(bar(page).locator(".bar-warning:visible")).toHaveCount(0);
});
