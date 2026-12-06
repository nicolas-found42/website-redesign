import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  fullyParallel: !process.env.CI,
  workers: 2,
  // Hosted workers can take longer to paint a software-rendered 3D room.
  // Keep the assertions and explicit per-test clocks intact.
  ...(process.env.CI ? { timeout: 60_000, expect: { timeout: 15_000 } } : {}),
  reporter: process.env.CI
    ? [
        ...(process.env.PW_BALANCED_SHARDS
          ? [["./scripts/balance-ci-shards.mjs"] as [string]]
          : []),
        ["dot"],
        ["html", { open: "never" }],
        ["json", { outputFile: "playwright-timings/results.json" }],
      ]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace:
      process.env.CI || process.env.PW_TRACE === "on"
        ? "retain-on-failure"
        : "off",
    screenshot: "only-on-failure",
    // Avoid recording video on every run; keep failure screenshots in every mode.
    video: "off",
  },
  webServer: [
    {
      command: "npm run dev -- --port 4173",
      env: {
        VITE_REVIEW_SUBMISSION_URL: "https://review-submission.test/submit",
      },
      url: "http://127.0.0.1:4173",
      reuseExistingServer: false,
    },
    {
      command: process.env.PW_PREBUILT_DIST
        ? "npm run preview:pages"
        : "npm run build && npm run preview:pages",
      url: "http://127.0.0.1:4179/website-redesign/",
      env: {
        VITE_REVIEW_SUBMISSION_URL: "https://review-submission.test/submit",
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
  projects: [
    // Rendering assertions cross the homepage module's own interface and need no
    // engine, so they run once instead of once per browser.
    {
      name: "unit",
      ...(process.env.PW_BALANCED_SHARDS ? { workers: 1 } : {}),
      testMatch: /(?:render|submission-service|versions)\.spec\.ts/,
    },
    // The one-scene flights run on Chromium only: software-rendered 3D across
    // three engines starves the other specs, and the version contract still
    // opens that scene on every engine.
    ...["chromium", "firefox", "webkit"].map((name) => ({
      name,
      ...(process.env.PW_BALANCED_SHARDS ? { workers: 1 } : {}),
      testIgnore:
        name === "chromium"
          ? /(?:render|submission-service|versions)\.spec\.ts/
          : /(?:render|submission-service|versions|review-capture|one-scene)\.spec\.ts/,
      use: { browserName: name },
    })),
  ],
});
