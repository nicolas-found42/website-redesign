import { Mesh, MeshBasicMaterial, MeshStandardMaterial } from "three";
import type { Object3D } from "three";

/**
 * The camera and scene lights can make a modeled route label too dark. Use
 * fixed colors on these labeled faces and the opening's red headline.
 * Keep the surrounding castings and hardware under the scene lights.
 */
export function styleModeledText(model: Object3D) {
  const brass = new MeshBasicMaterial({ color: 0xbda071, toneMapped: false });
  const lacquer = new MeshBasicMaterial({ color: 0x812e29, toneMapped: false });
  const ink = new MeshBasicMaterial({ color: 0x201918, toneMapped: false });
  const cream = new MeshBasicMaterial({ color: 0xffebca, toneMapped: false });
  const signal = new MeshBasicMaterial({ color: 0xffa38f, toneMapped: false });
  const signalPlate = new MeshBasicMaterial({
    color: 0x263238,
    toneMapped: false,
  });

  model.traverse((part) => {
    if (
      !(part instanceof Mesh) ||
      !(part.material instanceof MeshStandardMaterial)
    )
      return;
    if (part.name === "Beveled_feed_step") {
      part.material = signalPlate;
      return;
    }
    if (part.name === "Text_Automate_the_wor") {
      part.material = signal;
      // Raise the baseline to keep the full lettering on the step's dark face.
      part.position.y += 0.09;
      return;
    }
    if (
      typeof part.parent?.userData.actionId !== "string" &&
      part.parent?.parent?.userData.actionId !== "inquiry-contact"
    )
      return;
    const finish = part.material.name;
    if (
      /^(Cast_route_key|Table_latch|Resource_label|Dispatch_return_plate|Assembly_return_plate)/.test(
        part.name,
      )
    ) {
      part.material = finish === "Signal lacquer" ? lacquer : brass;
    } else if (
      part.name === "Spring-loaded_dispatch_latch" ||
      finish === "Oxblood contact latch"
    ) {
      part.material = lacquer;
    } else if (finish === "Cast lettering ink") {
      part.material = ink;
    } else if (
      finish === "Dry cream lettering" ||
      finish === "Neutral cotton receipt stock"
    ) {
      part.material = cream;
    }
  });
  return [brass, lacquer, ink, cream, signal, signalPlate];
}
