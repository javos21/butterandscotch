import "server-only";
import sharp from "sharp";

import { PHOTO_SIZES, type PhotoKind } from "@/lib/photos/photo-url";

// One image at a time, and no libvips cache: the server has 512 MB and shares it with Next.js.
sharp.concurrency(1);
sharp.cache(false);

/** Encodes one WebP at most `edge` pixels on its longest side. Never enlarges. */
async function encodeWebp(input: Buffer, edge: number): Promise<Buffer> {
  // Refuse decoded images over 30 million pixels (well above the 2400 px uploads) before allocating for them.
  return sharp(input, { limitInputPixels: 30_000_000 })
    .rotate()
    .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .webp({ quality: 80 })
    .toBuffer();
}

/**
 * Normalises an uploaded photo for the web: honours camera rotation, converts to sRGB and makes
 * a large and a small WebP sized for `kind`. The encodes run one after the other to keep peak
 * memory low. Throws if the bytes are not an image sharp can read.
 */
export async function resizePhotoPair(input: Buffer, kind: PhotoKind): Promise<{ large: Buffer; small: Buffer }> {
  const sizes = PHOTO_SIZES[kind];
  const large = await encodeWebp(input, sizes.large);
  const small = await encodeWebp(input, sizes.small);
  return { large, small };
}
