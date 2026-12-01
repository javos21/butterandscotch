# Photo carousels: several photos per product, and a rotating hero

Date: 2026-11-30
Status: approved by the owner, 2026-11-30

## Intent

Customers deciding what to order want to see the bakes properly, from more than one angle. The owner
wants to show her own photos without asking a developer each time. Two changes:

1. Each menu product can have several photos. The menu row shows the first; tapping it opens the
   existing photo pop-up, where the customer swipes or clicks through the rest.
2. The home page hero becomes a slow, automatic rotation of bakery photos. No text or buttons sit on
   the photos. The "View our menu" button is removed.

The owner uploads all of these from the admin. Photos are converted to WebP and stored in Cloudflare
R2 (bucket `butterandscotchtt`, product photos under `products/`, hero photos under `hero/`).

The site runs on **one Render web service with 512 MB of memory**, and will stay that size. An earlier
project on a small always-on server crashed under image processing. Keeping image work off the page-view
path, and to one photo at a time on upload, is a hard requirement.

## Goals

- Up to 6 photos per product, in an order the owner controls. The first is the "main" photo shown on
  the menu row and in the admin product list.
- Up to 6 hero photos, in an order the owner controls, rotating automatically.
- The owner can add, reorder and remove photos from her phone.
- Page views never make the server resize an image. All resizing happens once, at upload.
- Photo pages stay fast: only the first hero photo loads up front, and menu rows load small files.

## Non-goals

- Captions or per-photo alt text.
- Cropping, rotating or editing photos in the admin.
- Drag-and-drop reordering (move-left / move-right buttons instead).
- Pinch-zoom in the pop-up.
- Video.
- Text, links or buttons on hero slides.
- Moving existing photos to R2 automatically.

## Anti-goals (failure even if it works)

- An upload, several uploads, or customer traffic during uploads, runs the server out of memory.
- The hero makes the home page slow to show its first screen.
- The owner loses a photo because of a half-finished upload or reorder.
- The live menu breaks between a database change and a code deploy.
- A moving hero with no way to stop it (accessibility failure).

## Constraints

- Next.js 16 App Router on Render (single 512 MB instance), Supabase Postgres, R2. Read
  `node_modules/next/dist/docs/` before writing Next code (AGENTS.md).
- Migrations are applied by hand with `supabase db push`, separately from the Render deploy.
- Hosted Supabase does not auto-grant new objects to API roles; see `0004_grants.sql`. A recreated
  view exposed to `anon` must be granted explicitly.
- `next.config.ts` limits image hosts. Next's built-in image optimizer runs sharp on this same server
  on demand, so new photos must not go through it (see "Serving photos").
- Server actions accept bodies up to 5 MB (`next.config.ts`). The browser pre-shrink in
  `lib/receipt-file.ts` keeps uploads under that.
- Storefront design rules in DESIGN.md (no all-caps, olive not grey, crimson only for actions).

## Approaches considered

- **A. An ordered list of photo URLs on each product, and one on settings (chosen).** Add
  `items.photo_urls text[]` and `settings.hero_photo_urls text[]`. Reordering rewrites a short list.
  Smallest change; one owner edits at a time, so a plain list is enough.
- **B. A separate photos table with a position column.** More flexible for future per-photo captions or
  alt text, but more database, repository and admin code for features nobody asked for.
- **C. Read the R2 folder directly.** Dropped: no control over order, and every page view would have to
  ask R2 what files exist.

Owner picked A. For the carousels: the product pop-up uses the project's existing shadcn
`components/ui/carousel.tsx` (Embla); the hero uses a small custom crossfade, which needs no carousel
library.

## Design

### Data, released in two steps (my call: the shop is taking real orders)

**Migration `0011_photo_lists.sql`** (additive; safe to apply before the new code deploys, because the
old code never reads the new columns):

- `items.photo_urls text[] not null default '{}'`, check `cardinality(photo_urls) <= 6`.
- Backfill: `photo_urls = array[image_url]` where `image_url` is set and is not a `placehold.co`
  placeholder.
