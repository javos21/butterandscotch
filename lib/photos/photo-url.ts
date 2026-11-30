/**
 * Photo URL helpers. Pure string functions with no Node or server-only imports,
 * so both server and browser code can use them.
 *
 * Each uploaded photo is stored twice: a large WebP (`products/<id>-<ts>.webp`,
 * `hero/<ts>.webp`) and a small one with `-sm` before `.webp`. Lists store only the
 * large URL; the small one is derived from it here.
 */

export type PhotoKind = "product" | "hero";

export const PHOTO_SIZES: Record<PhotoKind, { large: number; small: number }> = {
  product: { large: 1600, small: 480 },
  hero: { large: 2400, small: 1200 },
};

const FOLDER: Record<PhotoKind, string> = { product: "products", hero: "hero" };

/** Matches `/products/<name>.webp` or `/hero/<name>.webp` at the end of the path. */
const SIZED_PATH = /\/(?:products|hero)\/([^/?#]+)\.webp(?=[?#]|$)/;

export function photoKeys(kind: PhotoKind, ownerId: string | null, now: Date): { large: string; small: string } {
  const ts = now.getTime();
  const stem = ownerId ? `${ownerId}-${ts}` : `${ts}`;
  const folder = FOLDER[kind];
  return { large: `${folder}/${stem}.webp`, small: `${folder}/${stem}-sm.webp` };
}

/** True for a large sized photo (not its `-sm` twin, and not an old unsized path). */
export function isSizedPhoto(url: string): boolean {
  const match = SIZED_PATH.exec(url);
  return match !== null && !match[1].endsWith("-sm");
}

/** The small file for a sized photo; any other URL is returned unchanged. */
export function smallPhotoUrl(url: string): string {
  if (!isSizedPhoto(url)) return url;
  return url.replace(/\.webp(?=[?#]|$)/, "-sm.webp");
}

/** Drops the placeholder images that seed data used before real photos existed. */
export function realPhotos(urls: string[]): string[] {
  return urls.filter((url) => !url.includes("placehold.co"));
}
