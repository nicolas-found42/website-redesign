import {
  CanvasTexture,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";

/** Press the actual portrait into a shallow photographic relief. */
export async function openPortraitRelief(
  source: HTMLImageElement,
  signal: AbortSignal,
  logo = false,
) {
  await source.decode();
  signal.throwIfAborted();
  const resolution = logo ? 40 : 128;
  const photo = document.createElement("canvas");
  photo.width = photo.height = resolution;
  const ink = photo.getContext("2d", { willReadFrequently: true });
  if (!ink) return;
  ink.drawImage(source, 0, 0, resolution, resolution);
  const pixels = ink.getImageData(0, 0, resolution, resolution).data;
  const face = new PlaneGeometry(1, 1, resolution - 1, resolution - 1);
  const points = face.getAttribute("position");
  function luminance(x: number, y: number) {
    const place =
      (Math.min(resolution - 1, Math.max(0, y)) * resolution +
        Math.min(resolution - 1, Math.max(0, x))) *
      4;
    return (
      (pixels[place] * 0.25 +
        pixels[place + 1] * 0.6 +
        pixels[place + 2] * 0.15) /
      255
    );
  }
  for (let i = 0; i < points.count; i++) {
    const x = i % resolution;
    const y = Math.floor(i / resolution);
    const average =
      (luminance(x, y) * 3 +
        luminance(x - 1, y) +
        luminance(x + 1, y) +
        luminance(x, y - 1) +
        luminance(x, y + 1)) /
      7;
    const broadFace = Math.max(
      0,
      1 -
        ((x / resolution - 0.52) / 0.59) ** 2 -
        ((y / resolution - 0.47) / 0.67) ** 2,
    );
    const edges = Math.min(
      1,
      y / 12,
      x / 12,
      (resolution - 1 - y) / 12,
      (resolution - 1 - x) / 12,
    );
    points.setZ(i, (0.039 * average + 0.026 * broadFace) * edges);
  }
  face.computeVertexNormals();
  // Sample the relief separately so fine marks keep their original contours.
  const artwork = logo ? document.createElement("canvas") : photo;
  if (logo) {
    const scale = Math.min(
      1,
      256 / Math.max(source.naturalWidth, source.naturalHeight),
    );
    artwork.width = Math.max(1, Math.round(source.naturalWidth * scale));
    artwork.height = Math.max(1, Math.round(source.naturalHeight * scale));
    artwork
      .getContext("2d")
      ?.drawImage(source, 0, 0, artwork.width, artwork.height);
  }
  const printed = new CanvasTexture(artwork);
  printed.colorSpace = SRGBColorSpace;
  printed.magFilter = LinearFilter;
  const surface = logo
    ? new MeshBasicMaterial({
        map: printed,
        transparent: true,
        toneMapped: false,
      })
    : new MeshStandardMaterial({ map: printed, roughness: 0.88 });
  const figure = new Mesh(face, surface);
  figure.castShadow = true;
  figure.receiveShadow = true;
  return {
    figure,
    dispose() {
      figure.removeFromParent();
      face.dispose();
      printed.dispose();
      surface.dispose();
    },
  };
}