- `settings.hero_photo_urls text[] not null default '{}'`, check `cardinality(hero_photo_urls) <= 6`.
- Recreate `public_settings` to include `hero_photo_urls`, and re-grant `select` on it to `anon`.
- `items.image_url` stays in place. The new code stops reading and writing it.

**Migration `0012_drop_item_image_url.sql`**, in a later release once the new code has been live:
drops `items.image_url`.

Release order: apply `0011`, deploy the code, check the menu, then later apply `0012`.

Also update `lib/database.types.ts`, `supabase/seed.sql`, `supabase/production-seed.sql` and
`supabase/item-photos.sql` for `photo_urls`.

An empty `photo_urls` means "no photo yet". New products start with an empty list instead of a
placehold.co URL; `ItemPhoto` already shows "Photo coming soon" for missing photos.

### Storage and sizes

Each upload is stored as **two WebP files**, made once at upload:

| Kind | Large file | Small file |
|---|---|---|
| Product | longest edge 1600px | longest edge 480px (menu row, admin list) |
| Hero | longest edge 2400px | longest edge 1200px (phones) |

- Keys: `products/<itemId>-<timestamp>.webp` with `products/<itemId>-<timestamp>-sm.webp`, and
  `hero/<timestamp>.webp` with `hero/<timestamp>-sm.webp`. The list stores only the large file's URL;
  the small one is found by adding `-sm` before `.webp`.
- Quality 80 for both.
- Removing a photo removes both files, only after the database no longer points at it (as today). A
  failed delete is logged, not shown to the owner. `remove()` already ignores URLs storage doesn't own,
  so existing `/items/...` and Supabase-hosted photos keep working.
- **Production guard (my call):** in production, uploads refuse with "Photo storage isn't set up yet."
  when the R2 variables are missing, instead of falling back to Supabase storage. Local development
  keeps the Supabase fallback.

### Memory safety on upload

- A single in-process queue lets **one photo be decoded at a time** across the whole server. Other
  uploads wait their turn.
- If 3 uploads are already waiting, a new one is refused with "Busy saving photos. Try again in a
  moment." The admin uploader sends one file at a time anyway, so the owner should never see this.
- `sharp.concurrency(1)` and `sharp.cache(false)`. Both sizes are made from one decode where sharp
  allows it, otherwise one after the other, never in parallel.
- Input is already shrunk in the browser (longest edge up to 2400px, under 3.5 MB), so one decode is
  roughly 20 MB of memory.

### Serving photos (no image work on page views)

- Photos uploaded under this design (on R2) are served straight from R2 through a custom `next/image`
  loader. The loader returns the small file for requested widths up to the small size, and the large
  file above that. Next's optimizer is never called for them, so page views cost the server nothing.
- Existing photos (`/items/...`, Supabase-hosted) keep going through Next's optimizer until the owner
  replaces them. There are only a few, and the optimizer caches its results.
- R2 objects are stored with `Cache-Control: public, max-age=31536000, immutable` (as today), because
  a replaced photo always gets a new key.

### Server actions (admin, staff only)

One shared module for both lists, used by product and hero actions:

