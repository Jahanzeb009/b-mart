import AsyncStorage from "@react-native-async-storage/async-storage";
import { File } from "expo-file-system";
import { Image, type ImageRef, type ImageSource } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

/**
 * Product photos are uploaded full size, and Android decodes cached photos one
 * at a time, so one huge photo holds up every card behind it. For each photo the
 * user scrolls to, a small copy is kept in the disk cache along with a blurred
 * preview (thumbhash) that can be painted before the photo is ready.
 */
type Entry = { hash?: string; thumb?: boolean };

const STORAGE_KEY = "@product_images_jpeg";
const MAX_ENTRIES = 1000;
/** Longest side in pixels; a card is about half a phone screen wide. */
const THUMB_SIZE = 540;
/** Wait for scrolling to calm down before doing any work. */
const IDLE_MS = 800;

const enabled = Platform.OS !== "web";
const entries = new Map<string, Entry>();
const queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let working = false;

const thumbKey = (url: string) => `thumb-jpeg-${THUMB_SIZE}:${url}`;

// Starts when the app loads, so it is normally ready before the first card.
const restored = enabled
  ? AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!saved) return;
        for (const [url, entry] of JSON.parse(saved) as [string, Entry][]) {
          if (!entries.has(url)) entries.set(url, entry);
        }
      })
      .catch(() => {})
  : Promise.resolve();

const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(processQueue, IDLE_MS);
};

/**
 * `writeToCacheAsync` stores an image as PNG, which is about eight times larger
 * and slower to open for photos, so it is given a JPEG file instead.
 */
const cacheAsJpeg = async (image: ImageRef, key: string) => {
  const context = ImageManipulator.manipulate(image);
  const rendered = await context.renderAsync();
  try {
    const { uri } = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.8,
    });
    try {
      await Image.writeToCacheAsync(uri, key);
    } finally {
      new File(uri).delete();
    }
  } finally {
    rendered.release();
    context.release();
  }
};

const makeEntry = async (url: string): Promise<Entry> => {
  // Comes from the disk cache if the card already loaded it.
  const small = await Image.loadAsync(
    { uri: url },
    { maxWidth: THUMB_SIZE, maxHeight: THUMB_SIZE },
  );
  try {
    const hash = await Image.generateThumbhashAsync(small);
    await cacheAsJpeg(small, thumbKey(url));
    return { hash, thumb: true };
  } finally {
    small.release();
  }
};

const processQueue = async () => {
  if (working) return;
  const url = queue.values().next().value;
  if (!url) return;

  working = true;
  queue.delete(url);
  try {
    await restored;
    if (!entries.has(url)) {
      entries.set(url, await makeEntry(url));
      if (!queue.size || entries.size % 20 === 0) await save();
    }
  } catch (e) {
    console.log("product image preview error -> ", e);
  } finally {
    working = false;
    // New cards coming in push this back, so it never competes with a scroll.
    if (queue.size) {
      clearTimeout(timer);
      timer = setTimeout(processQueue, 50);
    }
  }
};

const save = () =>
  AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([...entries].slice(-MAX_ENTRIES)),
  );

/** Source and blurred preview for a product photo at card size. */
export const getProductImage = (
  url: string,
): { source: ImageSource; placeholder?: ImageSource } => {
  const entry = entries.get(url);
  return {
    // If the small copy was evicted, the original is downloaded from `uri`.
    source: entry?.thumb ? { uri: url, cacheKey: thumbKey(url) } : { uri: url },
    placeholder: entry?.hash ? { thumbhash: entry.hash } : undefined,
  };
};

/** Call when a product card is on screen or about to be. */
export const rememberProductImage = (url: string) => {
  if (!enabled || entries.has(url)) return;
  queue.add(url);
  schedule();
};
