import { expect, test } from "@playwright/test";

const current = "http://127.0.0.1:4179/website-redesign/current/";
test.describe.configure({ timeout: 60_000 });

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
    await expect(page.locator(".site-header")).toHaveCSS(
      "clip-path",
      "inset(50%)",
    );
    const brief = page.locator(".opening-brief");
    await brief.evaluate((element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    await expect(brief).toHaveAttribute("data-press-live", "", {
      timeout: 18_000,
    });
    await expect(entrance.locator(".hero-inner")).toHaveCSS(
      "display",
      "contents",
    );
    await entrance.evaluate((element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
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
    await workshop.evaluate((element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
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
    await expect(page).toHaveURL(current + "services/");

    const contact = page.locator("#contact");
    await contact.evaluate((element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    await expect(contact).toHaveAttribute("data-press-live", "", {
      timeout: 18_000,
    });
    await expect(contact.locator(".contact-grid")).toBeHidden();
    await contact.locator('[data-press-key="inquiry-contact"]').click();
    const inquiry = page.getByRole("dialog");
    await expect(inquiry).toBeVisible();
    await inquiry.getByRole("button", { name: /close/i }).click();

    const departure = page.locator("footer.site-footer");
    await departure.evaluate((element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    await expect(departure).toHaveAttribute("data-press-live", "", {
      timeout: 18_000,
    });
    await expect(departure.locator(".wrap")).toBeHidden();
    await expect(departure.locator("[data-press-stage]")).toHaveCSS(
      "height",
      width === 320 ? "568px" : "900px",
    );
    await expect(
      departure.getByRole("link", { name: "Contact Found42", exact: true }),
    ).toHaveAttribute("href", "https://www.found42.com/contact");
    await departure.getByRole("link", { name: "About", exact: true }).click();
    await expect(page).toHaveURL(current + "about/");
  });
}

test("the workshop keeps a service chosen while its model loads [production]", async ({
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
  try {
    await page.goto(current + "services/#services");
    const stage = page.locator("#services");
    await stage
      .getByRole("button", { name: "Automations", exact: true })
      .click();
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
  const enter = () =>
    room.evaluate((element) =>
      window.scrollTo({
        top: scrollY + element.getBoundingClientRect().top,
        behavior: "instant",
      }),
    );
  await enter();
  await expect(room).toHaveAttribute("data-hall-live", "", { timeout: 18_000 });
  await expect(room).toHaveAttribute("data-world-mounted", "");
  await enter();
  await expect(latch).toBeVisible({ timeout: 18_000 });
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
  await room.evaluate((element) =>
    window.scrollTo({
      top: scrollY + element.getBoundingClientRect().bottom - 80,
      behavior: "instant",
    }),
  );
  await expect(room).not.toHaveAttribute("data-world-open", "");
  await expect(executives).toHaveCSS("pointer-events", "auto");
  await expect(room.locator(".system-svg")).toHaveCount(0);
});

test("the testimonial carrier keeps the selected leaf when it starts [production]", async ({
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
  try {
    await page.goto(current + "#testimonials");
    const room = page.locator("#testimonials");
    const next = room.getByRole("button", { name: "Next testimonial" });
    await next.click();
    await expect(room.locator("[data-testimonial-count]")).toHaveText("2 / 5");
    allowModel();
    await expect(room).toHaveAttribute("data-testimonial-seated", "yes", {
      timeout: 18_000,
    });
    await expect(room).toHaveAttribute("data-testimonial-index", "1");
    await next.click();
    await expect(room).toHaveAttribute("data-testimonial-index", "2");
    await expect(room).toHaveAttribute("data-testimonial-seated", "yes");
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
  await expect
    .poll(
      async () => {
        await register.evaluate((element) =>
          window.scrollTo({
            top: scrollY + element.getBoundingClientRect().top,
            behavior: "instant",
          }),
        );
        return latch.isVisible();
      },
      { timeout: 18_000 },
    )
    .toBe(true);
  await expect(strip).toHaveCSS("pointer-events", "auto");
  await latch.click();
  await expect(register).toHaveAttribute("data-world-open", "");
  await expect(strip).toHaveCSS("pointer-events", "none");
  await register.getByRole("button", { name: "Close directory" }).click();
  await expect(strip).toHaveCSS("pointer-events", "auto");
});

for (const width of [320, 1366]) {
  test(`Resources keeps its modeled room edges aligned at ${width}px [production]`, async ({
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
    await ledger
      .getByRole("link", { name: /Take the AI Readiness Scorecard/ })
      .click();
    await expect(page).toHaveURL(/\/resources\/#scorecard$/);
    const scorecard = page.locator("#scorecard");
    const dispatch = page.locator('[data-reading-machine="dispatch"]');
    await expect(scorecard).toHaveAttribute("data-hall-live", "", {
      timeout: 18_000,
    });
    const questionnaire = scorecard.getByRole("group", {
      name: "AI Readiness Scorecard",
    });
    await questionnaire
      .getByRole("button", { name: "Claude", exact: true })
      .click();
    await expect(questionnaire.getByText("Question 2 of 18")).toBeVisible();
    await dispatch.evaluate((element) =>
      element.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    await expect(dispatch).toHaveAttribute("data-hall-live", "", {
      timeout: 18_000,
    });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const room = (selector: string) =>
            document.querySelector(selector)!.getBoundingClientRect();
          const ledger = room(".opening-ledger");
          const scorecard = room("#scorecard");
          const dispatch = room('[data-reading-machine="dispatch"]');
          return [
            scorecard.top - ledger.bottom,
            dispatch.top - scorecard.bottom,
            innerWidth - ledger.width,
            innerWidth - scorecard.width,
            innerWidth - dispatch.width,
          ];
        }),
      )
      .toEqual([0, 0, 0, 0, 0]);
  });
}

test("the entrance finishes loading without moving an open inquiry [production]", async ({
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
    await page
      .locator(".opening-ledger")
      .getByRole("link", { name: /Talk to our team/ })
      .press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const before = await page.evaluate(() => scrollY);
    release();
    await expect(page.locator("html")).toHaveAttribute(
      "data-opening-prepared",
      "",
      { timeout: 22_000 },
    );
    const bounds = (await dialog.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 200);
    await page.mouse.wheel(0, 400);
    await expect
      .poll(() => dialog.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY)).toBe(before);
    await dialog.getByRole("button", { name: /Close dialog/ }).click();
    await expect(page.locator(".page-opening")).toHaveAttribute(
      "data-press-live",
      "",
      { timeout: 18_000 },
    );
  } finally {
    release();
  }
});

test("the consultation room waits to reveal its first frame while a visitor is inquiring [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This intercepts a real worker-backed frame arriving behind the inquiry.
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
    { timeout: 25_000 },
  );
  const room = page.locator("#contact");
  await expect(room).toHaveAttribute("data-press-sizing", "");
  await room
    .locator(".contact-grid")
    .getByRole("link", { name: "Talk to us" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.evaluate(() => (window as InquiryWindow).releaseInquiryFrame!());
  await expect(room).not.toHaveAttribute("data-press-live", "");
  await expect(room.locator(".contact-grid")).toBeVisible();
  await dialog.getByRole("button", { name: /Close dialog/ }).click();
  await expect(room).toHaveAttribute("data-press-live", "", {
    timeout: 18_000,
  });
});

test("the registration hall waits to change layout until an inquiry closes [production]", async ({
  page,
  browserName,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- This check asserts the loaded WebGL registration hall.
  test.skip(browserName !== "chromium", "Requires the live registration hall.");
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.route("**/foundry-landscape.glb", (route) => route.abort());
  const outline = "**/space-grotesk-reading.json";
  let release!: () => void;
  const cast = new Promise<void>((resume) => (release = resume));
  await page.route(outline, async (route) => {
    await cast;
    await route.continue();
  });
  const outlineRequested = page.waitForRequest(outline);
  await page.goto(current + "resources/");
  const registration = page.locator(".opening-ledger");
  const dialog = page.getByRole("dialog");
  try {
    await outlineRequested;
    await registration
      .getByRole("link", { name: /Talk to our team/ })
      .press("Enter");
    await expect(dialog).toBeVisible();
    const before = await page.evaluate(() => scrollY);
    release();
    await expect(
      registration.locator(":scope > .reading-hall-canvas"),
    ).toBeAttached();
    await expect(registration).not.toHaveAttribute("data-hall-live", "");
    await expect(registration).not.toHaveAttribute("data-world-mounted", "");
    expect(await page.evaluate(() => scrollY)).toBe(before);
    await dialog.getByRole("button", { name: /Close dialog/ }).click();
    await expect(registration).toHaveAttribute("data-hall-live", "");
  } finally {
    release();
  }
});
