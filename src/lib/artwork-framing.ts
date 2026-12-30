import type { ArtworkFrameTreatment } from "@/types/media";

export type ArtworkOrientation = "portrait" | "square" | "landscape";

export type ArtworkAspectPreset =
  | "poster"
  | "square"
  | "landscape"
  | "hero"
  | "auto";

export interface ArtworkFraming {
  aspectClass: string;
  fitClass: "object-contain" | "object-cover";
  orientation: ArtworkOrientation;
}

function getPortraitAspectClass(frameTreatment: ArtworkFrameTreatment): string {
  switch (frameTreatment) {
    case "cel":
    case "manga":
      return "aspect-[7/10]";
    case "cinema":
    case "broadcast":
    case "book":
    case "game":
    case "editorial":
    default:
      return "aspect-[2/3]";
  }
}

export function resolveArtworkOrientation(
  frameTreatment: ArtworkFrameTreatment,
  widthPx?: number,
  heightPx?: number
): ArtworkOrientation {
  if (
    typeof widthPx === "number" &&
    typeof heightPx === "number" &&
    Number.isFinite(widthPx) &&
    Number.isFinite(heightPx) &&
    widthPx > 0 &&
    heightPx > 0
  ) {
    const ratio = widthPx / heightPx;
    if (ratio >= 1.18) return "landscape";
    if (ratio >= 0.88) return "square";
    return "portrait";
  }

  return frameTreatment === "vinyl" ? "square" : "portrait";
}

export function resolveArtworkFraming(params: {
  frameTreatment: ArtworkFrameTreatment;
  aspect: ArtworkAspectPreset;
  widthPx?: number;
  heightPx?: number;
}): ArtworkFraming {
  const { frameTreatment, aspect, widthPx, heightPx } = params;
  const orientation = resolveArtworkOrientation(frameTreatment, widthPx, heightPx);

  switch (aspect) {
    case "square":
      return {
        aspectClass: "aspect-square",
        fitClass: orientation === "square" ? "object-cover" : "object-contain",
        orientation,
      };
    case "landscape":
      return {
        aspectClass: "aspect-[16/10]",
        fitClass: orientation === "landscape" ? "object-cover" : "object-contain",
        orientation,
      };
    case "hero":
      return {
        aspectClass: "aspect-[2/3]",
        fitClass: "object-contain",
        orientation,
      };
    case "poster":
    case "auto":
    default: {
      if (orientation === "landscape") {
        return {
          aspectClass: "aspect-[16/10]",
          fitClass: "object-contain",
          orientation,
        };
      }
      if (orientation === "square") {
        return {
          aspectClass: "aspect-square",
          fitClass: "object-contain",
          orientation,
        };
      }
      return {
        aspectClass: getPortraitAspectClass(frameTreatment),
        fitClass: "object-contain",
        orientation,
      };
    }
  }
}
