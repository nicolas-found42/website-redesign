import { test, expect, type Page } from "@playwright/test";

async function openCaptureFixture(page: Page) {
  const path = "/review-capture-fixture";
  await page.route(`**${path}`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="en"><title>Capture fixture</title><body style="min-height:200vh"></body></html>',
    }),
  );
  await page.goto(path);
}

for (const change of ["offscreen", "detached", "scroll"] as const) {
  test(`capture refuses a target that becomes ${change} while waiting for frames`, async ({
    page,
  }) => {
    await openCaptureFixture(page);
    const result = await page.evaluate(async (change) => {
      const modulePath = "/shared/review/screenshot.ts";
      const { reviewTabCapture } = await import(modulePath);
      const canvas = document.createElement("canvas");
      const stream = canvas.captureStream();
      const track = stream.getVideoTracks()[0];
      let handle = "";
      Object.defineProperty(navigator.mediaDevices, "setCaptureHandleConfig", {
        configurable: true,
        value: (config: { handle: string }) => {
          handle = config.handle;
        },
      });
      Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", {
        configurable: true,
        value: async () => stream,
      });
      Object.defineProperty(track, "getSettings", {
        value: () => ({ displaySurface: "browser" }),
      });
      Object.defineProperty(track, "getCaptureHandle", {
        value: () => ({ handle }),
      });
      HTMLVideoElement.prototype.play = async () => {};
      const selected = document.createElement("div");
      selected.style.cssText =
        "position:fixed;top:100px;left:100px;width:100px;height:100px";
      document.body.append(selected);
      let frames = 0;
      HTMLVideoElement.prototype.requestVideoFrameCallback = (callback) => {
        queueMicrotask(() => {
          if (++frames === 2) {
            if (change === "offscreen") selected.style.top = "-200px";
            if (change === "detached") selected.remove();
            if (change === "scroll")
              window.scrollTo({ top: 200, behavior: "instant" });
          }
          callback(0, {} as VideoFrameCallbackMetadata);
        });
        return frames;
      };
      const visibility: boolean[] = [];
      let message = "";
      try {
        await reviewTabCapture().capture(selected, (hidden: boolean) =>
          visibility.push(hidden),
        );
      } catch (error) {
        message = (error as Error).message;
      }
      return { message, visibility, state: track.readyState };
    }, change);
    expect(result.message).toContain("try again");
    expect(result.visibility).toEqual([true, false]);
    expect(result.state).toBe("ended");
  });
}

test("capture waits for the hidden page to paint before consuming queued video frames", async ({
  page,
}) => {
  await openCaptureFixture(page);
  const result = await page.evaluate(async () => {
    const modulePath = "/shared/review/screenshot.ts";
    const { reviewTabCapture } = await import(modulePath);
    const stream = document.createElement("canvas").captureStream();
    const track = stream.getVideoTracks()[0];
    let handle = "";
    Object.defineProperty(navigator.mediaDevices, "setCaptureHandleConfig", {
      configurable: true,
      value: (config: { handle: string }) => {
        handle = config.handle;
      },
    });
    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", {
      configurable: true,
      value: async () => stream,
    });
    Object.defineProperty(track, "getSettings", {
      value: () => ({ displaySurface: "browser" }),
    });
    Object.defineProperty(track, "getCaptureHandle", {
      value: () => ({ handle }),
    });
    HTMLVideoElement.prototype.play = async () => {};
    const selected = document.createElement("div");
    selected.style.cssText =
      "position:fixed;top:100px;left:100px;width:100px;height:100px";
    document.body.append(selected);
    let paints = 0;
    let frames = 0;
    const paintsAtFrame: number[] = [];
    // Native callbacks can deliver already queued frames before the page paints.
    HTMLVideoElement.prototype.requestVideoFrameCallback = (callback) => {
      queueMicrotask(() => {
        paintsAtFrame.push(paints);
        // Stop before encoding: this probe measures ordering at the capture seam.
        if (++frames === 2) selected.remove();
        callback(0, {} as VideoFrameCallbackMetadata);
      });
      return frames;
    };
    try {
      await reviewTabCapture().capture(selected, (hidden: boolean) => {
        if (hidden)
          requestAnimationFrame(() => {
            paints++;
            requestAnimationFrame(() => {
              paints++;
            });
          });
      });
    } catch {
      // Detaching the target intentionally exercises cleanup after the probe.
    }
    return { paintsAtFrame, state: track.readyState };
  });
  expect(result.paintsAtFrame).toEqual([2, 2]);
  expect(result.state).toBe("ended");
});
