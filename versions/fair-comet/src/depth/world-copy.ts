import { Mesh, MeshStandardMaterial, type Object3D } from "three";
import type { Font } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { loadLettering } from "./solid-lettering";

const clearance = 0.04;
const lineSpacing = 1.15;
const minimumSize = 0.11;

export async function castRoomCopy(
  model: Object3D,
  copy: Readonly<Record<string, string>>,
  signal: AbortSignal,
) {
  const font = await loadLettering();
  signal.throwIfAborted();
  return mountRoomLettering(model, copy, font);
}

export function mountRoomLettering(
  model: Object3D,
  copy: Readonly<Record<string, string>>,
  font: Font,
) {
  const ink = new MeshStandardMaterial({ color: 0x211b1e, roughness: 0.79 });
  const red = new MeshStandardMaterial({ color: 0x641f26, roughness: 0.85 });
  const casts: Array<Mesh<TextGeometry, MeshStandardMaterial>> = [];
  const registrations: Object3D[] = [];
  model.traverse((item) => {
    if (typeof item.userData.lettering === "string") registrations.push(item);
  });
  const placed: { item: Object3D; right: number; inkTop: number }[] = [];

  function advance(text: string, size: number) {
    let width = 0;
    for (const glyph of text)
      width += font.data.glyphs[glyph]?.ha || font.data.glyphs["?"]?.ha || 0;
    return (width / font.data.resolution) * size;
  }

  function wrap(text: string, size: number, width: number) {
    const lines: string[] = [];
    let line = "";
    for (const word of text.normalize("NFC").split(/\s+/)) {
      const added = line ? `${line} ${word}` : word;
      if (line && advance(added, size) > width) {
        lines.push(line);
        line = word;
      } else line = added;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Fit from the bottom of each board up. Authored height is a per-slot cap,
  // so the actual ink of the next lower entry sets the additional clearance.
  registrations.sort((a, b) => a.position.y - b.position.y);
  for (const item of registrations) {
    const key = item.userData.lettering as string;
    const text = copy[key];
    if (!text) continue;
    const width = Number(item.userData.lineWidth);
    const height = Number(item.userData.columnHeight);
    const right = item.position.x + width;
    const inkFloor = Math.max(
      -Infinity,
      ...placed
        .filter(
          ({ item: lower, right: lowerRight }) =>
            lower.parent === item.parent &&
            Math.abs(lower.position.z - item.position.z) <= 0.01 &&
            lower.position.x < right &&
            lowerRight > item.position.x,
        )
        .map(({ inkTop }) => inkTop + clearance),
    );
    let size = Math.max(minimumSize, Number(item.userData.typeSize));
    let shapes: TextGeometry[];
    let inkTop: number;
    for (;;) {
      const lines = wrap(text, size, width);
      const tooTall = size * ((lines.length - 1) * lineSpacing + 0.77) > height;
      const tooWide = lines.some((line) => advance(line, size) > width);
      if (size > minimumSize && (tooTall || tooWide)) {
        size = Math.max(minimumSize, size * 0.94);
        continue;
      }
      let inkBottom = Infinity;
      inkTop = -Infinity;
      shapes = lines.map((line, index) => {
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
        shape.computeBoundingBox();
        const baseline = item.position.y - index * size * lineSpacing;
        inkBottom = Math.min(inkBottom, baseline + shape.boundingBox!.min.y);
        inkTop = Math.max(inkTop, baseline + shape.boundingBox!.max.y);
        return shape;
      });
      if (size === minimumSize || inkBottom >= inkFloor) break;
      shapes.forEach((shape) => shape.dispose());
      size = Math.max(minimumSize, size * 0.94);
    }
    placed.push({ item, right, inkTop });
    for (const [index, shape] of shapes.entries()) {
      const word = new Mesh(
        shape,
        key === "label" || key === "workflow" ? red : ink,
      );
      word.position.y = -index * size * lineSpacing;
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
