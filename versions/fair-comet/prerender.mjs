/**
 * Gives each Current route its first scene frame and metadata. The browser
 * replaces the frame with the live scene after its renderer presents.
 */
import { createServer } from "vite";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { posix, resolve } from "node:path";

const escapeHtml = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

async function inlineStill(path) {
  const name = posix.basename(path);
  const file = new URL(`./first-frames/${name}`, import.meta.url);
  const frame = await readFile(file);
  return `url('data:image/webp;base64,${frame.toString("base64")}')`;
}

export default async function prerender({ slug, outDir }) {
  const base = `/website-redesign/${slug}/`;
  const server = await createServer({
    base,
    server: { middlewareMode: true },
    appType: "custom",
  });
  try {
    const { pageMeta, renderPage } =
      await server.ssrLoadModule("/src/pages.ts");
    const { renderHomepage } = await server.ssrLoadModule("/src/homepage.ts");
    const { scenePoster, sceneEntryPosters } = await server.ssrLoadModule(
      "/src/depth/scene-posters.ts",
    );
    const opening = scenePoster("opening", "");
    const hub = posix.normalize(`${base}../`);
    const template = await readFile(resolve(outDir, "index.html"), "utf8");
    for (const route of [...Object.keys(pageMeta), "404"]) {
      const missing = route === "404";
      const meta = missing
        ? {
            title: "Page not found | Found42",
            description: "This destination is not part of the Found42 preview.",
          }
        : pageMeta[route];
      const poster = missing ? opening : scenePoster("opening", route);
      if (!poster)
        throw new Error(`Missing entry scene for Current route "${route}"`);
      const [landscape, portrait] = await Promise.all([
        inlineStill(poster.landscape),
        inlineStill(poster.portrait),
      ]);
      const entry = template
        .replaceAll(opening.landscape, () => poster.landscape)
        .replaceAll(opening.portrait, () => poster.portrait)
        .replace(
          'data-entry-poses="{}"',
          () =>
            `data-entry-poses="${escapeHtml(JSON.stringify(sceneEntryPosters(route)))}" style="--entry-first-landscape:${landscape};--entry-first-portrait:${portrait}"`,
        )
        .replace(
          /(<a\s+data-entry-hub\s+href=")[^"]*/s,
          (_, before) => `${before}${hub}`,
        )
        .replace(
          /<title>.*?<\/title>/s,
          () => `<title>${escapeHtml(meta.title)}</title>`,
        )
        .replace(
          /(<meta\s+name="description"\s+content=")[^"]*/s,
          (_, before) => `${before}${escapeHtml(meta.description)}`,
        );
      const html = missing
        ? entry
            .replace(
              'data-current-entry="opening"',
              'data-current-entry="missing"',
            )
            .replace("The 3D site needs JavaScript", "Page not found")
            .replace(
              "Enable JavaScript and reload to open the site.",
              meta.description,
            )
        : entry.replace(
            '<div id="app"></div>',
            () =>
              `<div id="app">${route ? renderPage(route) : renderHomepage()}</div>`,
          );
      const dir = missing ? outDir : resolve(outDir, route);
      await mkdir(dir, { recursive: true });
      await writeFile(
        missing ? resolve(outDir, "404.html") : `${dir}/index.html`,
        html,
      );
    }
  } finally {
    await server.close();
  }
}
