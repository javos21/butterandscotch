import Image from "next/image";
import { ImageOff } from "lucide-react";
import { isSizedPhoto, smallPhotoUrl } from "@/lib/photos/photo-url";
import { cn } from "@/lib/utils";

/**
 * Item thumbnail for the admin. Seed placeholders show as "No photo" so staff see what still needs one.
 * Sized photos load their small file, unoptimized because it is already the right size; other URLs
 * go through Next's optimizer as before.
 */
export function ProductPhoto({ src, name, className, sizes }: { src: string | null; name: string; className?: string; sizes: string }) {
  const missing = !src || src.includes("placehold.co");
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-lg bg-muted", className)}>
      {missing ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
          <ImageOff className="size-5" aria-hidden="true" />
          <span className="text-xs">No photo</span>
        </div>
      ) : (
        <Image
          src={smallPhotoUrl(src)}
          unoptimized={isSizedPhoto(src)}
          alt={name}
          fill
          sizes={sizes}
          className="object-cover"
        />
      )}
    </div>
  );
}
