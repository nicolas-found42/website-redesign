import { renderShot, type PressInput, type PressOutput } from "./press-frame";
import { preparePress } from "./press-view";

let press: Awaited<ReturnType<typeof preparePress>> | undefined;
let surface: OffscreenCanvas | undefined;
const output = (event: PressOutput, transfer: Transferable[] = []) =>
  self.postMessage(event, { transfer });

async function receive(message: PressInput) {
  if (message.type === "open") {
    message.canvas.addEventListener("webglcontextlost", () =>
      output({ type: "lost" }),
    );
    press = await preparePress(
      message.asset,
      message.portrait,
      new AbortController().signal,
      message.canvas,
      message.copy,
    );
    surface = message.canvas;
    output({ type: "opened" });
  } else if (press && surface) {
    const positions = renderShot(press, message.shot);
    const image = surface.transferToImageBitmap();
    output({ type: "frame", positions, image }, [image]);
  }
}

self.addEventListener("message", (event: MessageEvent<PressInput>) => {
  void receive(event.data).catch(() => output({ type: "unavailable" }));
});
