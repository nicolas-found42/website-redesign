import { renderShot, type PressInput, type PressOutput } from "./press-frame";
import { preparePress } from "./press-view";

let press: Awaited<ReturnType<typeof preparePress>> | undefined;
const output = (event: PressOutput) => self.postMessage(event);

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
    );
    output({ type: "opened" });
  } else if (press) {
    output({ type: "frame", positions: renderShot(press, message.shot) });
  }
}

self.addEventListener("message", (event: MessageEvent<PressInput>) => {
  void receive(event.data).catch(() => output({ type: "unavailable" }));
});
