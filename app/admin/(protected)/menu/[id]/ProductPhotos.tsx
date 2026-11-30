"use client";

import {
  addProductPhotoAction,
  removeProductPhotoAction,
  reorderProductPhotosAction,
} from "@/app/admin/(protected)/menu/actions";
import { PhotoListEditor } from "@/components/admin/PhotoListEditor";

/** The product photo list. The actions are bound to this item's id here, on the client. */
export function ProductPhotos({ id, urls }: { id: string; urls: string[] }) {
  return (
    <PhotoListEditor
      title="Photos"
      description="Use well-lit photos of the real bake. The first one shows on the menu."
      urls={urls}
      firstLabel="Main photo"
      actions={{
        add: (formData) => {
          formData.set("id", id);
          return addProductPhotoAction(formData);
        },
        remove: (url) => removeProductPhotoAction({ id, url }),
        reorder: (urls) => reorderProductPhotosAction({ id, urls }),
      }}
    />
  );
}
