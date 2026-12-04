import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { sitePath } from "../paths";

export async function loadLettering() {
  const font = await new FontLoader().loadAsync(
    sitePath("assets/3d/space-grotesk-outline.json"),
  );
  if (!font.data?.glyphs?.["?"] || !(font.data.resolution > 0)) {
    throw new Error(
      "The display outline lacks its fallback glyph or resolution.",
    );
  }
  return font;
}
