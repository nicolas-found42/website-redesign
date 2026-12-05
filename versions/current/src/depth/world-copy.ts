import { Mesh, MeshStandardMaterial, type Object3D } from "three";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { loadLettering } from "./solid-lettering";

export async function castRoomCopy(
  model: Object3D,
  copy: Readonly<Record<string, string>>,
  signal: AbortSignal,
) {
  const font = await loadLettering();
  signal.throwIfAborted();
  const ink = new MeshStandardMaterial({ color: 0x211b1e, roughness: 0.79 });
  const red = new MeshStandardMaterial({ color: 0x641f26, roughness: 0.85 });
  const casts: Array<Mesh<TextGeometry, MeshStandardMaterial>> = [];
  const registrations: Object3D[] = [];
  model.traverse((item) => {
    if (typeof item.userData.lettering === "string") registrations.push(item);
  });

  function advance(text: string, size: number) {
    let width = 0;
    for (const glyph of text)
      width += font.data.glyphs[glyph]?.ha || font.data.glyphs["?"]?.ha || 0;
    return (width / font.data.resolution) * size;
  }

  for (const item of registrations) {
    const key = item.userData.lettering as string;
    const text = copy[key];
    if (!text) continue;
    const width = Number(item.userData.lineWidth);
    const height = Number(item.userData.columnHeight);
    let size = Number(item.userData.typeSize);
    let lines: string[];
    do {
      lines = [];
      let line = "";
      for (const word of text.normalize("NFC").split(/\s+/)) {
        const added = line ? `${line} ${word}` : word;
        if (line && advance(added, size) > width) {
          lines.push(line);
          line = word;
        } else line = added;
      }
      if (line) lines.push(line);
      if (
        size * ((lines.length - 1) * 1.15 + 0.77) <= height &&
        lines.every((row) => advance(row, size) <= width)
      )
        break;
      size *= 0.94;
    } while (size > 0.11);

    for (const [index, line] of lines.entries()) {
      const shape = new TextGeometry(line, {
        font,
        size,
        depth: Math.min(0.032, size * 0.12),
        curveSegments: 5,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 1,
      });
      const word = new Mesh(
        shape,
        key === "label" || key === "workflow" ? red : ink,
      );
      word.position.y = -index * size * 1.15;
      item.add(word);
      casts.push(word);
    }
  }
  return () => {
    for (const cast of casts) {
      cast.removeFromParent();
      cast.geometry.dispose();
    }
    ink.dispose();
    red.dispose();
  };
}
