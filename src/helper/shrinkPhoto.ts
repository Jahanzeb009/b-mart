import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/** Longest side in pixels; keep in step with `scripts/shrink-photos.mjs`. */
const MAX_SIZE = 1600;

/**
 * Makes a picked photo small enough to upload, as a base64 JPEG data URL.
 * `loadAsync` never enlarges, and doesn't open a huge photo at its full size.
 */
export const shrinkPhoto = async (uri: string) => {
  const small = await Image.loadAsync(
    { uri },
    { maxWidth: MAX_SIZE, maxHeight: MAX_SIZE },
  );
  const context = ImageManipulator.manipulate(small);
  try {
    const rendered = await context.renderAsync();
    try {
      const { base64 } = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.8,
        base64: true,
      });
      return `data:image/jpeg;base64,${base64}`;
    } finally {
      rendered.release();
    }
  } finally {
    context.release();
    small.release();
  }
};
