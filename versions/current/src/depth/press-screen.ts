import {
  renderShot,
  type PressFrame,
  type PressInput,
  type PressOutput,
  type PressScreen,
} from "./press-frame";
import type { PressAsset } from "./press-view";
import { retainScenePainter } from "./scene-frame";

const OPEN_TIMEOUT = 12_000;
const FIRST_FRAME_TIMEOUT = 18_000;
const FRAME_TIMEOUT = 10_000;

async function openWorker(
  canvas: HTMLCanvasElement,
  asset: PressAsset,
  portrait: boolean,
  signal: AbortSignal,
  onLost: () => void,
  copy?: Readonly<Record<string, string>>,
): Promise<PressScreen> {
  const presentation = canvas.getContext("bitmaprenderer");
  if (!presentation)
    throw new Error("The browser has no scene frame presenter.");
  const worker = new Worker(
    new URL("./press-render.worker.ts", import.meta.url),
    { type: "module" },
  );
  let response: ((positions: PressFrame) => void) | undefined;
  let rejectFrame: ((error: Error) => void) | undefined;
  let deadline = 0;
  let finished = false;
  let opened = false;
  let presented = false;
  const send = (event: PressInput, transfers: Transferable[] = []) =>
    worker.postMessage(event, transfers);
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  const close = () => {
    if (finished) return;
    finished = true;
    clearTimeout(deadline);
    worker.terminate();
    const reason = new Error("The press screen stopped.");
    reject(reason);
    rejectFrame?.(reason);
  };
  signal.addEventListener("abort", close, { once: true });
  const unavailable = () => {
    close();
    if (opened) onLost();
  };
  worker.onerror = unavailable;
  worker.onmessage = (event: MessageEvent<PressOutput>) => {
    const result = event.data;
    switch (result.type) {
      case "opened":
        clearTimeout(deadline);
        opened = true;
        resolve();
        break;
      case "frame":
        clearTimeout(deadline);
        if (finished) {
          result.image.close();
          break;
        }
        try {
          if (
            canvas.width !== result.image.width ||
            canvas.height !== result.image.height
          ) {
            canvas.width = result.image.width;
            canvas.height = result.image.height;
          }
          presentation.transferFromImageBitmap(result.image);
        } catch {
          result.image.close();
          unavailable();
          break;
        }
        presented = true;
        response?.(result.positions);
        response = undefined;
        rejectFrame = undefined;
        break;
      case "lost":
        onLost();
        break;
      case "unavailable":
        unavailable();
        break;
    }
  };
  try {
    const target = new OffscreenCanvas(1, 1);
    send({ type: "open", asset, portrait, canvas: target, copy }, [target]);
    deadline = window.setTimeout(close, OPEN_TIMEOUT);
    await promise;
  } catch (error) {
    signal.removeEventListener("abort", close);
    clearTimeout(deadline);
    worker.terminate();
    throw error;
  }
  return {
    canvas,
    render(shot) {
      return new Promise((accept, fail) => {
        if (finished) {
          fail(new Error("The press screen stopped."));
          return;
        }
        response = accept;
        rejectFrame = fail;
        deadline = window.setTimeout(
          close,
          presented ? FRAME_TIMEOUT : FIRST_FRAME_TIMEOUT,
        );
        send({ type: "draw", shot });
      });
    },
    dispose: close,
  };
}

export async function openPressScreen(
  asset: PressAsset,
  portrait: boolean,
  signal: AbortSignal,
  onLost: () => void,
  copy?: Readonly<Record<string, string>>,
): Promise<PressScreen> {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    try {
      return await openWorker(canvas, asset, portrait, signal, onLost, copy);
    } catch {
      signal.throwIfAborted();
    }
  }
  const { preparePress } = await import("./press-view");
  const surface = document.createElement("canvas");
  surface.setAttribute("aria-hidden", "true");
  const view = await preparePress(asset, portrait, signal, surface, copy);
  surface.addEventListener("webglcontextlost", onLost, { once: true });
  return {
    canvas: surface,
    render: (shot) =>
      Promise.resolve().then(() => {
        const result = renderShot(view, shot);
        retainScenePainter(surface, () => renderShot(view, shot));
        return result;
      }),
    dispose: () => view.dispose(),
  };
}
