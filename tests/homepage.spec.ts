import { test, expect } from "@playwright/test";
import { currentBuild, waitForRoom } from "./immersive-room";

const companyNames = [
  "Google",
  "Edgescale AI",
  "Millsapps, Ballinger & Associates (MB&A)",
  "Seidler Equity Partners (SEP)",
  "PeakSpan Capital",
  "Palladium Security",
  "Marajá",
  "Ruruka",
  "Crown Point Advisory Group",
  "IDC",
  "ParaVet.live",
  "mobile.club",
  "MINDSi Sports Performance",
  "Mindsight",
  "Prelude Solutions",
];

test("the opening offers the real Resources and inquiry destinations, with attributed proof", async ({
  page,
}) => {
  await page.goto("/");
  const hero = await waitForRoom(page, "#hero");
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText(
    "Train teams. Build useful skills. Automate the work.",
  );
  await expect(
    hero.getByRole("link", { name: /Explore free resources/ }),
  ).toHaveAttribute("href", "/resources/");
  await expect(hero).toContainText(
    "Paul Keely · Co-founder and Managing Director, Palladium Security LLC",
  );
  await expect(hero).toContainText("Claude is Anthropic’s AI assistant.");
  await expect(hero).not.toContainText("Fig. 01");
  await expect(page.locator("main")).not.toContainText(
    /Found42 in numbers|\b20\+|\b500\+|\b50\+|workshops delivered/,
  );
  const contact = hero.getByRole("link", { name: "Talk to us", exact: true });
  await contact.click();
  const inquiry = page.getByRole("dialog");
  await expect(inquiry).toContainText("You’re sending a consultation inquiry");
  await expect(inquiry).not.toContainText("booked");
  await expect(inquiry.locator("form")).toHaveCount(0);
  await expect(
    inquiry.getByRole("link", { name: "Open the live inquiry form" }),
  ).toHaveAttribute("href", "https://www.found42.com/contact");
  await page.keyboard.press("Escape");
  await expect(inquiry).toBeHidden();
});

test("the homepage Resources room exposes the public toolkit and links to the live scorecard", async ({
  page,
}) => {
  await page.goto("/#resources");
  await waitForRoom(page);
  const resources = page.locator("#resources");
  await expect(
    resources.getByRole("heading", { name: "Not ready to talk? Start here" }),
  ).toBeVisible();
  await expect(resources.locator("article.resource")).toHaveCount(2);
  for (const title of ["AI Readiness Scorecard", "C-Level AI Toolkit"]) {
    await expect(resources.getByRole("heading", { name: title })).toBeVisible();
  }
  await expect(
    resources.getByRole("link", { name: /All free resources/ }),
  ).toHaveAttribute("href", "/resources/");
  await expect(resources).toContainText(
    "Public page · Some links need a ChatGPT account",
  );
  await expect(resources).not.toContainText(
    /Strategic Advisor Mini-Course|Index \/ 04/,
  );
  const copySizes = await resources
    .locator("article :is(.body, .note--plain)")
    .evaluateAll((elements) =>
      elements.map((element) => parseFloat(getComputedStyle(element).fontSize)),
    );
  expect(copySizes).toHaveLength(4);
  for (const size of copySizes) expect(size).toBeGreaterThanOrEqual(16);
  await resources.getByRole("link", { name: /Take the scorecard/ }).click();
  await expect(page).toHaveURL(/\/resources\/#scorecard$/);
  await waitForRoom(page);
  await expect(
    page.getByRole("group", { name: "AI Readiness Scorecard" }),
  ).toContainText("Question 1 of 18");
});

test("modeled proof preserves the approved copy without a visible lower duplicate", async ({
  page,
}) => {
  await page.goto("/");
  const hero = await waitForRoom(page, "#hero");
  await expect(hero).toContainText(
    "Found42 helps non-technical teams use AI in the work they already own.",
  );
  await expect(page.locator("#testimonials")).toContainText(
    "Carmen Paredes Ramirez",
  );
  await expect(page.locator("#testimonials")).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "What founders are saying" }),
  ).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Choose a room" })
    .selectOption("testimonials");
  const testimonials = await waitForRoom(page, "#testimonials");
  await expect(
    testimonials.getByRole("heading", { name: "What founders are saying" }),
  ).toBeVisible();
  await expect(hero).toBeHidden();
});

test("the live Companies room announces the fifteen local marks once in the approved order", async ({
  page,
}) => {
  await page.goto("/#companies");
  const companies = await waitForRoom(page, "#companies");
  // The room itself is the named landmark.
  await expect(
    page.getByRole("region", { name: "Teams we have worked with" }),
  ).toHaveAttribute("id", "companies");
  await expect(companies.getByRole("list")).toHaveCount(1);
  await expect(companies.getByRole("listitem")).toHaveCount(15);
  const logos = companies.getByRole("img");
  await expect(logos).toHaveCount(companyNames.length);
  await expect(
    companies.locator(".company-logos:not([aria-hidden]) .company-logo-name"),
  ).toHaveText(companyNames);
  await Promise.all(
    companyNames.map((name, index) =>
      expect(logos.nth(index)).toHaveAccessibleName(name),
    ),
  );
  const mindsight = logos.nth(companyNames.indexOf("Mindsight"));
  await expect(mindsight).toHaveAttribute("src", "/assets/logos/mindsight.jpg");
  await expect(mindsight).toHaveAttribute("width", "200");
  await expect(mindsight).toHaveAttribute("height", "200");
  await expect
    .poll(() =>
      logos.evaluateAll((elements) =>
        elements.every(
          (element) =>
            element instanceof HTMLImageElement &&
            element.complete &&
            element.naturalWidth > 0 &&
            element.getAttribute("src")?.startsWith("/assets/logos/"),
        ),
      ),
    )
    .toBe(true);
});

for (const width of [384, 1440]) {
  test(`the modeled Companies conveyor responds to horizontal drag at ${width}px [production]`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 742 });
    await page.goto(currentBuild + "#companies");
    const companies = await waitForRoom(page, "#companies");
    const strip = companies.locator(".company-strip");
    await strip.evaluate((element) => {
      element.addEventListener(
        "gotpointercapture",
        () => {
          element.setAttribute("data-test-drag-capture", "");
        },
        { once: true },
      );
    });
    const box = await strip.boundingBox();
    expect(box).not.toBeNull();
    const x = width * 0.7;
    const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(742);
    const canvas = companies.locator("canvas").first();
    const before = await canvas.screenshot();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - width * 0.35, y, { steps: 7 });
    await expect(strip).toHaveAttribute("data-test-drag-capture", "");
    const held = await canvas.screenshot();
    await page.mouse.up();
    expect(held.equals(before)).toBe(false);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
}
