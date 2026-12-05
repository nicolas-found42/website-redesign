import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sitePath } from "../paths";
import { prepareModel, releaseModel } from "./model-view";
import { openProofType } from "./proof-type";

export async function openCastFixture(
  name: "company-register" | "testimonial-carousel",
  signal: AbortSignal,
) {
  const [letters, model] = await Promise.allSettled([
    openProofType(),
    prepareModel(
      sitePath(`assets/3d/${name}.glb`),
      signal,
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    ),
  ]);
  if (letters.status === "rejected") {
    if (model.status === "fulfilled") releaseModel(model.value.scene);
    throw letters.reason;
  }
  if (model.status === "rejected") {
    letters.value.dispose();
    throw model.reason;
  }
  return { letters: letters.value, model: model.value };
}
