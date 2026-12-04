import { Group, InstancedMesh, Matrix4, MeshStandardMaterial } from "three";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { loadLettering } from "./solid-lettering";

const individual = new Intl.Segmenter(undefined, { granularity: "grapheme" });
type GlyphPose = {
  x: number;
  y: number;
  z: number;
  size: number;
  width: number;
};

export async function openProofType() {
  const font = await loadLettering();
  // The Latin subset has no arrow. Draw the stock navigation mark as a real die.
  font.data.glyphs["→"] = {
    ha: 790,
    x_min: 80,
    x_max: 710,
    o: "m 80 322 l 565 322 l 420 467 l 480 527 l 710 297 l 480 67 l 420 127 l 565 272 l 80 272 l 80 322",
  };
  const geometry = new Map<string, TextGeometry>();
  const ink = new MeshStandardMaterial({
    color: 0x222123,
    roughness: 0.75,
  });
  const red = new MeshStandardMaterial({ color: 0x742831, roughness: 0.73 });
  const matrix = new Matrix4();
  const range = document.createRange();
  const metrics = document.createElement("canvas").getContext("2d");
  if (!metrics) throw new Error("Font metrics unavailable.");

  function layOut(
    nodes: Iterable<HTMLElement>,
    frame: DOMRect,
    accents: string,
  ) {
    const glyphs = new Map<
      string,
      { glyph: string; accent: boolean; instances: GlyphPose[] }
    >();
    for (const element of nodes) {
      const style = getComputedStyle(element);
      const size = parseFloat(style.fontSize);
      metrics!.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const height = metrics!.measureText("Hp");
      const baseline =
        (height.fontBoundingBoxAscent - height.fontBoundingBoxDescent) / 2;
      const accent = element.matches(accents);
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        for (const { segment, index } of individual.segment(
          text.textContent ?? "",
        )) {
          if (!segment.trim()) continue;
          const glyph = font.data.glyphs[segment] ? segment : "?";
          const key = (accent ? "accent" : "ink") + glyph;
          let record = glyphs.get(key);
          if (!record) {
            record = { glyph, accent, instances: [] };
            glyphs.set(key, record);
          }
          range.setStart(text, index);
          range.setEnd(text, index + segment.length);
          const box = range.getBoundingClientRect();
          if (!box.width || !box.height) continue;
          record.instances.push({
            x: box.left - frame.left,
            y: frame.top - (box.top + box.height / 2 + baseline),
            z: 0.8,
            size,
            width:
              (box.width * font.data.resolution) / font.data.glyphs[glyph].ha,
          });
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
      for (const { glyph, accent, instances } of layOut(
        nodes,
        frame,
        accents,
      ).values()) {
        if (instances.length === 0) continue;
        let letter = geometry.get(glyph);
        if (!letter) {
          letter = new TextGeometry(glyph, {
            font,
            size: 1,
            depth: 0.08,
            curveSegments: 5,
            bevelEnabled: true,
            bevelThickness: 0.007,
            bevelSize: 0.006,
            bevelSegments: 1,
          });
          geometry.set(glyph, letter);
        }
        const casting = new InstancedMesh(
          letter,
          accent ? red : ink,
          instances.length,
        );
        for (const [index, pose] of instances.entries())
          casting.setMatrixAt(
            index,
            matrix
              .makeScale(pose.width, pose.size, pose.size)
              .setPosition(pose.x, pose.y, pose.z),
          );
        group.add(casting);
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
      for (const letter of geometry.values()) letter.dispose();
      ink.dispose();
      red.dispose();
    },
  };
}
