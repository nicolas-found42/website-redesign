import type {
  preparePress,
  PressAsset,
  PressDimensions,
  PressKey,
} from "./press-view";

export type PressShot = {
  frame: PressDimensions;
  progress: number;
  keys: string[];
  directory?: number;
};
export type PressFrame = Record<string, PressKey | undefined>;

export type PressScreen = {
  canvas: HTMLCanvasElement;
  render(shot: PressShot): Promise<PressFrame>;
  dispose(): void;
};

export type PressInput =
  | {
      type: "open";
      asset: PressAsset;
      canvas: OffscreenCanvas;
      portrait: boolean;
      copy?: Readonly<Record<string, string>>;
    }
  | { type: "draw"; shot: PressShot };

export type PressOutput =
  | { type: "opened" }
  | { type: "frame"; positions: PressFrame; image: ImageBitmap }
  | { type: "lost" }
  | { type: "unavailable" };

export function renderShot(
  press: Awaited<ReturnType<typeof preparePress>>,
  { frame, progress, keys, directory }: PressShot,
) {
  press.resize(frame);
  press.draw(progress, directory);
  const taps: PressFrame = {};
  for (const key of keys) taps[key] = press.locate(key);
  return taps;
}
