import { expect, test, type Page } from "@playwright/test";

const current = "http://127.0.0.1:4179/website-redesign/current/";
const activeRoom = "[data-scene-room]:not([hidden])";
test.describe.configure({ mode: "parallel", timeout: 60_000 });

async function selectRoom(page: Page, selector: string) {
  const room = page.locator(selector);
  await expect(room).toHaveAttribute("data-scene-room", "");
  const id = (await room.getAttribute("id"))!;
  await page.getByRole("combobox", { name: "Choose a room" }).selectOption(id);
  await expect(page.locator(activeRoom)).toHaveAttribute("id", id);
}

for (const width of [320, 1366]) {
  test(`the visitor finds and leaves the modeled rooms at ${width}px [production]`, async ({
    page,
    browserName,
  }) => {
    // Existing per-room assertions still bound each render independently.
    test.setTimeout(105_000);
    // eslint-disable-next-line playwright/no-skipped-test -- The visitor scene requires the Chromium release project's WebGL path.
    test.skip(
      browserName !== "chromium",
      "This check examines rendered WebGL pixels.",
    );
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await page.goto(current);
    const entrance = page.locator("#hero[data-press-live][data-world-mounted]");
    await expect(entrance).toBeVisible({ timeout: 18_000 });
    const canvas = entrance.locator("[data-press-stage] canvas");
    await expect(canvas).toBeVisible();
    const actualColors = await canvas.evaluate((node) => {
      const sample = document.createElement("canvas");
      sample.width = sample.height = 24;
      const pen = sample.getContext("2d")!;
      pen.drawImage(node as HTMLCanvasElement, 0, 0, 24, 24);
      const data = pen.getImageData(0, 0, 24, 24).data;
      const colors = new Set<number>();
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      }
      return colors.size;
    });
    expect(actualColors).toBeGreaterThan(30);
    await expect(page.locator(".site-header")).toBeHidden();
    await page.mouse.move(width / 2, 270);
    await page.mouse.wheel(0, 1800);
    await expect(entrance).toBeInViewport({ ratio: 0.9 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const brief = page.locator(".opening-brief");
    await selectRoom(page, ".opening-brief");
    await expect(brief).toHaveAttribute("data-press-live", "", {
      timeout: 18_000,
    });
    await expect(entrance).toBeHidden();
    await selectRoom(page, "#hero");
    await entrance.getByRole("button", { name: "Site directory" }).click();
    await expect(entrance).toHaveAttribute("data-world-open", "", {
      timeout: 12_000,
    });
    await expect(
      entrance.getByRole("button", { name: "Close directory" }),
    ).toBeVisible();
    await entrance.getByRole("link", { name: "Services", exact: true }).click();
    await expect(page).toHaveURL(current + "services/");
    await expect(page.locator(".page-opening[data-press]")).toHaveAttribute(
      "data-press-live",
      "",
      { timeout: 18_000 },
    );

    const workshop = page.locator("#services");
    await selectRoom(page, "#services");
    await expect(workshop).toHaveAttribute("data-floor-live", "", {
      timeout: 18_000,
    });
    const floor = workshop.locator("[data-workshop-floor]");
    await floor
      .getByRole("button", { name: "Automations", exact: true })
      .click();
    await expect(page).toHaveURL(current + "services/#service-product");
    await expect(floor).toHaveAttribute("data-floor-room", "2", {
      timeout: 12_000,
    });
    await page.goBack();
    await expect(floor).toHaveAttribute("data-floor-room", "0", {
      timeout: 12_000,
    });
    await expect(page).toHaveURL(current + "services/#services");

    const contact = page.locator("#contact");
    await selectRoom(page, "#contact");
    await expect(contact).toHaveAttribute("data-press-live", "", {
      timeout: 18_000,
    });
    await expect(contact.locator(".contact-grid")).toBeHidden();
    await contact.locator('[data-press-key="inquiry-contact"]').click();
    const inquiry = page.getByRole("dialog");
    await expect(inquiry).toBeVisible();
    await inquiry.getByRole("button", { name: /close/i }).click();

    const departure = page.locator("footer.site-footer");
    await selectRoom(page, "footer.site-footer");
    await expect(departure).toHaveAttribute("data-press-live", "", {
      timeout: 18_000,
    });
    await expect(departure.locator(".wrap")).toBeHidden();
    const sceneHeight = await page
      .locator("#app[data-immersive]")
      .evaluate((app) => app.clientHeight);
    await expect(departure.locator("[data-press-stage]")).toHaveCSS(
      "height",
      `${sceneHeight}px`,
    );
    await expect(
      departure.getByRole("link", { name: "Contact Found42", exact: true }),
    ).toHaveAttribute("href", "https://www.found42.com/contact");
    await departure.getByRole("link", { name: "About", exact: true }).click();
    await expect(page).toHaveURL(current + "about/");
  });
}

test("a cold Workshop link keeps its selected bay without exposing the native Services layout [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This deliberately delays a live WebGL connection.
  test.skip(browserName !== "chromium", "Requires the live WebGL room.");
  await page.setViewportSize({ width: 320, height: 568 });
  let permitModel!: () => void;
  const modelPermission = new Promise<void>(
    (resolve) => (permitModel = resolve),
  );
  await page.route("**/service-floor-portrait.glb", async (route) => {
    await modelPermission;
    await route.continue();
  });
  const requested = page.waitForRequest("**/service-floor-portrait.glb");
  try {
    await page.goto(current + "services/#service-product");
    await requested;
    const stage = page.locator("#services");
    await expect(stage).toHaveAttribute("inert", "");
    await expect(stage.locator(".services-stage")).toBeHidden();
    const poster = page.locator("#current-entry picture img");
    await expect(poster).toBeVisible();
    await expect
      .poll(() =>
        poster.evaluate((element: HTMLImageElement) =>
          element.complete && element.naturalWidth
            ? new URL(element.currentSrc).pathname
            : "",
        ),
      )
      .toMatch(/\/service-floor-automations-portrait\.webp$/);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    permitModel();
    await expect(stage.locator("[data-workshop-floor]")).toHaveAttribute(
      "data-floor-room",
      "2",
      { timeout: 18_000 },
    );
    await expect(
      stage
        .locator("[data-workshop-floor]")
        .getByRole("button", { name: "Automations" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(stage).toHaveAttribute("data-scene-ready", "");
    await expect(poster).toBeHidden();
    await expect(page).toHaveURL(current + "services/#service-product");
  } finally {
    permitModel();
  }
});

test("the audience latch stays at its entrance on small screens [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This test checks the projected controls of the WebGL room.
  test.skip(browserName !== "chromium", "Requires the visitor WebGL room.");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(current + "#audiences");
  const room = page.locator("#audiences");
  const latch = room.getByRole("button", { name: "Site directory" });
  const guide = room.getByRole("navigation", { name: "Choose an audience" });
  const executives = guide.getByRole("link", { name: "C-level executives" });
  await expect(room).toHaveAttribute("data-hall-live", "", { timeout: 18_000 });
  await expect(room).toHaveAttribute("data-world-mounted", "");
  await expect(latch).toBeInViewport({ timeout: 18_000 });
  await latch.click();
  await expect(room).toHaveAttribute("data-world-open", "");
  await expect(executives).toHaveCSS("pointer-events", "none");
  await room.getByRole("button", { name: "Close directory" }).click();
  await expect(executives).toHaveCSS("pointer-events", "auto");
  await executives.click();
  await expect(page).toHaveURL(current + "#audience-executives");
  await expect(latch).toBeHidden();
  await room
    .locator("#audience-executives")
    .getByRole("link", { name: "Back to directory" })
    .click();
  await expect(page).toHaveURL(current + "#audiences");
  await expect(latch).toBeVisible();
  await latch.click();
  await expect(room).toHaveAttribute("data-world-open", "");
  await selectRoom(page, "#services");
  await expect(room).toBeHidden();
  await selectRoom(page, "#audiences");
  await expect(room).not.toHaveAttribute("data-world-open", "");
  await expect(latch).toBeVisible();
  await expect(executives).toHaveCSS("pointer-events", "auto");
  await expect(room.locator(".system-svg")).toHaveCount(0);
});

test("the testimonial carrier starts directly in its modeled room and keeps the selected leaf [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This test delays an asset for the live WebGL carousel.
  test.skip(browserName !== "chromium", "Requires the live WebGL carousel.");
  await page.setViewportSize({ width: 320, height: 568 });
  let allowModel!: () => void;
  const pendingModel = new Promise<void>((resolve) => (allowModel = resolve));
  await page.route("**/testimonial-carousel.glb", async (route) => {
    await pendingModel;
    await route.continue();
  });
  const requested = page.waitForRequest("**/testimonial-carousel.glb");
  try {
    await page.goto(current + "#testimonials");
    await requested;
    const room = page.locator("#testimonials");
    await expect(room).toHaveAttribute("inert", "");
    const next = room.getByRole("button", { name: "Next testimonial" });
    await expect(next).toBeHidden();
    allowModel();
    await expect(room).toHaveAttribute("data-testimonial-seated", "yes", {
      timeout: 18_000,
    });
    await expect(room).toHaveAttribute("data-testimonial-index", "0");
    await next.click();
    await expect(room).toHaveAttribute("data-testimonial-index", "1");
    await expect(room.locator("[data-testimonial-count]")).toHaveText("2 / 5");
    await next.click();
    await expect(room).toHaveAttribute("data-testimonial-index", "2");
    await expect(room).toHaveAttribute("data-testimonial-seated", "yes");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const seated = await next.evaluate((button) => {
      button.click();
      return button
        .closest("#testimonials")
        ?.getAttribute("data-testimonial-seated");
    });
    expect(seated).toBe("yes");
    await expect(room).toHaveAttribute("data-testimonial-index", "3");
  } finally {
    allowModel();
  }
});

test("the company directory covers the modeled conveyor [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- The projected cabinet uses the Chromium WebGL path.
  test.skip(browserName !== "chromium", "Requires the live WebGL conveyor.");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(current + "#companies");
  const register = page.locator("#companies");
  const strip = register.locator(".company-strip");
  await expect(register).toHaveAttribute("data-company-room", "", {
    timeout: 18_000,
  });
  const latch = register.getByRole("button", { name: "Site directory" });
  await expect(latch).toBeInViewport({ timeout: 18_000 });
  await expect(strip).toHaveCSS("pointer-events", "auto");
  await latch.click();
  await expect(register).toHaveAttribute("data-world-open", "");
  await expect(strip).toHaveCSS("pointer-events", "none");
  await register.getByRole("button", { name: "Close directory" }).click();
  await expect(strip).toHaveCSS("pointer-events", "auto");
  await latch.press("Enter");
  await expect(
    register.getByRole("button", { name: "Close directory" }),
  ).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(register).toHaveAttribute("data-company-still", "");
  await expect(register.locator("[data-world-visible]")).toHaveCount(0);
  const disclosure = register.locator(".company-directory summary");
  await expect(disclosure).toBeFocused();
  await disclosure.press("Enter");
  await expect(
    register.getByRole("link", { name: "Services", exact: true }),
  ).toBeVisible();
});

