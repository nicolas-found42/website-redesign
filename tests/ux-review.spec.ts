import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openDirectory, waitForRoom } from "./immersive-room";

test.describe.configure({ mode: "parallel" });

/**
 * Regression checks for the September 23 adversarial UX review. Each test is
 * named for the GitHub issue it closes and asserts what a visitor should
 * experience instead of the friction the review found.
 */

test("#32: the inquiry dialog leads to the live form and carries service context", async ({
  page,
}) => {
  await page.goto("/services/#service-automation");
  await page
    .getByRole("link", { name: /Talk to us about workflows/ })
    .press("Enter");
  const dialog = page.getByRole("dialog");
  const live = dialog.getByRole("link", { name: "Open the live inquiry form" });
  await expect(live).toHaveClass(/\baction\b/);
  await expect(live).toHaveAttribute("href", "https://www.found42.com/contact");
  await expect(dialog.locator(".note").first()).toHaveText("About Workflows");
  await expect(dialog.locator(".inquiry-context")).toContainText(
    "Choose Automation in the live form. Add “Workflows” to your message so Found42 knows what to discuss.",
  );
  await expect(dialog.locator("form")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page
    .getByRole("combobox", { name: "Choose a room" })
    .selectOption("contact");
  const contact = await waitForRoom(page, "#contact");
  await contact.locator('[data-press-key="inquiry-contact"]').click();
  await expect(
    dialog.getByRole("link", { name: "Open the live inquiry form" }),
  ).toHaveAttribute("href", "https://www.found42.com/contact");
  await expect(dialog.locator(".note").first()).toHaveText(
    "Start with the bottleneck",
  );
  const result = await new AxeBuilder({ page })
    .include("dialog")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("#35, #36: business chrome avoids document furniture and technical surfaces", async ({
  page,
}) => {
  await page.goto("/");
  const interfaceFont = await page
    .getByRole("combobox", { name: "Choose a room" })
    .evaluate((element) => getComputedStyle(element).fontFamily);
  expect(interfaceFont).not.toMatch(/JetBrains|mono/i);
  await expect(page.locator("#audiences .choice-index")).toHaveCount(0);
  await expect(page.locator("#services .choice-index")).toHaveCount(0);
  for (const selector of ["#services", "#contact"]) {
    expect(
      await page
        .locator(selector)
        .evaluate(
          (element) => getComputedStyle(element, "::before").backgroundImage,
        ),
      selector,
    ).toBe("none");
  }

  await page.goto("/industries/private-equity/#industry-work");
  expect(
    await page
      .locator("#industry-archive .archive-intro h2")
      .first()
      .evaluate((element) => getComputedStyle(element).fontFamily),
  ).not.toMatch(/JetBrains|mono/i);
});

/** WCAG relative-luminance contrast between two computed `rgb()` colours. */
const contrast = (a: string, b: string) => {
  const lum = (colour: string) => {
    const [r, g, bl] = colour
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map((v) => {
        const c = Number(v) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const routes = [
  "/",
  "/resources/",
  "/services/",
  "/industries/private-equity/",
  "/industries/portfolio-companies/",
  "/industries/b2b-saas/",
  "/about/",
  "/blog/",
];

for (const route of routes) {
  test(`#33: the live inquiry action on ${route} reads at 4.5:1 if the desk is unavailable`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    // A failed canvas chunk leaves a readable native handoff.
    await page.route(/\/src\/depth\/inquiry-desk\.ts(?:\?|$)/, (route) =>
      route.abort(),
    );
    await page.goto(route);
    const directory = await openDirectory(page);
    await directory
      .getByRole("link", { name: "Talk to us", exact: true })
      .press("Enter");
    const action = page.getByRole("dialog").getByRole("link", {
      name: "Open the live inquiry form",
    });
    const readContrast = () =>
      action.evaluate((element) => {
        const style = getComputedStyle(element);
        return { color: style.color, background: style.backgroundColor };
      });
    await expect(action).toBeVisible();
    const rest = await readContrast();
    await action.hover();
    const hover = await readContrast();
    for (const { color, background } of [rest, hover])
      expect(contrast(color, background), route).toBeGreaterThanOrEqual(4.5);
  });
}

const opensWithClaude = new Set([
  "/",
  "/resources/",
  "/industries/private-equity/",
  "/industries/portfolio-companies/",
  "/industries/b2b-saas/",
  "/about/",
  "/blog/",
]);
for (const route of routes) {
  test(`#34: the Claude introduction appears only where needed on ${route}`, async ({
    page,
  }) => {
    await page.goto(route);
    const opening = page.locator(
      ".hero-copy, #registration .opening-copy, .page-opening + [data-reading-hall] > .archive-intro",
    );
    const allOpeningText = (await opening.allTextContents()).join(" ");
    const namesClaude = opensWithClaude.has(route);
    expect(allOpeningText.includes("Claude")).toBe(namesClaude);
    const glosses = opening.getByText("Claude is Anthropic’s AI assistant.");
    await expect(glosses).toHaveCount(namesClaude ? 1 : 0);
  });
}

test("#35: the toolkit explains why its advisors need a ChatGPT account", async ({
  page,
}) => {
  // A toolkit that needs ChatGPT on a Claude site says why.
  await page.goto("/resources/");
  await expect(page.locator("main")).toContainText(
    "Its practice advisors are custom GPTs, so they need a ChatGPT account.",
  );
});

test("#37: before handing off, the dialog says what the live form will ask", async ({
  page,
}) => {
  await page.goto("/about/#about-archive");
  await waitForRoom(page, "#about-archive");
  await page.getByRole("link", { name: /Talk to our team/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(
    "starts news and updates at Yes: choose No if you only want a reply.",
  );
  await expect(dialog).toContainText(
    "It also asks you to agree to Found42 communications before it sends.",
  );
});

test("#38: the Private Equity page shows the founder's published M&A experience", async ({
  page,
}) => {
  await page.goto("/industries/private-equity/#industry-work");
  await waitForRoom(page, "#industry-archive");
  const band = page.locator(".founder-band");
  await expect(band.getByRole("heading", { level: 2 })).toHaveText(
    "Richard Achée",
  );
  await expect(band).toContainText(
    "As an M&A business sponsor, he closed two successful strategic acquisitions at Google: Cameyo and Neverware.",
  );
  await expect(
    band.getByRole("link", { name: /Meet Richard Achée/ }),
  ).toHaveAttribute("href", /\/about\/$/);
  // It sits after what the firm would get, before how it is built.
  const order = await page
    .locator("main > section, main > [data-reading-hall] > section")
    .evaluateAll((sections) =>
      sections.map((s) => s.querySelector("h2")?.textContent?.trim()),
    );
  expect(order.indexOf("Richard Achée")).toBe(
    order.indexOf("High context. Clear controls.") + 1,
  );
  // Biography only: nothing presents it as a client or an endorsement.
  await expect(band).not.toContainText(/client|endorse/i);
});

test("#39: Services opens with what an engagement starts with, asks and gives, and names no price", async ({
  page,
}) => {
  await page.goto("/services/#engagements");
  await expect(page.locator("#registration + #engagements")).toBeVisible({
    timeout: 20_000,
  });
  const band = page.locator("#engagements");
  const articles = band.locator("article");
  await expect(articles.locator("h3")).toHaveText([
    "Workshops",
    "Workflows",
    "Automations",
  ]);
  for (const article of await articles.all())
    await expect(article.locator("dt")).toHaveText([
      "Starts with",
      "You provide",
      "You get",
    ]);
  const text = await band.innerText();
  expect(text).not.toMatch(/[$£€]|\d+\s*(weeks?|days?|months?)/i);
  await expect(band).not.toContainText(/price|fees/i);
  // The resources page's pointer lands on the public catalog.
  await page.goto("/resources/#course");
  await waitForRoom(page, "#resource-rack");
  await page
    .getByRole("link", { name: /Explore training and services/ })
    .click();
  await expect(page).toHaveURL(/\/services\/#tracks$/);
});

test("#40: the band and the dialog say what happens after an inquiry, not only what does not", async ({
  page,
}) => {
  const steps = [
    "You send an inquiry through Found42’s contact form.",
    "Found42 replies to arrange a first conversation.",
    "That conversation maps one workflow, its decision, source material, failure modes and review points, before any build is recommended.",
  ];
  await page.goto("/industries/b2b-saas/#contact");
  const band = page.locator("#contact");
  await expect(band.locator(".inquiry-steps li")).toHaveText(steps);
  await expect(band).not.toContainText("does not book an appointment");
  await band.locator('[data-press-key="inquiry-contact"]').click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".inquiry-steps li")).toHaveText(steps);
  // Nothing claims a meeting has been booked.
  expect(await dialog.innerText()).not.toMatch(/\bbook(ed|ing)?\b/i);
});

test("#41: a contextual service action names the service in the live handoff", async ({
  page,
}) => {
  await page.goto("/services/#service-automation");
  await page
    .getByRole("link", { name: /Talk to us about workflows/ })
    .press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".note").first()).toHaveText("About Workflows");
  await expect(
    dialog.getByRole("link", { name: "Open the live inquiry form" }),
  ).toHaveAttribute("href", "https://www.found42.com/contact");
  await expect(dialog.locator(".inquiry-context")).toContainText(
    "Choose Automation in the live form",
  );
});

test("#41: unavailable resource forms and local inquiry forms are absent", async ({
  page,
}) => {
  await page.goto("/resources/#library");
  await expect(page.locator("#library form")).toHaveCount(0);
  await expect(page.locator("#course form")).toHaveCount(0);
  await expect(page.locator("form[data-contact-form]")).toHaveCount(0);
  await page
    .locator("#library")
    .getByRole("link", { name: /Want this tailored/ })
    .press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("form")).toHaveCount(0);
  await expect(
    dialog.getByRole("link", { name: "Open the live inquiry form" }),
  ).toHaveAttribute("href", "https://www.found42.com/contact");
});

test("#41: the source-backed essay excerpts are readable, and newsletter copy stays honest", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/blog/#essays");
  await waitForRoom(page, "#essays");
  const essays = page.locator(".essay-list article");
  await expect(essays).toHaveCount(3);
  await expect(essays.getByText("Draft excerpt", { exact: true })).toHaveCount(
    3,
  );
  for (const essay of await essays.all()) {
    await essay.locator("summary").click();
    await expect(essay.locator("details")).toHaveAttribute("open", "");
    await expect(essay.getByRole("heading", { level: 3 })).toHaveCount(4);
  }
  expect(await page.locator(".essay-list").innerText()).not.toMatch(
    /\d+\s*min/i,
  );
  await expect(page.locator("main")).toContainText(
    "No newsletter subscription is available yet.",
  );
  await expect(page.locator("[data-email-form]")).toHaveCount(0);
});

test("#41: the PE page leads with a workflow and makes no unapproved savings claim", async ({
  page,
}) => {
  await page.goto("/industries/private-equity/#industry-archive");
  const aside = page.locator("#industry-archive .archive-intro");
  await expect(aside).toContainText("A consistent first-pass screen");
  await expect(page.locator("main")).toContainText(
    "Turn a house view into a consistent first-pass screen without flattening judgment.",
  );
  await expect(page.locator("main")).not.toContainText(
    /8h|weekly capacity returned/i,
  );
});

test("#41: the scorecard says what its result is, not what it is not", async ({
  page,
}) => {
  await page.goto("/resources/#scorecard");
  const intro = page.locator(".scorecard-intro");
  await expect(intro).toContainText(
    "Your report includes an overall score, your readiness stage, five area results and practical next steps.",
  );
  await expect(intro).not.toContainText("not a score");
});
