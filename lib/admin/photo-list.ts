import { photoKeys, isSizedPhoto, smallPhotoUrl, type PhotoKind } from "@/lib/photos/photo-url";
import { PhotoQueueFullError } from "@/lib/storage/photo-queue";

export type PhotoFile = { name: string; type: string; size: number; bytes: ArrayBuffer };

export const PHOTO_TYPE_ERROR = "Please upload a JPG, PNG or WEBP photo.";
export const PHOTO_SIZE_ERROR = "That photo is too large — please use one under 5 MB.";
export const PHOTO_READ_ERROR = "That file couldn't be read as a photo. Try another one.";
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const PHOTO_LIST_MAX = 6;
export const LIST_FULL_ERROR = "You can add up to 6 photos.";
export const LIST_CHANGED_ERROR = "The photos changed. Refresh and try again.";
export const BUSY_ERROR = "Busy saving photos. Try again in a moment.";
export const NO_STORAGE_ERROR = "Photo storage isn't set up yet.";
export const SAVE_FAILED_ERROR = "Couldn't save the photo. Try again.";

/** Reads and writes the ordered photo list of one owner (a menu item or the hero). */
export type PhotoListRepo = {
  /** Null when the owner, such as the item, no longer exists. */
  get(): Promise<string[] | null>;
  set(urls: string[]): Promise<void>;
};

export type PhotoStorage = {
  put(key: string, body: Buffer, contentType: string): Promise<string>;
  remove(url: string): Promise<void>;
};

export type PhotoListResult = { ok: true; urls: string[] } | { error: string };

export type PhotoListDeps = {
  list: PhotoListRepo;
  /** Null when R2 is not set up yet. */
  storage: PhotoStorage | null;
  resize: (input: Buffer, kind: PhotoKind) => Promise<{ large: Buffer; small: Buffer }>;
  queue: { run<T>(job: () => Promise<T>): Promise<T> };
  now: () => Date;
  notFound: string;
};

/**
 * Removes a sized photo's large file and its small twin, or just the file for an unsized photo.
 * Each removal is attempted on its own; a failure is logged and the rest still run.
 */
export async function removePhotoFiles(storage: { remove(url: string): Promise<void> }, url: string): Promise<void> {
  const targets = isSizedPhoto(url) ? [url, smallPhotoUrl(url)] : [url];
  for (const target of targets) {
    try {
      await storage.remove(target);
    } catch (error) {
      console.error("[photos] failed to remove a photo file", error);
    }
  }
}

/**
 * Resizes the upload, stores both sizes, then appends the large URL to the list. If the list cannot
 * be saved, the stored files are removed so nothing is left pointing nowhere.
 */
export async function addPhoto(
  input: { kind: PhotoKind; ownerId: string | null; file: PhotoFile },
  deps: PhotoListDeps,
): Promise<PhotoListResult> {
  const { storage } = deps;
  if (!storage) return { error: NO_STORAGE_ERROR };

  const { kind, ownerId, file } = input;
  if (!PHOTO_TYPES.has(file.type)) return { error: PHOTO_TYPE_ERROR };
  if (file.size === 0 || file.size > PHOTO_MAX_BYTES) return { error: PHOTO_SIZE_ERROR };

  const current = await deps.list.get();
  if (!current) return { error: deps.notFound };
  if (current.length >= PHOTO_LIST_MAX) return { error: LIST_FULL_ERROR };

  const stored: string[] = [];
  let outcome: { url: string } | { unreadable: true };
  try {
    outcome = await deps.queue.run(async () => {
      let sized: { large: Buffer; small: Buffer };
      try {
        sized = await deps.resize(Buffer.from(file.bytes), kind);
      } catch {
        return { unreadable: true as const };
      }
      const keys = photoKeys(kind, ownerId, deps.now());
      const url = await storage.put(keys.large, sized.large, "image/webp");
      stored.push(url);
      await storage.put(keys.small, sized.small, "image/webp");
      return { url };
    });
  } catch (error) {
    if (error instanceof PhotoQueueFullError) return { error: BUSY_ERROR };
    console.error("[photos] failed to store a photo", error);
    if (stored.length > 0) await removePhotoFiles(storage, stored[0]);
    return { error: SAVE_FAILED_ERROR };
  }

  if ("unreadable" in outcome) return { error: PHOTO_READ_ERROR };

  const urls = [...current, outcome.url];
  try {
    await deps.list.set(urls);
  } catch (error) {
    console.error("[photos] failed to save the photo list", error);
    await removePhotoFiles(storage, outcome.url);
    return { error: SAVE_FAILED_ERROR };
  }
  return { ok: true, urls };
}

/** Drops one photo from the list, then deletes its files. Refuses a URL that is not in the list. */
export async function removePhoto(
  input: { url: string },
  deps: { list: PhotoListRepo; storage: { remove(url: string): Promise<void> }; notFound: string },
): Promise<PhotoListResult> {
  const current = await deps.list.get();
  if (!current) return { error: deps.notFound };
  if (!current.includes(input.url)) return { error: LIST_CHANGED_ERROR };

  const urls = current.filter((url) => url !== input.url);
  await deps.list.set(urls);
  await removePhotoFiles(deps.storage, input.url);
  return { ok: true, urls };
}

/** Saves a new order. The new list must hold exactly the same photos as the stored one. */
export async function reorderPhotos(
  input: { urls: string[] },
  deps: Pick<PhotoListDeps, "list" | "notFound">,
): Promise<PhotoListResult> {
  const current = await deps.list.get();
  if (!current) return { error: deps.notFound };
  if (new Set(input.urls).size !== input.urls.length) return { error: LIST_CHANGED_ERROR };
  if (!sameMembers(current, input.urls)) return { error: LIST_CHANGED_ERROR };

  await deps.list.set(input.urls);
  return { ok: true, urls: input.urls };
}

function sameMembers(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((url, i) => url === sortedB[i]);
}
