import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import { Image, type ImageSource } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

/**
 * Every product photo is kept on the phone, so lists never wait for the network.
 * They are all downloaded once after login (`app/download-photos.tsx`); after
 * that Home only fetches new or replaced ones. A replaced photo has a new URL,
 * so the URL alone tells whether the phone already has it.
 *
 * Not on web, where the browser caches photos itself.
 */
type Product = {
  image?: string | null;
  extra_attachments?: { image?: string }[] | Record<string, string>[] | null;
};

const enabled = Platform.OS !== "web";
const READY_KEY = "@product_photos_ready";
/** Longest side of the card copy; a card is about half a phone screen wide. */
const CARD_SIZE = 540;
const CARD = "card-";
/** Unfinished files, so a download cut short is never taken for a photo. */
const TEMP = "temp-";
const PARALLEL = 4;

/** Names of the files on the phone, read once so that cards can look them up. */
const saved = new Set<string>();
/** Photos the server no longer has. Trying again would not help. */
const gone = new Set<string>();
const running = new Map<string, Promise<boolean>>();

const folder = () => new Directory(Paths.cache, "product_photos");

const nameOf = (url: string) =>
  (url.split("/product_images/").pop() ?? url).replace(/[^\w.-]/g, "_");

if (enabled) {
  try {
    folder().create({ intermediates: true, idempotent: true });
    for (const item of folder().list()) {
      if (item.name.startsWith(TEMP)) item.delete();
      else saved.add(item.name);
    }
  } catch (e) {
    console.log("product photos folder error -> ", e);
  }
}

const localUri = (name: string) =>
  saved.has(name) ? new File(folder(), name).uri : undefined;

/** Photo for a product card: the small copy if the phone has it. */
export const getCardImage = (url: string): ImageSource => {
  const name = nameOf(url);
  return { uri: localUri(CARD + name) ?? localUri(name) ?? url };
};

/** Full photo, from the phone if it is there. */
export const getFullImage = (url: string) => localUri(nameOf(url)) ?? url;

/** Moves a finished file into place under its real name. */
const keep = async (file: File, name: string) => {
  const target = new File(folder(), name);
  if (target.exists) target.delete();
  await file.move(target);
  saved.add(name);
};

const saveCardCopy = async (name: string) => {
  const small = await Image.loadAsync(
    { uri: new File(folder(), name).uri },
    { maxWidth: CARD_SIZE, maxHeight: CARD_SIZE },
  );
  const context = ImageManipulator.manipulate(small);
  try {
    const rendered = await context.renderAsync();
    try {
      const { uri } = await rendered.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.8,
      });
      await keep(new File(uri), CARD + name);
    } finally {
      rendered.release();
    }
  } finally {
    context.release();
    small.release();
  }
};

const download = async (url: string, needsCard: boolean) => {
  const name = nameOf(url);
  try {
    if (!saved.has(name)) {
      const temp = new File(folder(), TEMP + name);
      await File.downloadFileAsync(url, temp, { idempotent: true });
      await keep(temp, name);
    }
    if (needsCard && !saved.has(CARD + name)) await saveCardCopy(name);
    return true;
  } catch (e) {
    console.log("product photo download error -> ", e);
    // Supabase answers 400 for a file that doesn't exist.
    if (/status:? (400|404)/.test(String(e))) {
      gone.add(url);
      return true;
    }
    return false;
  }
};

/** Keeps a photo that was just uploaded, so the list shows it at once. */
export const keepUploadedPhoto = async (url: string, base64: string) => {
  if (!enabled) return;
  const name = nameOf(url);
  try {
    const temp = new File(folder(), TEMP + "upload-" + name);
    temp.create({ overwrite: true });
    await temp.write(base64, { encoding: "base64" });
    await keep(temp, name);
    await saveCardCopy(name);
  } catch (e) {
    // The list then loads it from the network.
    console.log("keep uploaded photo error -> ", e);
  }
};

/** URL -> whether it is shown on a card. */
const photosOf = (products: Product[]) => {
  const photos = new Map<string, boolean>();
  for (const { image, extra_attachments } of products) {
    for (const extra of extra_attachments ?? []) {
      if (extra?.image)
        photos.set(extra.image, photos.get(extra.image) ?? false);
    }
    if (image) photos.set(image, true);
  }
  return photos;
};

const removeUnused = (photos: Map<string, boolean>) => {
  const used = new Set<string>();
  for (const url of photos.keys()) {
    used.add(nameOf(url));
    used.add(CARD + nameOf(url));
  }
  for (const name of [...saved]) {
    if (used.has(name)) continue;
    saved.delete(name);
    try {
      new File(folder(), name).delete();
    } catch (e) {
      console.log("product photo delete error -> ", e);
    }
  }
};

/**
 * Downloads the photos the phone doesn't have yet and removes the ones no
 * product uses. Returns how many failed.
 */
export const syncProductPhotos = async (
  products: Product[],
  {
    onProgress,
    signal,
  }: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
) => {
  // An empty list is more likely a failed load than an empty shop.
  if (!enabled || !products.length) return 0;

  const photos = photosOf(products);
  const missing = [...photos].filter(
    ([url, needsCard]) =>
      !gone.has(url) &&
      (!saved.has(nameOf(url)) ||
        (needsCard && !saved.has(CARD + nameOf(url)))),
  );
  let next = 0;
  let done = 0;
  let failed = 0;
  onProgress?.(0, missing.length);

  const worker = async () => {
    while (next < missing.length && !signal?.aborted) {
      const [url, needsCard] = missing[next++];
      let job = running.get(url);
      if (!job) {
        job = download(url, needsCard).finally(() => running.delete(url));
        running.set(url, job);
      }
      if (!(await job)) failed++;
      onProgress?.(++done, missing.length);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  if (!signal?.aborted) removeUnused(photos);
  return failed;
};

/** True until the user has been through the download screen once. */
export const needsPhotoDownload = async () =>
  enabled && (await AsyncStorage.getItem(READY_KEY).catch(() => null)) === null;

export const markPhotosReady = () =>
  AsyncStorage.setItem(READY_KEY, "1").catch(() => {});

// Left over from version 2.0, which kept an index of small copies.
AsyncStorage.removeItem("@product_images_jpeg").catch(() => {});
