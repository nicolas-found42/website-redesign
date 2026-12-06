import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type ExtrudeGeometry,
} from "three";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { loadLettering } from "./solid-lettering";
import { FontLoader, type Font } from "three/addons/loaders/FontLoader.js";
import { sitePath } from "../paths";
import { castNativeLettering } from "./native-lettering";

const individual = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const words = new Intl.Segmenter(undefined, { granularity: "word" });
type GlyphPose = {
  x: number;
  y: number;
  z: number;
  size: number;
  width: number;
};

export async function openProofType(fixedAccentColor?: number) {
  const [display, running] = await Promise.all([
    loadLettering(),
    new FontLoader()
      .loadAsync(sitePath("assets/3d/chivo-reading.json"))
      .catch(() => undefined),
  ]);
  // The Latin subset has no arrow. Draw the stock navigation mark as a real die.
  const arrow = {
    ha: 790,
    x_min: 80,
    x_max: 710,
    o: "m 80 322 l 565 322 l 420 467 l 480 527 l 710 297 l 480 67 l 420 127 l 565 272 l 80 272 l 80 322",
  };
  display.data.glyphs["→"] = arrow;
  if (running) running.data.glyphs["→"] = arrow;
  const dies = new Map<
    string,
    { geometry: ExtrudeGeometry; advance: number }
  >();
  const ink = new MeshStandardMaterial({
    color: 0x222123,
    roughness: 0.75,
  });
  const red =
    fixedAccentColor === undefined
      ? new MeshStandardMaterial({ color: 0x742831, roughness: 0.73 })
      : new MeshBasicMaterial({ color: fixedAccentColor, toneMapped: false });
  const matrix = new Matrix4();
  const range = document.createRange();
  const metrics = document.createElement("canvas").getContext("2d");
  if (!metrics) throw new Error("Font metrics unavailable.");

  function die(value: string, style: CSSStyleDeclaration, font: Font) {
    const glyph = value.normalize("NFC");
    const outline = font.data.glyphs[glyph];
    const key = outline
      ? `${font === running ? "reading" : "display"} ${glyph}`
      : `${style.fontStyle} ${style.fontWeight} ${style.fontFamily} ${style.direction} ${glyph}`;
    const previous = dies.get(key);
    if (previous) return previous;
    const result = outline
      ? {
          geometry: new TextGeometry(glyph, {
            font,
            size: 1,
            depth: 0.08,
            curveSegments: 5,
            bevelEnabled: true,
            bevelThickness: 0.007,
            bevelSize: 0.006,
            bevelSegments: 1,
          }),
          advance: outline.ha / font.data.resolution,
        }
      : castNativeLettering(glyph, style);
    if (result) dies.set(key, result);
    return result;
  }

  function layOut(
    nodes: Iterable<HTMLElement>,
    frame: DOMRect,
    accents: string,
  ) {
    const glyphs = new Map<
      ExtrudeGeometry,
      { ink: GlyphPose[]; accent: GlyphPose[] }
    >();
    for (const element of nodes) {
      const style = getComputedStyle(element);
      const font =
        running && Number(style.fontWeight) < 650 ? running : display;
      const size = parseFloat(style.fontSize);
      metrics!.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const height = metrics!.measureText("Hp");
      const baseline =
        (height.fontBoundingBoxAscent - height.fontBoundingBoxDescent) / 2;
      const ink = element.matches(accents) ? "accent" : "ink";
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        function place(segment: string, index: number) {
          if (!segment.trim() || !text) return;
          range.setStart(text, index);
          range.setEnd(text, index + segment.length);
          const box = range.getBoundingClientRect();
          if (!box.width || !box.height) return;
          const letter = die(segment, style, font);
          if (!letter?.advance) return;
          let record = glyphs.get(letter.geometry);
          if (!record) {
            record = { ink: [], accent: [] };
            glyphs.set(letter.geometry, record);
          }
          record[ink].push({
            x: box.left - frame.left,
            y: frame.top - (box.top + box.height / 2 + baseline),
            z: 0.8,
            size,
            width: box.width / letter.advance,
          });
        }
        for (const word of words.segment(text.textContent ?? "")) {
          const glyphs = [...individual.segment(word.segment)];
          const needsNative = glyphs.some(
            ({ segment }) =>
              segment.trim() && !font.data.glyphs[segment.normalize("NFC")],
          );
          if (word.isWordLike && needsNative && glyphs.length > 1) {
            range.setStart(text, word.index);
            range.setEnd(text, word.index + word.segment.length);
            if (range.getClientRects().length === 1) {
              place(word.segment, word.index);
              continue;
            }
          }
          for (const fragment of glyphs)
            place(fragment.segment, word.index + fragment.index);
        }
      }
    }
    return glyphs;
  }

  return {
    make(
      nodes: Iterable<HTMLElement>,
      frame: DOMRect,
      accents = "a, .service-label",
    ) {
      const group = new Group();
      for (const [letter, poses] of layOut(nodes, frame, accents)) {
        for (const [material, instances] of [
          [ink, poses.ink],
          [red, poses.accent],
        ] as const) {
          if (!instances.length) continue;
          const casting = new InstancedMesh(letter, material, instances.length);
          for (const [index, pose] of instances.entries())
            casting.setMatrixAt(
              index,
              matrix
                .makeScale(pose.width, pose.size, pose.size)
                .setPosition(pose.x, pose.y, pose.z),
            );
          group.add(casting);
        }
      }
      return {
        group,
        dispose() {
          for (const child of group.children)
            if (child instanceof InstancedMesh) child.dispose();
          group.clear();
        },
      };
    },
    dispose() {
      for (const letter of dies.values()) letter.geometry.dispose();
      ink.dispose();
      red.dispose();
    },
  };
}
