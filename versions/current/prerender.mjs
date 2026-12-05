/**
 * Emits a metadata-bearing entry shell for each Current route. The browser
 * mounts the experience when its module is available.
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

export default async function prerender({ slug, outDir }) {
  const base = `/website-redesign/${slug}/`;
  const server = await createServer({
    base,
    server: { middlewareMode: true },
    appType: "custom",
  });
  try {
    const { pageMeta } = await server.ssrLoadModule("/src/pages.ts");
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
      const entry = template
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
        : entry;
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
