"use client";

import {
  addHeroPhotoAction,
  removeHeroPhotoAction,
  reorderHeroPhotosAction,
} from "@/app/admin/(protected)/settings/actions";
import { PhotoListEditor } from "@/components/admin/PhotoListEditor";

/** The home page photo list (the hero carousel). */
export function HeroPhotos({ urls }: { urls: string[] }) {
  return (
    <PhotoListEditor
      title="Home page photos"
      description="Landscape photos work best. The middle of each photo shows on phones."
      urls={urls}
      firstLabel="Shown first"
      actions={{
        add: addHeroPhotoAction,
        remove: (url) => removeHeroPhotoAction({ url }),
        reorder: (urls) => reorderHeroPhotosAction({ urls }),
      }}
    />
  );
}
