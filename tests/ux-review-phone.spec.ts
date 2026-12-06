import { test, expect } from "@playwright/test";

test.describe.configure({ mode: "parallel" });

/**
 * Regression checks for the second September 23 adversarial UX review: a
 * small-business owner on a phone. Each test is named for the GitHub issue it
 * closes and asserts what a visitor should experience instead of the friction
 * the review found.
 */

const phone = { width: 390, height: 844 };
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

/**
 * Check exposed HTML text against its own surface. Modeled lettering is
 * painted by the canvas from semantic source nodes and needs a visual check.
 */
const lowContrastText = () => {
  const rgba = (value: string) => {
    const parts = value.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    return parts.length === 3 ? [...parts, 1] : parts;
  };
  const luminance = ([r, g, b]: number[]) => {
    const channel = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ground = (element: Element) => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const colour = rgba(getComputedStyle(node).backgroundColor);
      if (colour[3] > 0.5) return colour;
    }
    return rgba(getComputedStyle(document.documentElement).backgroundColor);
  };
  const failures: string[] = [];
  for (const element of document.querySelectorAll(
    "[data-scene-room]:not([hidden]) *, .scene-navigation *",
  )) {
    const bounds = element.getBoundingClientRect();
    if (bounds.width < 2 || bounds.height < 2) continue;
    if (
      !element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      })
    )
      continue;
    if (
      element.closest(
        'svg, [aria-hidden="true"], .scene-transcript, [data-hall-live], [data-press-live] [data-solid-lettering]',
      )
    )
      continue;
    const ownText = [...element.childNodes].some(
      (node) =>
        node.nodeType === Node.TEXT_NODE && node.textContent!.trim().length > 1,
    );
    if (!ownText) continue;
    const style = getComputedStyle(element);
    const ink =
      style.getPropertyValue("-webkit-text-fill-color") || style.color;
    if (
      (rgba(ink)[3] === 0 &&
        element.matches("[data-floor-select], [data-floor-contact]")) ||
      (parseFloat(style.textIndent) >= 100 &&
        style.overflow === "hidden" &&
        element.matches(
          "[data-press-live] [data-press-key], [data-world-mounted] [data-world-visible]",
        ))
    )
      continue;
    const [a, b] = [luminance(rgba(ink)), luminance(ground(element))].sort(
      (x, y) => y - x,
    );
    const ratio = (a + 0.05) / (b + 0.05);
    const size = parseFloat(style.fontSize);
    const large =
      size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5))
      failures.push(
        `${ratio.toFixed(2)}:1 ${ink} "${(element as HTMLElement).innerText.trim().slice(0, 40)}"`,
      );
  }
  return failures;
};

test("#45: exposed phone controls are readable against their own ground", async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize(phone);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of routes) {
    await page.goto(route);
    await expect(
      page.locator("[data-scene-room]:not([hidden])"),
    ).toHaveAttribute("data-scene-ready", "", { timeout: 18_000 });
    await expect(
      page.getByRole("combobox", { name: "Choose a room" }),
    ).toBeInViewport();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(lowContrastText), route).toEqual([]);
  }
});

test("#45: the small-screen Services floor shows its active modeled choice", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/services/#services");
  const services = page.locator("#services");
  await expect(services).toHaveAttribute("data-floor-live", "", {
    timeout: 18_000,
  });
  await expect(services.locator(".services-stage")).toBeHidden();
  const floor = services.locator("[data-workshop-floor]");
  const workshops = floor.getByRole("button", {
    name: "Workshops",
    exact: true,
  });
  await expect(workshops).toHaveAttribute("aria-pressed", "true");
  await expect(workshops).toBeInViewport({ ratio: 0.95 });
  const automations = floor.getByRole("button", {
    name: "Automations",
    exact: true,
  });
  await automations.click();
  await expect(automations).toHaveAttribute("aria-pressed", "true");
  await expect(workshops).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("#46: a visitor can email or call Found42 without the form", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await page.goto("/#contact");
  await page
    .locator("#contact")
    .getByRole("link", { name: "Talk to us" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("link", { name: "Email richard@found42.com" }),
  ).toHaveAttribute("href", "mailto:richard@found42.com");
  await expect(
    dialog.getByRole("link", { name: "Call (646) 300-1247" }),
  ).toHaveAttribute("href", "tel:+16463001247");
  await page.keyboard.press("Escape");
  await page
    .getByRole("combobox", { name: "Choose a room" })
    .selectOption("departure");
  const footer = page.locator("#departure");
  await expect(footer).toHaveAttribute("data-scene-ready", "", {
    timeout: 18_000,
  });
  await expect(
    footer.getByRole("link", { name: "Email richard@found42.com" }),
  ).toHaveAttribute("href", "mailto:richard@found42.com");
  await expect(
    footer.getByRole("link", { name: "Call (646) 300-1247" }),
  ).toHaveAttribute("href", "tel:+16463001247");
});

test("#47: the approved opening explains the work", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hero-lead")).toContainText(
    "create and use Claude Skills tailored to their roles, and automate repeatable work while judgment stays with your team",
  );
});

test("#48: visitor-facing copy, resources, actions and annotations", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await page.goto("/");
  const opening = page.locator("#hero");
  await expect(opening).toHaveAttribute("data-scene-ready", "", {
    timeout: 18_000,
  });
  await expect(
    opening.getByRole("link", { name: "Talk to us", exact: true }),
  ).toHaveAttribute("data-dialog", "contact");
  await expect(
    opening.getByRole("link", { name: "Explore free resources", exact: true }),
  ).toHaveAttribute("href", /\/resources\/$/);

  await page.goto("/#audiences");
  await expect(page.locator("main")).not.toContainText("owner approval");
  const audienceLinks = page.getByRole("navigation", {
    name: "Choose an audience",
  });
  await expect(audienceLinks.getByRole("link")).toHaveCount(3);
  await expect(page.locator(".system-svg")).toHaveCount(0);

  await page.goto("/resources/");
  const resources = [
    "scorecard",
    "toolkit",
    "playbook",
    "library",
    "course",
    "contact",
  ];
  for (const id of resources)
    await expect(page.locator(`main section#${id}`)).toBeAttached();
  for (const id of ["library", "course"]) {
    await page.goto(`/resources/#${id}`);
    const section = page.locator(`#${id}`);
    await expect(
      page.locator("[data-scene-room]:not([hidden])"),
    ).toHaveAttribute("data-scene-ready", "", { timeout: 18_000 });
    await expect(section.getByText(/^Unavailable ·/)).toHaveCount(0);
    await expect(section.locator("a[download]").first()).toBeVisible();
    await expect(section).not.toHaveClass(/on-ink/);
  }
});
