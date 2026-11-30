"use server";

import { revalidatePath } from "next/cache";
import {
  blockDates,
  unblockDate,
  updateSettings,
  type SettingsPatchInput,
  type SettingsResult,
} from "@/lib/admin/settings";
import { getHeroPhotos, setHeroPhotos, settingsRepo } from "@/lib/admin/settings-repo";
import {
  SAVE_FAILED_ERROR,
  addPhoto,
  removePhoto,
  reorderPhotos,
  type PhotoListResult,
} from "@/lib/admin/photo-list";
import { requireStaff } from "@/lib/auth/require-staff";
import { photoQueue } from "@/lib/storage/photo-queue";
import { photoStorage, uploadStorage } from "@/lib/storage/photo-storage";
import { resizePhotoPair } from "@/lib/storage/resize-photo";

/** Settings reach the customer site too, so both trees are refreshed after a save. */
function refreshSite() {
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}

/** The hero photo list, stored on the single settings row. */
function heroList() {
  return { get: () => getHeroPhotos(), set: (urls: string[]) => setHeroPhotos(urls) };
}

/**
 * Message for a hero photo list that cannot be read. getHeroPhotos throws rather than returning
 * null, so a missing settings row surfaces as SAVE_FAILED_ERROR via saveHeroPhotos.
 */
const HERO_NOT_FOUND = "Settings couldn't be loaded. Refresh the page.";

/** Turns an unexpected throw (e.g. the database is down) into a message the owner can see. */
async function saveHeroPhotos(run: () => Promise<PhotoListResult>): Promise<PhotoListResult> {
  try {
    return await run();
  } catch (error) {
    console.error("[settings] failed to save hero photos", error);
    return { error: SAVE_FAILED_ERROR };
  }
}

/** Saves the fields of one settings section (Shop, Bank details, Pickup and contact, or Order policy). */
export async function updateSettingsAction(input: SettingsPatchInput): Promise<SettingsResult> {
  const staff = await requireStaff();
  const result = await updateSettings(input, {
    repo: settingsRepo(),
    staff: { userId: staff.userId },
    now: () => new Date(),
  });
  refreshSite();
  return result;
}

/** Blocks one date, or an inclusive range, with an optional note. */
export async function blockDatesAction(input: { from: string; to?: string; note?: string }): Promise<SettingsResult> {
  await requireStaff();
  const result = await blockDates(input, { repo: settingsRepo(), now: () => new Date() });
  refreshSite();
  return result;
}

/** Removes a blocked date. */
export async function unblockDateAction(date: string): Promise<SettingsResult> {
  await requireStaff();
  const result = await unblockDate(date, { repo: settingsRepo() });
  refreshSite();
  return result;
}

/** Adds a photo to the end of the home page hero list (FormData field: photo). */
export async function addHeroPhotoAction(formData: FormData): Promise<PhotoListResult> {
  await requireStaff();
  const result = await saveHeroPhotos(async () => {
    const photo = formData.get("photo");
    if (!(photo instanceof File)) return { error: "Choose a photo first." };
    return addPhoto(
      {
        kind: "hero",
        ownerId: null,
        file: { name: photo.name, type: photo.type, size: photo.size, bytes: await photo.arrayBuffer() },
      },
      {
        list: heroList(),
        storage: uploadStorage(),
        resize: resizePhotoPair,
        queue: photoQueue,
        now: () => new Date(),
        notFound: HERO_NOT_FOUND,
      },
    );
  });
  refreshSite();
  return result;
}

/** Removes one photo from the home page hero list and deletes its files. */
export async function removeHeroPhotoAction(input: { url: string }): Promise<PhotoListResult> {
  await requireStaff();
  const result = await saveHeroPhotos(() =>
    removePhoto({ url: input.url }, { list: heroList(), storage: photoStorage(), notFound: HERO_NOT_FOUND }),
  );
  refreshSite();
  return result;
}

/** Saves a new photo order for the home page hero. */
export async function reorderHeroPhotosAction(input: { urls: string[] }): Promise<PhotoListResult> {
  await requireStaff();
  const result = await saveHeroPhotos(() =>
    reorderPhotos({ urls: input.urls }, { list: heroList(), notFound: HERO_NOT_FOUND }),
  );
  refreshSite();
  return result;
}