test("short Current rooms keep a scrollable native directory [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- The native directory replaces an active modeled cabinet.
  test.skip(browserName !== "chromium", "Requires the live WebGL rooms.");
  await page.setViewportSize({ width: 320, height: 320 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(current + "?review#testimonials");
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
    document.documentElement.style.fontSize = "200%";
  });
  const app = page.locator("#app");
  const directory = app.locator(".scene-directory");
  const summary = directory.locator("summary");
  const services = directory.getByRole("link", {
    name: "Services",
    exact: true,
  });
  for (const selector of ["#testimonials", "#audiences", "#companies"]) {
    await selectRoom(page, selector);
    await expect(app).toHaveAttribute("data-native-room-directory", "");
    await expect(summary).toBeVisible();
    await expect(
      page.locator(selector).getByRole("button", { name: "Site directory" }),
    ).toHaveCount(0);
    await summary.press("Enter");
    await services.click({ trial: true });
    await services.press("Escape");
    await expect(summary).toBeFocused();
    await expect(directory).not.toHaveAttribute("open", "");
  }
  await summary.press("Enter");
  await services.click();
  await expect(page).toHaveURL(/\/current\/services\//);
});

for (const width of [320, 1366]) {
  test(`Resources opens each independent room at full viewport width at ${width}px [production]`, async ({
    page,
    browserName,
  }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- This check needs live geometry in the independently drawn rooms.
    test.skip(browserName !== "chromium", "Requires the live WebGL rooms.");
    const height = width === 320 ? 568 : 900;
    await page.setViewportSize({ width, height });
    if (width === 320)
      await page.route(/\/foundry-(portrait|landscape)\.glb$/, (route) =>
        route.abort("failed"),
      );
    const model = page.waitForResponse((response) =>
      response.url().endsWith("/registration-bridge.glb"),
    );
    await page.goto(current + "resources/");
    await selectRoom(page, ".opening-ledger");
    const ledger = page.locator(".opening-ledger");
    await expect(ledger).toHaveAttribute("data-hall-live", "", {
      timeout: 18_000,
    });
    expect((await model).ok()).toBe(true);
    if (width === 320)
      await expect(page.locator(".page-opening")).not.toHaveAttribute(
        "data-press-live",
        "",
      );
    await expect(ledger).toHaveCSS("width", `${width}px`);
    await ledger
      .getByRole("link", { name: /Take the AI Readiness Scorecard/ })
      .click();
    await expect(page).toHaveURL(/\/resources\/#scorecard$/);
    const scorecard = page.locator("#scorecard");
    const dispatch = page.locator('[data-reading-machine="dispatch"]');
    await expect(scorecard).toHaveAttribute("data-hall-live", "", {
      timeout: 18_000,
    });
    await expect(scorecard).toHaveCSS("width", `${width}px`);
    await expect(ledger).toBeHidden();
    const questionnaire = scorecard.getByRole("group", {
      name: "AI Readiness Scorecard",
    });
    await questionnaire
      .getByRole("button", { name: "Claude", exact: true })
      .click();
    await expect(questionnaire.getByText("Question 2 of 18")).toBeVisible();
    await selectRoom(page, '[data-reading-machine="dispatch"]');
    await expect(dispatch).toHaveAttribute("data-hall-live", "", {
      timeout: 18_000,
    });
    await expect(dispatch).toHaveCSS("width", `${width}px`);
    await expect(scorecard).toBeHidden();
    await expect(page.locator(activeRoom)).toHaveCount(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("a cold Resources entrance hides the native inquiry while leaving room navigation available [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This check delays the Chromium worker's exact opening model.
  test.skip(browserName !== "chromium", "Requires the worker-backed opening.");
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      set onmessage(listener: ((event: MessageEvent) => void) | null) {
        super.onmessage = (event) => {
          if (event.data?.type === "opened")
            document.documentElement.dataset.openingPrepared = "";
          listener?.call(this, event);
        };
      }
    };
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/foundry-landscape.glb", async (route) => {
    await gate;
    await route.continue();
  });
  const openingModel = page.waitForRequest("**/foundry-landscape.glb");
  try {
    await page.goto(current + "resources/");
    await openingModel;
    await expect(page.locator("#opening")).toHaveAttribute("inert", "");
    await expect(page.locator(".site-header")).toBeHidden();
    await expect(
      page.getByRole("combobox", { name: "Choose a room" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Talk to our team/ }),
    ).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    release();
    await expect(page.locator("html")).toHaveAttribute(
      "data-opening-prepared",
      "",
      { timeout: 22_000 },
    );
    await expect(page.locator(".page-opening")).toHaveAttribute(
      "data-press-live",
      "",
      { timeout: 18_000 },
    );
  } finally {
    release();
  }
});

test("the consultation inquiry becomes available with the first modeled frame [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This intercepts a real worker-backed consultation frame.
  test.skip(
    browserName !== "chromium",
    "Requires the worker-backed consultation room.",
  );
  type InquiryWindow = Window & { releaseInquiryFrame?: () => void };
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.addInitScript(() => {
    const sample = window as InquiryWindow;
    window.Worker = class extends Worker {
      set onmessage(listener: ((event: MessageEvent) => void) | null) {
        super.onmessage = (event) => {
          if (
            !sample.releaseInquiryFrame &&
            event.data?.type === "frame" &&
            event.data.positions?.["inquiry-contact"]
          ) {
            sample.releaseInquiryFrame = () => listener?.call(this, event);
            return;
          }
          listener?.call(this, event);
        };
      }
    };
  });
  await page.goto(current + "#contact");
  await page.waitForFunction(
    () => Boolean((window as InquiryWindow).releaseInquiryFrame),
    undefined,
    { timeout: 25_000 },
  );
  const room = page.locator("#contact");
  await expect(room).toHaveAttribute("data-press-sizing", "");
  await expect(room.locator(".contact-grid")).toBeHidden();
  await expect(room.getByRole("link", { name: "Talk to us" })).toBeHidden();
  await page.evaluate(() => (window as InquiryWindow).releaseInquiryFrame!());
  await expect(room).toHaveAttribute("data-press-live", "", {
    timeout: 18_000,
  });
  await room.getByRole("link", { name: "Talk to us" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Close dialog/ }).click();
});

test("registration actions appear only after the independent hall is cast [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This check asserts the loaded WebGL registration hall.
  test.skip(browserName !== "chromium", "Requires the live registration hall.");
  await page.setViewportSize({ width: 1280, height: 560 });
  const outline = "**/space-grotesk-reading.json";
  let release!: () => void;
  const cast = new Promise<void>((resume) => (release = resume));
  await page.route(outline, async (route) => {
    await cast;
    await route.continue();
  });
  const outlineRequested = page.waitForRequest(outline);
  await page.goto(current + "resources/#registration");
  const registration = page.locator(".opening-ledger");
  const dialog = page.getByRole("dialog");
  try {
    await outlineRequested;
    await expect(registration).toHaveAttribute("inert", "");
    const trigger = registration.getByRole("link", {
      name: /Talk to our team/,
    });
    await expect(trigger).toBeHidden();
    release();
    await expect(
      registration.locator(":scope > .reading-hall-canvas"),
    ).toBeAttached();
    await expect(registration).toHaveAttribute("data-hall-live", "", {
      timeout: 18_000,
    });
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await trigger.press("Enter");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /Close dialog/ }).click();
    await expect(trigger).toBeFocused();
  } finally {
    release();
  }
});
