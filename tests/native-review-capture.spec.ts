import { test, expect } from "@playwright/test";
import { audienceHeading, showReviewTarget } from "./review-scene";

const nativeCapture = Boolean(
  process.platform === "linux" &&
  process.env.GITHUB_ACTIONS === "true" &&
  process.env.DISPLAY,
);
test.use({
  headless: !nativeCapture,
  launchOptions: nativeCapture
    ? {
        args: [
          "--auto-accept-this-tab-capture",
          "--enable-usermedia-screen-capturing",
        ],
      }
    : {},
});

test.describe("native tab screenshot", () => {
  // eslint-disable-next-line playwright/no-skipped-test -- Native tab capture needs the hosted virtual display.
  test.skip(
    !nativeCapture,
    "Native capture runs on the hosted CI virtual display.",
  );
  test("captures genuine tab pixels with the target visible and controls excluded", async ({
    page,
  }) => {
    await page.goto("/?review");
    const heading = page.locator(audienceHeading);
    await showReviewTarget(page, heading);
    // A visible marker lets the genuine capture prove selected-target context.
    await heading.evaluate((element) => {
      (element as HTMLElement).style.backgroundColor = "rgb(255, 0, 0)";
      (element as HTMLElement).style.padding = "24px";
      (element as HTMLElement).style.position = "relative";
      (element as HTMLElement).style.zIndex = "4";
    });
    await page.getByRole("button", { name: "Add feedback" }).click();
    await heading.click();
    const form = page.getByRole("dialog");
    await form.evaluate((element) => {
      const marker = document.createElement("div");
      marker.dataset.captureControlMarker = "";
      marker.style.cssText =
        "position:fixed;left:16px;top:16px;width:48px;height:48px;background:rgb(0,255,0);pointer-events:none;z-index:99999";
      element.append(marker);
    });
    await expect(form.locator("[data-capture-control-marker]")).toBeVisible();
    const bounds = (await heading.boundingBox())!;
    await form.getByRole("button", { name: "Capture this tab" }).click();
    await expect(form.getByRole("status")).toContainText("Screenshot ready", {
      timeout: 10000,
    });
    await expect(
      form.getByRole("img", { name: /Screenshot of Heading/ }),
    ).toBeVisible();
    await form.getByLabel("Change it to").fill("Native screenshot feedback.");
    await form.getByLabel("Your name").fill("Capture test reviewer");
    await form
      .getByLabel("Why?", { exact: true })
      .fill("Preserve the reviewed layout.");
    await form.getByRole("radio", { name: "Must change" }).check();
    await form.getByRole("button", { name: "Save feedback" }).click();
    const image = (
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("found42-review:feedback:current")!),
      )
    ).items[0].screenshot;
    expect(image.source).toBe("tab");
    expect(image.width).toBeGreaterThan(300);
    await test.info().attach("native-review-tab.png", {
      body: Buffer.from(image.dataUrl.split(",")[1], "base64"),
      contentType: "image/png",
    });
    const pixel = await page.evaluate(
      async ({ image, bounds }) => {
        const img = new Image();
        img.src = image.dataUrl;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(img, 0, 0);
        const x = Math.floor(((bounds.x + 12) * img.width) / innerWidth);
        const y = Math.floor(((bounds.y + 12) * img.height) / innerHeight);
        const controlX = Math.floor((32 * img.width) / innerWidth);
        const controlY = Math.floor((32 * img.height) / innerHeight);
        return {
          coordinates: {
            target: { x, y },
            control: { x: controlX, y: controlY },
          },
          viewport: { width: innerWidth, height: innerHeight },
          image: { width: img.width, height: img.height },
          target: [...context.getImageData(x, y, 1, 1).data],
          control: [...context.getImageData(controlX, controlY, 1, 1).data],
        };
      },
      { image, bounds },
    );
    await test.info().attach("native-capture-samples.json", {
      body: JSON.stringify({ bounds, ...pixel }, null, 2),
      contentType: "application/json",
    });
    // Native video colour conversion and chroma subsampling can shift individual channels.
    expect(pixel.target[0]).toBeGreaterThan(250);
    expect(pixel.target[1]).toBeLessThan(40);
    expect(pixel.target[2]).toBeLessThan(40);
    expect(pixel.target[3]).toBe(255);
    // The bright green marker belongs to the hidden review controls, not the page.
    expect(
      pixel.control[1] - Math.max(pixel.control[0], pixel.control[2]),
    ).toBeLessThan(100);
    const preview = await page.context().newPage();
    await preview.goto(image.dataUrl);
    await expect(preview.locator("img")).toBeVisible();
  });
});
