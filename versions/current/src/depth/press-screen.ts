import {
  renderShot,
  type PressFrame,
  type PressInput,
  type PressOutput,
  type PressScreen,
} from "./press-frame";

async function openWorker(
  canvas: HTMLCanvasElement,
  portrait: boolean,
  signal: AbortSignal,
  onLost: () => void,
): Promise<PressScreen> {
  const worker = new Worker(
    new URL("./press-render.worker.ts", import.meta.url),
    { type: "module" },
  );
  let response: ((positions: PressFrame) => void) | undefined;
  let rejectFrame: ((error: Error) => void) | undefined;
  const send = (event: PressInput, transfers: Transferable[] = []) =>
    worker.postMessage(event, transfers);
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  const close = () => {
    worker.terminate();
    const reason = new Error("The press screen stopped.");
    reject(reason);
    rejectFrame?.(reason);
  };
  signal.addEventListener("abort", close, { once: true });
  worker.onerror = close;
  worker.onmessage = (event: MessageEvent<PressOutput>) => {
    const result = event.data;
    switch (result.type) {
      case "opened":
        resolve();
        break;
      case "frame":
        response?.(result.positions);
        response = undefined;
        rejectFrame = undefined;
        break;
      case "lost":
        onLost();
        break;
      case "unavailable":
        close();
        break;
    }
  };
  try {
    const target = canvas.transferControlToOffscreen();
    send({ type: "open", portrait, canvas: target }, [target]);
    await promise;
  } catch (error) {
    worker.terminate();
    throw error;
  }
  return {
    canvas,
    render(shot) {
      return new Promise((accept, fail) => {
        response = accept;
        rejectFrame = fail;
        send({ type: "draw", shot });
      });
    },
    dispose: close,
  };
}

export async function openPressScreen(
  portrait: boolean,
  signal: AbortSignal,
  onLost: () => void,
): Promise<PressScreen> {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  if (
    typeof Worker !== "undefined" &&
    typeof canvas.transferControlToOffscreen === "function"
  ) {
    return openWorker(canvas, portrait, signal, onLost);
  }
  const { preparePress } = await import("./press-view");
  const view = await preparePress(portrait, signal, canvas);
  canvas.addEventListener("webglcontextlost", onLost, { once: true });
  return {
    canvas,
    render: (shot) => Promise.resolve(renderShot(view, shot)),
    dispose: () => view.dispose(),
  };
}
