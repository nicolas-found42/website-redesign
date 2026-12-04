import {
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Material,
} from "three";
import { FontLoader, type Font } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { sitePath } from "../paths";

type Line = { text: string; box: DOMRect; red: boolean };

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

/** Use the DOM's wraps and reading order as the registration marks for the type. */
function measureLines(title: HTMLElement): Line[] {
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const lines: Line[] = [];
  let node = walker.nextNode();
  while (node) {
    const red = Boolean(node.parentElement?.closest(".signal"));
    const value = node.nodeValue ?? "";
    for (const word of value.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const box = range.getBoundingClientRect();
      const line = lines.at(-1);
      if (line && Math.abs(line.box.top - box.top) < 1 && line.red === red) {
        line.text += ` ${word[0]}`;
        line.box.width = box.right - line.box.left;
      } else {
        lines.push({ text: word[0], box, red });
      }
    }
    node = walker.nextNode();
  }
  return lines;
}

export function buildLettering(
  title: HTMLElement,
  font: Font,
  frame: DOMRect,
  width: number,
  height: number,
  front: number,
) {
  const lettering = new Group();
  const ink = new MeshBasicMaterial({ color: 0x201a17, toneMapped: false });
  const signal = new MeshBasicMaterial({ color: 0x9d1418, toneMapped: false });
  const side = new MeshStandardMaterial({ color: 0x584234, roughness: 0.78 });
  for (const line of measureLines(title)) {
    const { box, text } = line;
    if (!box.width || !box.height) continue;
    const geometry = new TextGeometry(text, {
      font,
      size: 1,
      depth: 0.047,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 5,
    });
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (!bounds || bounds.max.x - bounds.min.x <= 0) {
      geometry.dispose();
      continue;
    }
    const glyphWidth = bounds.max.x - bounds.min.x;
    const glyphHeight = bounds.max.y - bounds.min.y;
    const spaceSize = parseFloat(getComputedStyle(title).fontSize);
    geometry.translate(-bounds.min.x, -bounds.min.y, 0);
    geometry.scale(
      ((box.width / frame.width) * width) / glyphWidth,
      (((spaceSize * 0.75) / frame.height) * height) / glyphHeight,
      1,
    );
    geometry.rotateX(-Math.PI / 2);
    const type = new Mesh(geometry, [line.red ? signal : ink, side]);
    type.position.set(
      ((box.left - frame.left) / frame.width) * width - width / 2,
      front,
      ((box.top - frame.top + box.height * 0.86) / frame.height) * height -
        height / 2,
    );
    type.castShadow = true;
    lettering.add(type);
  }
  const inks: Material[] = [ink, signal, side];
  return {
    lettering,
    dispose() {
      for (const face of lettering.children) {
        const object = face as Mesh<TextGeometry, Material[]>;
        object.geometry.dispose();
      }
      inks.forEach((material) => material.dispose());
    },
  };
}
