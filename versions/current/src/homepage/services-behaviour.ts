import { mountWorkshopFloor } from "../depth/workshop-floor";
import type { MotionPreference } from "../motion-preference";
import { mountReadingSequence } from "./reading-sequence";

export function mountServices(
  root: ParentNode,
  {
    motionPreference,
    review,
  }: { motionPreference: MotionPreference; review: boolean },
) {
  const section = root.querySelector<HTMLElement>("#services");
  const aside = section?.querySelector<HTMLElement>(".services-aside");
  if (!section || !aside) return () => {};

  const read = () =>
    mountReadingSequence({
      section,
      aside,
      articles: [
        ...section.querySelectorAll<HTMLElement>("[data-service-article]"),
      ],
      choices: [
        ...section.querySelectorAll<HTMLButtonElement>("button[data-service]"),
      ],
      railProperty: "--services-rail",
      motionPreference,
    });

  let disposeReading: (() => void) | undefined = read();
  if (review) return disposeReading;
  const disposeFloor = mountWorkshopFloor(
    section,
    motionPreference,
    (active) => {
      if (active) {
        disposeReading?.();
        disposeReading = undefined;
      } else {
        disposeReading ??= read();
      }
    },
  );
  return () => {
    disposeFloor();
    disposeReading?.();
  };
}
