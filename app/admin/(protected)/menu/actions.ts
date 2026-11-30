"use server";

import { revalidatePath } from "next/cache";
import {
  NOT_FOUND,
  deleteProduct,
  saveProduct,
  setProductFlags,
  type ProductFlags,
  type ProductInput,
  type ProductResult,
} from "@/lib/admin/products";
import {
  SAVE_FAILED_ERROR,
  addPhoto,
  removePhoto,
  reorderPhotos,
  type PhotoListResult,
} from "@/lib/admin/photo-list";
import { productsRepo } from "@/lib/admin/products-repo";
import { requireStaff } from "@/lib/auth/require-staff";
import { photoQueue } from "@/lib/storage/photo-queue";
import { photoStorage, uploadStorage } from "@/lib/storage/photo-storage";
import { resizePhotoPair } from "@/lib/storage/resize-photo";

/** Menu changes show on the customer site too, so both trees are refreshed. */
function refreshSite() {
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
}

/** The photo list of one menu item, read and written through the product repo. */
function photoList(id: string) {
  const repo = productsRepo();
  return {
    get: () => repo.getPhotos(id),
    set: (urls: string[]) => repo.setPhotos(id, urls),
  };
}

/** Turns an unexpected throw (e.g. the database is down) into a message the owner can see. */
async function savePhotos(run: () => Promise<PhotoListResult>): Promise<PhotoListResult> {
  try {
    return await run();
  } catch (error) {
    console.error("[menu] failed to save product photos", error);
    return { error: SAVE_FAILED_ERROR };
  }
}

/** Adds a new menu item or saves an existing one. */
export async function saveProductAction(input: ProductInput): Promise<ProductResult> {
  await requireStaff();
  const result = await saveProduct(input, { repo: productsRepo() });
  refreshSite();
  return result;
}

/** Switches an item on or off the menu, or marks it seasonal. */
export async function setProductFlagsAction(input: { id: string } & ProductFlags): Promise<ProductResult> {
  await requireStaff();
  const result = await setProductFlags(input, { repo: productsRepo() });
  refreshSite();
  return result;
}

/** Adds a photo to the end of an item's photo list (FormData fields: id, photo). */
export async function addProductPhotoAction(formData: FormData): Promise<PhotoListResult> {
  await requireStaff();
  const result = await savePhotos(async () => {
    const id = formData.get("id");
    const photo = formData.get("photo");
    if (typeof id !== "string" || !(photo instanceof File)) return { error: "Choose a photo first." };
    return addPhoto(
      {
        kind: "product",
        ownerId: id,
        file: { name: photo.name, type: photo.type, size: photo.size, bytes: await photo.arrayBuffer() },
      },
      {
        list: photoList(id),
        storage: uploadStorage(),
        resize: resizePhotoPair,
        queue: photoQueue,
        now: () => new Date(),
        notFound: NOT_FOUND,
      },
    );
  });
  refreshSite();
  return result;
}

/** Removes one photo from an item's list and deletes its files. */
export async function removeProductPhotoAction(input: { id: string; url: string }): Promise<PhotoListResult> {
  await requireStaff();
  const result = await savePhotos(() =>
    removePhoto(
      { url: input.url },
      { list: photoList(input.id), storage: photoStorage(), notFound: NOT_FOUND },
    ),
  );
  refreshSite();
  return result;
}

/** Saves a new photo order for an item. */
export async function reorderProductPhotosAction(input: { id: string; urls: string[] }): Promise<PhotoListResult> {
  await requireStaff();
  const result = await savePhotos(() =>
    reorderPhotos({ urls: input.urls }, { list: photoList(input.id), notFound: NOT_FOUND }),
  );
  refreshSite();
  return result;
}

/** Deletes a menu item for good. Used by the Delete item button, after confirmation. */
export async function deleteProductAction(input: { id: string }): Promise<ProductResult> {
  await requireStaff();
  const result = await deleteProduct(input, { repo: productsRepo(), storage: photoStorage() });
  refreshSite();
  return result;
}
