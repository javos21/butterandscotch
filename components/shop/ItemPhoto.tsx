import Image from "next/image";
import { isSizedPhoto, smallPhotoUrl } from "@/lib/photos/photo-url";
import { cn } from "@/lib/utils";

/**
 * Item photo in its cream mount (DESIGN.md "Product card"). Placeholder images from the seed
 * are shown as a plain labelled tile, never as a fake photo of the owner's baking.
 *
 * Sized photos (uploaded under the photo lists) are served as files as they are: the row asks
 * for the `small` file and the pop-up the `large` one, so page views never make the server
 * resize. Unsized legacy paths still go through Next's optimizer.
 */
export function ItemPhoto({
  src,
  name,
  sizes,
  priority,
  className,
  variant = "large",
  fit = "cover",
}: {
  src: string | null;
  name: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  variant?: "small" | "large";
  /** "cover" fills the frame and crops; "contain" shows the whole photo, with bands if the shapes differ. */
  fit?: "cover" | "contain";
}) {
  const sized = !!src && isSizedPhoto(src);
  const file = src && sized && variant === "small" ? smallPhotoUrl(src) : src;
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-sage-wash", className)}>
      {!file || file.includes("placehold.co") ? (
        <div className="flex h-full w-full items-center justify-center p-4 text-center">
          <span className="font-display text-lg leading-tight text-olive">Photo coming soon</span>
        </div>
      ) : (
        <Image
          src={file}
          alt={name}
          fill
          sizes={sizes}
          loading={priority ? "eager" : undefined}
          unoptimized={sized}
          className={fit === "contain" ? "object-contain" : "object-cover"}
        />
      )}
    </div>
  );
}