- **Add one photo**: check type and size, check the list has fewer than 6 ("You can add up to 6
  photos."), take a queue slot, make both sizes, store both, append the URL.
- **Remove one photo**: drop the URL from the list, then delete both files.
- **Reorder**: the client sends the full new list. The server accepts it only if it has exactly the same
  URLs as the stored list, otherwise it refuses with "The photos changed. Refresh and try again."
- Deleting a product removes all its photos after the product row is gone (extends `deleteProduct`).

Each action writes the list with a single `update`. With one owner editing, no row locking is needed.

### Admin UI

A shared `PhotoListEditor` component, used on the product page (replaces `ProductPhotoUploader`) and in
a new "Home page photos" section on the settings page.

- Grid of thumbnails in order. The first carries a "Main photo" label (products) or "Shown first" (hero).
- Each thumbnail: move left, move right, remove (with a confirm step). All buttons at least 44px.
- "Add photos" picks one or more files. They upload **one at a time, in order**, each through the
  existing browser pre-shrink, with a progress line ("Uploading 2 of 4…"). If one file fails, it shows
  its error and the rest continue.
- The add button is disabled with a note at 6 photos.
- Hero section copy: "Landscape photos work best. The middle of each photo shows on phones."

### Storefront: product rows and pop-up

- `MenuItemRow` shows the first photo (small file). With more than one photo, a small count such as
  "1/4" sits on the thumbnail's corner so customers know there are more (builder's call on styling,
  within DESIGN.md).
- The pop-up (`Dialog` already in `MenuItemRow`) holds a shadcn `Carousel` of all photos (large files),
  opening on the first. Swipe on touch; previous / next arrows from `sm` up; dots below; arrow keys
  work when the carousel has focus. A screen-reader-only "Photo 2 of 4" label updates on change.
- Pop-up photos load lazily, except the first.
- One photo: no arrows, dots or count; behaves as today.
- No photos: the row shows "Photo coming soon" and does not open the pop-up (as today).

### Storefront: hero

- The "View our menu" button and its markup are removed. The h1 stays above the hero. Smooth scrolling
  in `globals.css` stays (the header menu's "Our menu" link uses `/#menu`).
- **No hero photos:** the hero block is not rendered (no "Hero image to come" placeholder).
- **One photo:** shown still, no controls.
- **Two or more:** crossfade every 6 seconds, 1-second fade. All photos are stacked in one box (4:3 on
  phones, 21:9 from `md`, `object-cover`, centred). The first is loaded with priority; the next one is
  loaded before its turn so the fade never shows a blank.
- A pause / play button in the bottom-right corner (44px, labelled "Pause slideshow" / "Play
  slideshow"). Rotation also pauses while the pointer is over the hero, while keyboard focus is inside
  it, and while the browser tab is hidden.
- `prefers-reduced-motion: reduce`: no automatic rotation and no fade. The first photo shows, and the
  play button lets the visitor start it.
- Photos get `alt=""`; the region is labelled "Bakery photos" and the pause button is the only control.

### R2 setup (before release)

1. In Cloudflare, create the R2 bucket `butterandscotchtt`.
2. Turn on public access (the bucket's r2.dev address, or a custom domain such as
   `photos.butterandscotchbakery.com`).
3. Create an R2 API token with object read and write on that bucket only.
4. In Render, set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
   `R2_BUCKET=butterandscotchtt` and `R2_PUBLIC_URL` (no trailing slash). `R2_PUBLIC_URL` is read at
   build time, so redeploy after setting it.

## Testing

- Unit: the list rules (add up to 6, refuse the 7th, remove, reorder accepts only the same set and
  refuses a changed list); storage deletes happen only after the database update; both sizes are stored
  and both removed; the production guard; the queue runs one job at a time and refuses a 4th waiter; the
  image loader picks the small or large file by width and leaves other hosts alone.
- Integration (local Supabase): `0011` backfill, placeholders become empty lists, the check
  constraints, and `anon` can read `hero_photo_urls` through `public_settings`.
- Component: the hero renders nothing with 0 photos, a still image with 1, and a pause button with 2+;
  the pop-up shows arrows and dots only with 2+ photos.
- Manual on a phone against a production-like build: upload four photos at once to a product and to the
  hero, reorder, remove, then swipe through the pop-up and watch the hero rotate and pause. Watch the
  Render memory graph during the uploads.

## Left to the builder

- File and component names, and whether product and hero share one action module or two thin ones.
- Exact styling of the photo-count badge, arrows and dots, within DESIGN.md.
- How the next hero photo is preloaded.
- E2E test updates in `e2e/admin-menu.spec.ts` for the new editor.
