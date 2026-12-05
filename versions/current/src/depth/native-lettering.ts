import { contours } from "d3-contour";
import { ExtrudeGeometry, Path, Shape } from "three";

export function castNativeLettering(text: string, style: CSSStyleDeclaration) {
  const canvas = document.createElement("canvas");
  const mask = canvas.getContext("2d", { willReadFrequently: true });
  if (!mask) return;
  const size = 112;
  const font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
  mask.font = font;
  mask.textAlign = "left";
  mask.direction = style.direction === "rtl" ? "rtl" : "ltr";
  const metrics = mask.measureText(text);
  if (metrics.width <= 0) return;
  // Leave margins for marks above the baseline, descenders and italic overhang.
  const left = Math.ceil(Math.max(0, metrics.actualBoundingBoxLeft)) + 3;
  const baseline = Math.ceil(metrics.actualBoundingBoxAscent) + 3;
  canvas.width =
    Math.ceil(Math.max(metrics.width, metrics.actualBoundingBoxRight)) +
    left +
    3;
  canvas.height = Math.max(
    1,
    baseline + Math.ceil(metrics.actualBoundingBoxDescent) + 3,
  );
  mask.font = font;
  mask.textAlign = "left";
  mask.direction = style.direction === "rtl" ? "rtl" : "ltr";
  mask.fillText(text, left, baseline);

  const { width, height } = canvas;
  const pixels = mask.getImageData(0, 0, width, height).data;
  const opacity = Array.from(
    { length: width * height },
    (_, index) => pixels[index * 4 + 3],
  );
  let saturated = 0;
  let covered = 0;
  let bright = 0;
  const incised = opacity.map((alpha, index) => {
    const red = pixels[index * 4];
    const green = pixels[index * 4 + 1];
    const blue = pixels[index * 4 + 2];
    const lit = 0.2126 * red + 0.7152 * green + 0.0722 * blue >= 78;
    if (alpha > 127) {
      covered++;
      if (lit) bright++;
      if (Math.max(red, green, blue) - Math.min(red, green, blue) >= 28)
        saturated++;
    }
    return lit ? alpha : 0;
  });
  // Cut dark die details into a color glyph so eyes and marks remain legible.
  const relief =
    saturated > covered * 0.22 && bright >= covered * 0.38 ? incised : opacity;
  const shapes = contours()
    .size([width, height])
    .contour(relief, 127.5).coordinates;
  function curve(path: Path, ring: number[][]) {
    ring.forEach(([x, y], index) => {
      const u = (x - left) / size;
      const v = (baseline - y) / size;
      if (index === 0) path.moveTo(u, v);
      else path.lineTo(u, v);
    });
    path.closePath();
    return path;
  }

  if (!shapes.length) return;
  const geometry = new ExtrudeGeometry(
    shapes.map(([outline, ...holes]) => {
      const shape = new Shape();
      curve(shape, outline);
      shape.holes = holes.map((hole) => curve(new Path(), hole));
      return shape;
    }),
    { depth: 0.08, bevelEnabled: false, curveSegments: 1 },
  );
  return { geometry, advance: metrics.width / size };
}
