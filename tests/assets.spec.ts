import { test, expect } from "@playwright/test";
import { waitForRoom } from "./immersive-room";

test("homepage renders using local assets without contacting an external content host", async ({
  baseURL,
  page,
  browserName,
}) => {
  // Exercise two live rooms and their independent image decoding.
  test.setTimeout(90_000);
  // eslint-disable-next-line playwright/no-skipped-test -- This checks the active WebGL rooms loading image bytes.
  test.skip(
    browserName !== "chromium",
    "Checks the live company and founder rooms.",
  );
  const siteOrigin = new URL("/", baseURL).origin;
  const externalRequests: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== siteOrigin) {
      externalRequests.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/#companies");
  await waitForRoom(page, "#companies");
  const organizations = page.getByRole("region", {
    name: "Teams we have worked with",
  });
  const marks = organizations.getByRole("img");
  await expect(marks).toHaveCount(15);
  await expect
    .poll(
      () =>
        marks.evaluateAll((images) =>
          images.flatMap((image) =>
            image instanceof HTMLImageElement &&
            image.complete &&
            image.naturalWidth > 0 &&
            new URL(image.currentSrc).origin === location.origin &&
            new URL(image.currentSrc).pathname.startsWith("/assets/logos/")
              ? []
              : [image.getAttribute("src")],
          ),
        ),
      { timeout: 20_000 },
    )
    .toEqual([]);
  await page
    .getByRole("combobox", { name: "Choose a room" })
    .selectOption("founder-resources");
  const founder = await waitForRoom(page, "#founder-resources");
  const portrait = founder.getByRole("img", {
    name: "Richard Achée, Founder and CEO of Found42",
  });
  await expect
    .poll(
      () =>
        portrait.evaluate(
          (image: HTMLImageElement) =>
            image.complete &&
            image.naturalWidth > 0 &&
            new URL(image.currentSrc).origin === location.origin &&
            new URL(image.currentSrc).pathname === "/assets/richard-achee.png",
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
  expect(externalRequests).toEqual([]);
  expect(errors).toEqual([]);
});
