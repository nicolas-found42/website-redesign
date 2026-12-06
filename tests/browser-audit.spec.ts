import { test, expect, type Download } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { waitForRoom } from "./immersive-room";

test.describe.configure({ mode: "parallel" });

// These hashes identify the original Drive packages independently validated by
// ZIP extraction. A truncated, corrupt or substituted download cannot match.
const originalPackages: Record<string, { sha256: string; entry: string }> = {
  "exec-comms-reviewer.skill": {
    sha256: "f6a1fe0a8d9e2556bcc7cc04369c4a57490c119f997f9643315973ce48e1bfa6",
    entry: "exec-comms-reviewer/SKILL.md",
  },
  "strategy-teardown.skill": {
    sha256: "c450bd3215c68c8b7507f2d1535f2b6beb80262576c4562618fa11d03c1b8848",
    entry: "strategy-teardown/SKILL.md",
  },
  "strategic-advisor.skill": {
    sha256: "83bbe6bd7fb38ac0bdac07c89f076e0447d44f3c97b93c1209964f31252fd408",
    entry: "executive-strategic-advisor-v2/SKILL.md",
  },
  "context-audit.skill": {
    sha256: "4cc741b031a5954b7aa59e4f00d129f90795349b90fdfdef8c630bf28afd4cf5",
    entry: "context-audit/SKILL.md",
  },
};

async function expectOriginalPackage(download: Download, filename: string) {
  expect(download.suggestedFilename()).toBe(filename);
  expect(await download.failure()).toBeNull();
  const content = await readFile((await download.path())!);
  const original = originalPackages[filename];
  expect(createHash("sha256").update(content).digest("hex")).toBe(
    original.sha256,
  );
  // The verified source ZIPs have no comment: their final 22 bytes are EOCD.
  const end = content.length - 22;
  expect(content.readUInt32LE(end)).toBe(0x06054b50);
  const centralDirectoryOffset = content.readUInt32LE(end + 16);
  const centralDirectorySize = content.readUInt32LE(end + 12);
  expect(centralDirectoryOffset + centralDirectorySize).toBe(end);
  expect(content.readUInt32LE(centralDirectoryOffset)).toBe(0x02014b50);
  expect(
    content
      .subarray(centralDirectoryOffset, end)
      .includes(Buffer.from(original.entry)),
  ).toBe(true);
}

for (const width of [384, 1455]) {
  test(`original skill packages and advisor lesson are available at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 742 });
    await page.goto("/resources/#library");
    const library = page.locator("#library");
    for (const [title, filename] of [
      ["executive communications reviewer", "exec-comms-reviewer.skill"],
      ["strategy teardown", "strategy-teardown.skill"],
      ["strategic advisor", "strategic-advisor.skill"],
      ["context audit", "context-audit.skill"],
    ]) {
      const downloading = page.waitForEvent("download");
      await library
        .getByRole("link", { name: `Download ${title} skill` })
        .click();
      const download = await downloading;
      await expectOriginalPackage(download, filename);
    }
    await page.goto("/resources/#course");
    await waitForRoom(page, "#resource-rack");
    const course = page.locator("#course");
    await expect(
      course.getByRole("link", { name: "Read the verified lesson" }),
    ).toHaveAttribute(
      "href",
      "https://maven.com/p/fc1def/build-a-strategic-advisor-in-claude",
    );
    const downloading = page.waitForEvent("download");
    await course
      .getByRole("link", { name: "Download the strategic advisor skill" })
      .click();
    const download = await downloading;
    await expectOriginalPackage(download, "strategic-advisor.skill");
    await expect(course).toContainText("references/my-context-template.md");
    await expect(course).not.toContainText("five");
  });

  test(`the Foundations report leads to available resource downloads at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 742 });
    await page.goto("/resources/#scorecard");
    await waitForRoom(page, "#scorecard");
    const app = page.getByRole("group", { name: "AI Readiness Scorecard" });
    for (let question = 1; question <= 18; question++) {
      await expect(app.getByText(`Question ${question} of 18`)).toBeVisible();
      await app.locator("[data-readiness-answer]").first().press("Enter");
      await expect(app.locator("h3")).toBeFocused();
    }
    await app.getByRole("button", { name: /See my report/ }).press("Enter");
    await expect(
      app.getByRole("heading", { name: "Stage 1 of 3: Foundations" }),
    ).toBeVisible();
    await app.getByRole("link", { name: "Explore the free resources" }).click();
    await expect(page).toHaveURL(/\/resources\/#library$/);
    await expect(
      page.locator("#library").getByRole("link", {
        name: "Download executive communications reviewer",
      }),
    ).toHaveAttribute("href", "/resources/skills/exec-comms-reviewer.skill");
  });

  test(`testimonial model failure retains the room shell at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 742 });
    await page.route("**/testimonial-carousel.glb", (route) =>
      route.abort("failed"),
    );
    await page.goto("/#testimonials");
    await expect(page.locator("#testimonials")).toHaveAttribute("inert", "");
    await expect(page.locator("#current-entry picture img")).toBeVisible();
    await expect(page.getByRole("button", { name: "Reload room" })).toBeVisible(
      {
        timeout: 12_000,
      },
    );
    await expect(
      page.getByRole("navigation", { name: "Room navigation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "What founders are saying" }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => [
        scrollY,
        document.scrollingElement!.scrollWidth,
        document.scrollingElement!.scrollHeight,
      ]),
    ).toEqual([0, width, 742]);
  });
}
