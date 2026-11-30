# Photo Carousels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the owner upload up to 6 photos per product and 6 home page hero photos, shown as a swipeable carousel in the product pop-up and a slow automatic crossfade in the hero, without ever resizing images on page views.

**Architecture:** Ordered URL lists live on `items.photo_urls` and `settings.hero_photo_urls`. One shared module owns the list rules (add, remove, reorder, limit 6). Uploads go through a one-at-a-time in-process queue, are resized once into a large and a small WebP, and are stored in R2 (Supabase storage in local dev). The storefront loads those files directly (`unoptimized`), so Next's image optimizer never runs for them.

**One deviation from the spec's wording:** the spec says "a custom `next/image` loader". The plan picks the small or large file itself and passes it with `unoptimized` instead. That gives the same result, with no optimizer work on page views, but it also works in server components, where a loader function can't be passed to `next/image` (the admin menu list is a server component).

**Tech Stack:** Next.js 16 App Router, Supabase Postgres, Cloudflare R2 via `@aws-sdk/client-s3`, sharp, shadcn `Carousel` (Embla), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-photo-carousels-design.md`

## Global Constraints

- Hosting: one Render web service, 512 MB. No image resizing on page views; one photo decoded at a time on upload.
- Limits: 6 photos per product, 6 hero photos (`PHOTO_LIST_MAX = 6`), enforced in code and by a database check.
- Sizes (longest edge, WebP quality 80): product large 1600 / small 480; hero large 2400 / small 1200.
- Keys: `products/<itemId>-<timestamp>.webp` + `products/<itemId>-<timestamp>-sm.webp`; `hero/<timestamp>.webp` + `hero/<timestamp>-sm.webp`. Lists store only the large URL.
- Queue: one job at a time; refuse when 3 are already waiting. `sharp.concurrency(1)`, `sharp.cache(false)`.
- Exact copy: "You can add up to 6 photos." · "The photos changed. Refresh and try again." · "Busy saving photos. Try again in a moment." · "Photo storage isn't set up yet." · "Main photo" · "Shown first" · "Landscape photos work best. The middle of each photo shows on phones." · "Pause slideshow" / "Play slideshow" · "Bakery photos".
- Hero: 6-second interval, 1-second crossfade, 4:3 on phones, 21:9 from `md`.
- Release order: apply migration `0011`, deploy, check the menu. `items.image_url` is dropped later in a separate release (not in this branch).
- Next.js 16: read the relevant guide in `node_modules/next/dist/docs/` before writing Next code (AGENTS.md).
- DESIGN.md storefront rules: no all-caps, olive not grey, crimson only for actions; touch targets at least 44px.

## Review Focus

1. **Owner picks more files than there is room for** (e.g. 4 photos stored, 4 chosen): the first 2 upload, the next 2 each show "You can add up to 6 photos.", nothing else breaks. Pinned in Task 4 (`refuses the 7th photo`) and Task 7 (editor keeps going after a failed file).
2. **The database update fails after the files are stored**: both new files are removed and the owner sees an error, so R2 never collects orphans. Pinned in Task 4 (`removes stored files when the list update fails`).
3. **Old photos in a list** (`/items/x.webp`, Supabase-hosted URLs from before this change): they still display through Next's optimizer, removing one never tries to delete an `-sm` file, and nothing asks for a small variant that doesn't exist. Pinned in Task 2 (`leaves unsized URLs alone`) and Task 4 (`removes only the large file for an unsized photo`).
4. **The list changed in another tab** (a photo removed on the phone, then reorder on the laptop): reorder and remove refuse with "The photos changed. Refresh and try again." Pinned in Task 4.
5. **Visitor with reduced motion, or a single hero photo**: no automatic rotation, no fade, and with one photo no controls at all. Pinned in Task 9 (`shouldAutoplay` and the static render tests).

---

### Task 1: Migration 0011, types and seeds

**Files:**
- Create: `supabase/migrations/0011_photo_lists.sql`
- Modify: `lib/database.types.ts` (items Row/Insert/Update gain `photo_urls: string[]`; settings and `public_settings` gain `hero_photo_urls: string[]`; `image_url` stays)
- Modify: `supabase/seed.sql`, `supabase/production-seed.sql`, `supabase/item-photos.sql` (write `photo_urls` instead of `image_url`; placeholders become `'{}'`)
- Test: `lib/__tests__/photo-lists.int.test.ts`

**Interfaces:**
- Produces: columns `items.photo_urls text[] not null default '{}'` (check `cardinality(photo_urls) <= 6`), `settings.hero_photo_urls text[] not null default '{}'` (check `cardinality(hero_photo_urls) <= 6`), and `public_settings.hero_photo_urls`.

- [ ] **Step 1: Write the failing integration test** (same skip-without-env pattern and service client as `lib/__tests__/customers.int.test.ts`)

```ts
describe.skipIf(!url || !serviceKey || !anonKey)("photo lists (0011)", () => {
  test("items without a real photo have an empty list", async () => {
    const { data } = await service().from("items").select("image_url, photo_urls");
    for (const row of data!) {
      if (!row.image_url || row.image_url.includes("placehold.co")) expect(row.photo_urls).toEqual([]);
      else expect(row.photo_urls).toEqual([row.image_url]);
    }
  });

  test("an item cannot hold more than 6 photos", async () => {
    const { data: item } = await service().from("items").select("id, photo_urls").limit(1).single();
    const seven = Array.from({ length: 7 }, (_, i) => `https://x.test/products/p-${i}.webp`);
    const { error } = await service().from("items").update({ photo_urls: seven }).eq("id", item!.id);
    expect(error?.message).toMatch(/check constraint/);
  });

  test("settings cannot hold more than 6 hero photos", async () => {
    const seven = Array.from({ length: 7 }, (_, i) => `https://x.test/hero/h-${i}.webp`);
    const { error } = await service().from("settings").update({ hero_photo_urls: seven }).eq("id", 1);
    expect(error?.message).toMatch(/check constraint/);
  });

  test("anon reads hero_photo_urls through public_settings", async () => {
    const { data, error } = await anon().from("public_settings").select("hero_photo_urls").single();
    expect(error).toBeNull();
    expect(Array.isArray(data!.hero_photo_urls)).toBe(true);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run lib/__tests__/photo-lists.int.test.ts`
Expected: FAIL, column `photo_urls` does not exist.

- [ ] **Step 3: Write `0011_photo_lists.sql`**

Add both columns with their checks; backfill `photo_urls = array[image_url]` where `image_url is not null and image_url not like '%placehold.co%'`; `create or replace view public_settings` with every current column (see `0006`) plus `hero_photo_urls` at the end; `grant select on public_settings to anon, authenticated, service_role;`. Do not drop `image_url`.

- [ ] **Step 4: Apply locally, update types and seeds**

Run: `npx supabase db reset` (re-runs seeds), then update `lib/database.types.ts` by hand to match.
Expected: reset succeeds with the updated seed files.

- [ ] **Step 5: Run the test and typecheck**

Run: `npx vitest run lib/__tests__/photo-lists.int.test.ts` then `npx tsc --noEmit`
Expected: 4 passed; no type errors.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/0011_photo_lists.sql lib/database.types.ts supabase/seed.sql supabase/production-seed.sql supabase/item-photos.sql lib/__tests__/photo-lists.int.test.ts
git commit -m "feat(db): photo lists for items and the hero"
```

---

### Task 2: Photo URL helpers

**Files:**
- Create: `lib/photos/photo-url.ts` (no `server-only`; used by server and client)
- Test: `lib/__tests__/photo-url.test.ts`

**Interfaces:**
- Produces:
  - `type PhotoKind = "product" | "hero"`
  - `PHOTO_SIZES: Record<PhotoKind, { large: number; small: number }>` = product `{1600, 480}`, hero `{2400, 1200}`
  - `photoKeys(kind: PhotoKind, ownerId: string | null, now: Date): { large: string; small: string }`
  - `isSizedPhoto(url: string): boolean` (true when the path ends in `/products/<name>.webp` or `/hero/<name>.webp`)
  - `smallPhotoUrl(url: string): string` (inserts `-sm` before `.webp` for sized photos; returns other URLs unchanged)
  - `realPhotos(urls: string[]): string[]` (drops `placehold.co` URLs)

- [ ] **Step 1: Write the failing tests**

```ts
test("builds product and hero keys", () => {
  const now = new Date(1700000000000);
  expect(photoKeys("product", "abc", now)).toEqual({
    large: "products/abc-1700000000000.webp",
    small: "products/abc-1700000000000-sm.webp",
  });
  expect(photoKeys("hero", null, now)).toEqual({ large: "hero/1700000000000.webp", small: "hero/1700000000000-sm.webp" });
});

test("finds the small file for sized photos", () => {
  expect(smallPhotoUrl("https://p.example/products/abc-1.webp")).toBe("https://p.example/products/abc-1-sm.webp");
  expect(smallPhotoUrl("https://p.example/hero/1.webp")).toBe("https://p.example/hero/1-sm.webp");
});

test("leaves unsized URLs alone", () => {
  for (const url of ["/items/hummingbird-cake.webp", "http://127.0.0.1:54321/storage/v1/object/public/items/items/x-1.webp"]) {
    expect(isSizedPhoto(url)).toBe(false);
    expect(smallPhotoUrl(url)).toBe(url);
  }
});

test("drops placeholders", () => {
  expect(realPhotos(["https://placehold.co/800x800.png", "/items/a.webp"])).toEqual(["/items/a.webp"]);
});
```

- [ ] **Step 2: Run and confirm failure**: `npx vitest run lib/__tests__/photo-url.test.ts`, expect "Cannot find module".
- [ ] **Step 3: Implement `lib/photos/photo-url.ts`** with the signatures above.
- [ ] **Step 4: Run and confirm pass**: same command, 4 passed.
- [ ] **Step 5: Commit**: `git add lib/photos/photo-url.ts lib/__tests__/photo-url.test.ts`, then `git commit -m "feat(photos): key and size helpers"`

---

### Task 3: Resize pair, upload queue and storage guard

**Files:**
- Modify: `lib/storage/resize-photo.ts` (replace `resizePhoto`)
- Create: `lib/storage/photo-queue.ts`
- Modify: `lib/storage/photo-storage.ts` (add `uploadStorage`)
- Test: `lib/__tests__/photo-queue.test.ts`, `lib/__tests__/photo-storage.test.ts`, `lib/__tests__/resize-photo.test.ts`

**Interfaces:**
- Consumes: `PhotoKind`, `PHOTO_SIZES` (Task 2).
- Produces:
  - `resizePhotoPair(input: Buffer, kind: PhotoKind): Promise<{ large: Buffer; small: Buffer }>`: rotate, sRGB, `fit: "inside"`, `withoutEnlargement`, WebP quality 80. The large and small encodes run one after the other, never in parallel. Sets `sharp.concurrency(1)` and `sharp.cache(false)` once at module load.
  - `class PhotoQueueFullError extends Error`
  - `createPhotoQueue(maxWaiting: number): { run<T>(job: () => Promise<T>): Promise<T> }`
  - `photoQueue`, the module singleton made with `createPhotoQueue(3)`
  - `uploadStorage(env?: NodeJS.ProcessEnv): PhotoStorage | null`: null when `NODE_ENV === "production"` and the R2 variables are incomplete; otherwise `photoStorage(env)`

- [ ] **Step 1: Write the failing tests**

```ts
// photo-queue.test.ts
test("runs one job at a time, in order", async () => {
  const queue = createPhotoQueue(3);
  const log: string[] = [];
  let release!: () => void;
  const first = queue.run(() => new Promise<void>((r) => { log.push("start 1"); release = () => { log.push("end 1"); r(); }; }));
  const second = queue.run(async () => { log.push("start 2"); });
  await Promise.resolve();
  expect(log).toEqual(["start 1"]);
  release();
  await Promise.all([first, second]);
  expect(log).toEqual(["start 1", "end 1", "start 2"]);
});

test("refuses a 4th waiting job", async () => {
  const queue = createPhotoQueue(3);
  const hold = new Promise<void>(() => {});
  queue.run(() => hold);
  for (let i = 0; i < 3; i++) queue.run(async () => {});
  await expect(queue.run(async () => {})).rejects.toBeInstanceOf(PhotoQueueFullError);
});

test("a failed job frees the queue", async () => {
  const queue = createPhotoQueue(3);
  await expect(queue.run(async () => { throw new Error("boom"); })).rejects.toThrow("boom");
  await expect(queue.run(async () => "ok")).resolves.toBe("ok");
});

// photo-storage.test.ts (vi.mock("server-only"))
test("production without R2 has no upload storage", () => {
  expect(uploadStorage({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBeNull();
});
test("production with R2 uses R2", () => {
  const env = { NODE_ENV: "production", R2_ACCOUNT_ID: "a", R2_ACCESS_KEY_ID: "b", R2_SECRET_ACCESS_KEY: "c", R2_BUCKET: "butterandscotchtt", R2_PUBLIC_URL: "https://p.example" };
  expect(uploadStorage(env as NodeJS.ProcessEnv)?.name).toBe("r2");
});

// resize-photo.test.ts (vi.mock("server-only")): make a 3000x2000 JPEG with sharp
test("makes a large and a small WebP within the product sizes", async () => {
  const { large, small } = await resizePhotoPair(input3000x2000, "product");
  expect(await sharp(large).metadata()).toMatchObject({ format: "webp", width: 1600, height: 1067 });
  expect(await sharp(small).metadata()).toMatchObject({ format: "webp", width: 480, height: 320 });
});
test("never enlarges a small photo", async () => {
  const { large } = await resizePhotoPair(input400x300, "hero");
  expect((await sharp(large).metadata()).width).toBe(400);
});
```

- [ ] **Step 2: Run and confirm failure**: `npx vitest run lib/__tests__/photo-queue.test.ts lib/__tests__/photo-storage.test.ts lib/__tests__/resize-photo.test.ts`
- [ ] **Step 3: Implement** the three modules. The queue is a promise chain plus a waiting counter: `run` throws `PhotoQueueFullError` when `waiting >= maxWaiting` before enqueueing. Remove `resizePhoto` and `PHOTO_MAX_EDGE`. Callers are updated in Task 5.
- [ ] **Step 4: Run and confirm pass**: same command, all pass.
- [ ] **Step 5: Commit**: `git commit -m "feat(photos): two-size resize, upload queue, production storage guard"` (the three modules and three tests)

---

### Task 4: Photo list rules

**Files:**
- Create: `lib/admin/photo-list.ts`
- Test: `lib/__tests__/photo-list.test.ts`

**Interfaces:**
- Consumes: `photoKeys`, `isSizedPhoto`, `smallPhotoUrl`, `PhotoKind` (Task 2); `PhotoQueueFullError` (Task 3); `PhotoFile`, `PHOTO_TYPE_ERROR`, `PHOTO_SIZE_ERROR`, `PHOTO_READ_ERROR`, `PHOTO_MAX_BYTES` (existing, `lib/admin/products.ts`).
- Produces:
  - `PHOTO_LIST_MAX = 6`
  - `LIST_FULL_ERROR = "You can add up to 6 photos."`, `LIST_CHANGED_ERROR = "The photos changed. Refresh and try again."`, `BUSY_ERROR = "Busy saving photos. Try again in a moment."`, `NO_STORAGE_ERROR = "Photo storage isn't set up yet."`
  - `type PhotoListRepo = { get(): Promise<string[] | null>; set(urls: string[]): Promise<void> }` (`get` returns null when the owner, such as the item, no longer exists)
  - `type PhotoListResult = { ok: true; urls: string[] } | { error: string }`
  - `type PhotoListDeps = { list: PhotoListRepo; storage: { put(key: string, body: Buffer, contentType: string): Promise<string>; remove(url: string): Promise<void> } | null; resize: (input: Buffer, kind: PhotoKind) => Promise<{ large: Buffer; small: Buffer }>; queue: { run<T>(job: () => Promise<T>): Promise<T> }; now: () => Date; notFound: string }`
  - `addPhoto(input: { kind: PhotoKind; ownerId: string | null; file: PhotoFile }, deps: PhotoListDeps): Promise<PhotoListResult>`
  - `removePhoto(input: { url: string }, deps: { list: PhotoListRepo; storage: { remove(url: string): Promise<void> }; notFound: string }): Promise<PhotoListResult>` (storage is never null here: removal uses `photoStorage()`, so old photos can be removed even before R2 is set up)
  - `reorderPhotos(input: { urls: string[] }, deps: Pick<PhotoListDeps, "list" | "notFound">): Promise<PhotoListResult>`
  - `removePhotoFiles(storage: { remove(url: string): Promise<void> }, url: string): Promise<void>` (removes the large file, plus the small one when `isSizedPhoto`; logs and swallows errors)

Order inside `addPhoto`: storage null → `NO_STORAGE_ERROR`; type/size checks; `get()` (null → `notFound`); full → `LIST_FULL_ERROR`; then inside `queue.run`: resize (throws → `PHOTO_READ_ERROR`), put large, put small. `PhotoQueueFullError` → `BUSY_ERROR`. Then `set([...current, largeUrl])`; if `set` throws, call `removePhotoFiles` on the new URL and return `{ error: "Couldn't save the photo. Try again." }`.

- [ ] **Step 1: Write the failing tests** (in-memory fake list and storage recording `put`/`remove` calls)

```ts
test("adds a photo: stores large and small, appends the large URL", async () => {
  const r = await addPhoto({ kind: "product", ownerId: "abc", file: jpeg }, deps());
  expect(storage.puts.map((p) => p.key)).toEqual(["products/abc-1700000000000.webp", "products/abc-1700000000000-sm.webp"]);
  expect(r).toEqual({ ok: true, urls: ["https://p.example/products/abc-1700000000000.webp"] });
});
test("refuses the 7th photo before storing anything", async () => {
  list.urls = sixUrls;
  expect(await addPhoto(input, deps())).toEqual({ error: "You can add up to 6 photos." });
  expect(storage.puts).toEqual([]);
});
test("refuses without storage", async () => {
  expect(await addPhoto(input, { ...deps(), storage: null })).toEqual({ error: "Photo storage isn't set up yet." });
});
test("reports busy when the queue is full", async () => {
  const queue = { run: async () => { throw new PhotoQueueFullError(); } };
  expect(await addPhoto(input, { ...deps(), queue })).toEqual({ error: "Busy saving photos. Try again in a moment." });
});
test("removes stored files when the list update fails", async () => {
  list.set = async () => { throw new Error("db down"); };
  const r = await addPhoto(input, deps());
  expect("error" in r).toBe(true);
  expect(storage.removed).toEqual(["https://p.example/products/abc-1700000000000.webp", "https://p.example/products/abc-1700000000000-sm.webp"]);
});
test("remove drops the URL first, then deletes both files", async () => { /* assert order: list.set before storage.remove */ });
test("removes only the large file for an unsized photo", async () => {
  list.urls = ["/items/hummingbird-cake.webp"];
  await removePhoto({ url: "/items/hummingbird-cake.webp" }, deps());
  expect(storage.removed).toEqual(["/items/hummingbird-cake.webp"]);
});
test("remove refuses a URL not in the list", async () => {
  expect(await removePhoto({ url: "https://p.example/products/gone.webp" }, deps())).toEqual({ error: "The photos changed. Refresh and try again." });
});
test("reorder accepts the same set in a new order", async () => { /* [a,b,c] → [c,a,b] saved */ });
test("reorder refuses a changed list", async () => {
  list.urls = [a, b, c];
  expect(await reorderPhotos({ urls: [c, a] }, deps())).toEqual({ error: "The photos changed. Refresh and try again." });
  expect(await reorderPhotos({ urls: [c, a, d] }, deps())).toEqual({ error: "The photos changed. Refresh and try again." });
  expect(await reorderPhotos({ urls: [a, a, b] }, deps())).toEqual({ error: "The photos changed. Refresh and try again." });
});
test("unknown owner returns notFound", async () => {
  list.get = async () => null;
  expect(await reorderPhotos({ urls: [] }, deps())).toEqual({ error: "This item no longer exists — refresh the page." });
});
```

- [ ] **Step 2: Run and confirm failure**: `npx vitest run lib/__tests__/photo-list.test.ts`
- [ ] **Step 3: Implement `lib/admin/photo-list.ts`** with the interfaces above. It must not import `server-only` dependencies directly; everything comes in through deps.
- [ ] **Step 4: Run and confirm pass.**
- [ ] **Step 5: Commit**: `git commit -m "feat(admin): shared photo list rules"`

---

### Task 5: Product photos on the server

**Files:**
- Modify: `lib/admin/products.ts` (remove `uploadProductPhoto`, `getImage`/`setImage` and `PhotoDeps`; `insert` no longer takes `image_url`, so new items start with an empty `photo_urls`; `deleteProduct` removes every photo with `removePhotoFiles` after the row is gone; `ProductRepo` gains `getPhotos(id: string): Promise<string[] | null>` and `setPhotos(id: string, urls: string[]): Promise<void>`)
- Modify: `lib/admin/products-repo.ts` (implement `getPhotos`/`setPhotos` on `photo_urls`)
- Modify: `app/admin/(protected)/menu/actions.ts`
- Modify: `lib/__tests__/admin-products.test.ts`

**Interfaces:**
- Consumes: Task 3 and Task 4 exports.
- Produces (server actions, all `requireStaff()` then `refreshSite()`):
  - `addProductPhotoAction(formData: FormData): Promise<PhotoListResult>` (fields `id`, `photo`)
  - `removeProductPhotoAction(input: { id: string; url: string }): Promise<PhotoListResult>`
  - `reorderProductPhotosAction(input: { id: string; urls: string[] }): Promise<PhotoListResult>`
  - `uploadProductPhotoAction` is deleted.

Each action builds `list` as `{ get: () => repo.getPhotos(id), set: (urls) => repo.setPhotos(id, urls) }`, with `storage: uploadStorage()` for add and `photoStorage()` for remove, `resize: resizePhotoPair`, `queue: photoQueue`, and `notFound: NOT_FOUND`.

- [ ] **Step 1: Update the tests**: replace the `uploadProductPhoto` tests; add `new items start with no photos` (inserted row has no `image_url` key) and `deleting an item removes all its photos, large and small` (row with `photo_urls` `[products/a-1.webp, /items/old.webp]` → removed `[…a-1.webp, …a-1-sm.webp, /items/old.webp]`, after the delete).
- [ ] **Step 2: Run and confirm failure**: `npx vitest run lib/__tests__/admin-products.test.ts`
- [ ] **Step 3: Implement** the repo, logic and action changes.
- [ ] **Step 4: Run and confirm pass**: `npx vitest run lib/__tests__/admin-products.test.ts` then `npx tsc --noEmit`. Type errors are expected only in UI files that Tasks 7 to 9 replace (`ProductPhotoUploader`, the admin menu page, `MenuItemRow`); fix the admin menu list now by passing `item.photo_urls[0] ?? null` to `ProductPhoto`.
- [ ] **Step 5: Commit**: `git commit -m "feat(admin): product photo lists on the server"`

---

### Task 6: Hero photos on the server

**Files:**
- Modify: `lib/admin/settings-repo.ts` (add `getHeroPhotos(): Promise<string[]>`, `setHeroPhotos(urls: string[]): Promise<void>`; `loadSettingsAdmin` returns `hero_photo_urls` in `settings`)
- Modify: `app/admin/(protected)/settings/actions.ts`
- Modify: `lib/admin/settings-tabs.ts` (`SETTINGS_TABS` becomes `["ordering", "home", "pickup", "payment", "contact"]`)
- Test: `lib/__tests__/admin-settings.test.ts` (tab parsing)

**Interfaces:**
- Produces:
  - `addHeroPhotoAction(formData: FormData): Promise<PhotoListResult>` (field `photo`; `kind: "hero"`, `ownerId: null`)
  - `removeHeroPhotoAction(input: { url: string }): Promise<PhotoListResult>`
  - `reorderHeroPhotosAction(input: { urls: string[] }): Promise<PhotoListResult>`
  - `notFound` for hero: `"Settings couldn't be loaded. Refresh the page."` (`get` never returns null in practice)

- [ ] **Step 1: Add the failing test**: `parseSettingsTab("home")` returns `"home"`.
- [ ] **Step 2: Run and confirm failure**: `npx vitest run lib/__tests__/admin-settings.test.ts`
- [ ] **Step 3: Implement** the repo methods, actions and tab.
- [ ] **Step 4: Run and confirm pass**, plus `npx tsc --noEmit` (errors only in UI files from later tasks; `SettingsTabs` needs a "Home page" label for the new tab, added here).
- [ ] **Step 5: Commit**: `git commit -m "feat(admin): hero photo list on the server"`

---

### Task 7: Admin photo editor

**Files:**
- Create: `components/admin/PhotoListEditor.tsx` (client)
- Modify: `components/admin/ProductPhoto.tsx` (renders sized photos with `smallPhotoUrl` and `unoptimized`; unsized URLs unchanged)
- Modify: `app/admin/(protected)/menu/[id]/page.tsx` (use the editor instead of `ProductPhotoUploader`)
- Modify: `app/admin/(protected)/settings/page.tsx` (`home` panel renders the editor for hero photos)
- Delete: `components/admin/ProductPhotoUploader.tsx`
- Modify: `e2e/admin-menu.spec.ts` (upload now appends to `photo_urls`, key matches `/\/products\/[0-9a-f-]+-\d+\.webp$/`, and the `-sm` file responds 200)
- Test: `components/admin/__tests__/photo-list-editor.test.tsx`

**Interfaces:**
- Consumes: the Task 5 and Task 6 actions; `realPhotos`, `PHOTO_LIST_MAX`.
- Produces: `PhotoListEditor({ title, description, urls, firstLabel, actions }: { title: string; description: string; urls: string[]; firstLabel: "Main photo" | "Shown first"; actions: { add(formData: FormData): Promise<PhotoListResult>; remove(url: string): Promise<PhotoListResult>; reorder(urls: string[]): Promise<PhotoListResult> } })`. The product page passes closures that bind `id`, defined in a small client wrapper in the page's folder, since server-action closures are created on the client.

Behaviour: a thumbnail grid in order with the first labelled; move left / move right / remove (confirm) on each, all at least 44px; "Add photos" accepts multiple files and uploads them **one at a time**. Every file goes through `compressReceipt` first so input never exceeds 2400px, and a status line reads "Uploading 2 of 4…". A failed file shows its error, and the loop continues with the next. Add is disabled with the note "You can add up to 6 photos." at 6. Hero description: "Landscape photos work best. The middle of each photo shows on phones."

- [ ] **Step 1: Write the failing static-render tests** (`renderToStaticMarkup`)

```tsx
test("labels the first photo and shows move and remove controls", () => {
  const html = renderToStaticMarkup(<PhotoListEditor {...props} urls={[a, b]} firstLabel="Main photo" />);
  expect(html).toContain("Main photo");
  expect(html.match(/aria-label="Remove photo/g)).toHaveLength(2);
});
test("disables adding at 6 photos", () => {
  const html = renderToStaticMarkup(<PhotoListEditor {...props} urls={sixUrls} />);
  expect(html).toMatch(/<button[^>]*disabled[^>]*>[^<]*Add photos/);
  expect(html).toContain("You can add up to 6 photos.");
});
```

- [ ] **Step 2: Run and confirm failure**: `npx vitest run components/admin/__tests__/photo-list-editor.test.tsx`
- [ ] **Step 3: Implement** the editor, wire both pages, and update `ProductPhoto` and the e2e spec.
- [ ] **Step 4: Verify**: the tests pass; `npx tsc --noEmit` is clean apart from storefront files from Tasks 8 and 9. Then, with `npm run dev`, upload 4 photos to a product and 2 to the hero, move one, remove one, and check the database lists and the local storage bucket (both sizes present, removed files gone).
- [ ] **Step 5: Commit**: `git commit -m "feat(admin): photo list editor for products and the hero"`

---

### Task 8: Product rows and pop-up carousel

**Files:**
- Modify: `components/shop/ItemPhoto.tsx` (`src` as today; sized photos render with `unoptimized` at the size the caller asks for: new prop `variant: "small" | "large"`)
- Create: `components/shop/ProductPhotoCarousel.tsx` (client)
- Modify: `components/shop/MenuItemRow.tsx`
- Test: `components/shop/__tests__/product-photo-carousel.test.tsx`

**Interfaces:**
- Consumes: `realPhotos`, `smallPhotoUrl`, `isSizedPhoto`; shadcn `Carousel`, `CarouselContent`, `CarouselItem`, `CarouselPrevious`, `CarouselNext`, `CarouselApi`.
- Produces: `ProductPhotoCarousel({ urls, name }: { urls: string[]; name: string })`

Row: `photos = realPhotos(item.photo_urls)`; the thumbnail shows `photos[0]` with `variant="small"`. When `photos.length > 1`, a small count badge "1/4" sits on the thumbnail corner (`aria-hidden`; the button's label becomes "View 4 photos of {name}"). The pop-up opens only when `photos.length > 0` and contains `ProductPhotoCarousel` (large files; first eager, the rest `loading="lazy"`). The carousel has dots below; arrows from `sm` up; an `sr-only` `aria-live="polite"` "Photo 2 of 4"; arrow keys via Embla's focus handling. With 1 photo: no arrows, dots or live text.

- [ ] **Step 1: Write the failing tests**

```tsx
test("one photo: no arrows or dots", () => {
  const html = renderToStaticMarkup(<ProductPhotoCarousel urls={[a]} name="Cookie Jar" />);
  expect(html).not.toContain("Next slide");
  expect(html).not.toContain('aria-label="Go to photo');
});
test("several photos: arrows, a dot per photo and a position label", () => {
  const html = renderToStaticMarkup(<ProductPhotoCarousel urls={[a, b, c]} name="Cookie Jar" />);
  expect(html).toContain("Next slide");
  expect(html.match(/aria-label="Go to photo \d"/g)).toHaveLength(3);
  expect(html).toContain("Photo 1 of 3");
});
```

- [ ] **Step 2: Run and confirm failure**: `npx vitest run components/shop/__tests__/product-photo-carousel.test.tsx`
- [ ] **Step 3: Implement** the carousel, the `ItemPhoto` variant and the row changes.
- [ ] **Step 4: Verify**: the tests pass; then at 375px and 1280px in the dev server, swipe and click through a 4-photo product, check the badge, and check a 0-photo product shows "Photo coming soon" and doesn't open. In the network panel, confirm the menu loads the `-sm.webp` files directly (no `/_next/image` requests for sized photos).
- [ ] **Step 5: Commit**: `git commit -m "feat(shop): product photo carousel"`

---

### Task 9: Hero slideshow and release notes

**Files:**
- Create: `lib/photos/slideshow.ts`
- Create: `components/shop/HeroSlideshow.tsx` (client)
- Modify: `app/(shop)/page.tsx` (remove the "View our menu" link and `ArrowDown`; render `HeroSlideshow` with `realPhotos(settings.hero_photo_urls)`; render nothing for the hero when the list is empty)
- Modify: `app/(shop)/__tests__/home-dates-line.test.tsx` (drop the "View our menu" assertion; settings mock gains `hero_photo_urls: []`)
- Modify: `README.md` (Deploy on Render: R2 setup steps and the release order from the spec)
- Test: `lib/__tests__/slideshow.test.ts`, `components/shop/__tests__/hero-slideshow.test.tsx`

**Interfaces:**
- Produces:
  - `SLIDE_INTERVAL_MS = 6000`, `FADE_MS = 1000`
  - `nextSlide(index: number, count: number): number`
  - `shouldAutoplay(state: { count: number; reducedMotion: boolean; userPaused: boolean; hovered: boolean; focused: boolean; hidden: boolean; userPlayed: boolean }): boolean`: false when `count < 2`, the visitor paused it, or it's hovered, focused or hidden; with `reducedMotion`, true only when `userPlayed`
  - `HeroSlideshow({ urls }: { urls: string[] })`

Rendering: the photos are stacked in one box, `aspect-[4/3] md:aspect-[21/9] md:rounded-[22px]`, inside the existing `max-w-6xl md:px-4` wrapper. Each is a plain `<img>` with `srcSet="{small} 1200w, {large} 2400w"` and `sizes="(min-width: 1152px) 1120px, 100vw"` for sized photos, `alt=""` and `object-cover`. The first is eager with `fetchPriority="high"`; the rest are lazy, and the next one is switched to eager one slide ahead. The fade is opacity only, `FADE_MS`, and disabled under reduced motion. The region is `role="region" aria-label="Bakery photos"`, with a pause/play button bottom-right (44px, "Pause slideshow" / "Play slideshow") rendered only when `urls.length > 1`.

- [ ] **Step 1: Write the failing tests**

```ts
test("wraps to the first slide", () => { expect(nextSlide(2, 3)).toBe(0); expect(nextSlide(0, 3)).toBe(1); });
test("autoplays only with 2+ photos and nothing stopping it", () => {
  const base = { count: 3, reducedMotion: false, userPaused: false, hovered: false, focused: false, hidden: false, userPlayed: false };
  expect(shouldAutoplay(base)).toBe(true);
  expect(shouldAutoplay({ ...base, count: 1 })).toBe(false);
  for (const k of ["userPaused", "hovered", "focused", "hidden"] as const) expect(shouldAutoplay({ ...base, [k]: true })).toBe(false);
});
test("reduced motion waits for the visitor to press play", () => {
  const base = { count: 3, reducedMotion: true, userPaused: false, hovered: false, focused: false, hidden: false, userPlayed: false };
  expect(shouldAutoplay(base)).toBe(false);
  expect(shouldAutoplay({ ...base, userPlayed: true })).toBe(true);
});
```

```tsx
test("one photo: no pause button", () => {
  expect(renderToStaticMarkup(<HeroSlideshow urls={[a]} />)).not.toContain("slideshow");
});
test("several photos: labelled region and a pause button", () => {
  const html = renderToStaticMarkup(<HeroSlideshow urls={[a, b]} />);
  expect(html).toContain('aria-label="Bakery photos"');
  expect(html).toContain("Pause slideshow");
});
```

Add to `home-dates-line.test.tsx`: `no hero photos: no hero and no menu button` (the HTML contains neither "Bakery photos" nor "View our menu").

- [ ] **Step 2: Run and confirm failure**: `npx vitest run lib/__tests__/slideshow.test.ts components/shop/__tests__/hero-slideshow.test.tsx "app/(shop)/__tests__/home-dates-line.test.tsx"`
- [ ] **Step 3: Implement** the slideshow, the page change and the README section.
- [ ] **Step 4: Verify**: run `npx vitest run --exclude "**/*.int.test.ts"`, `npx tsc --noEmit` and `npx eslint`, all clean. In the dev server, at 375px and 1280px: the hero fades every 6 seconds; pause stops it; hovering pauses it; with motion turned off (devtools rendering emulation) it stays still until play is pressed. With 0 hero photos, the dates line follows the title directly.
- [ ] **Step 5: Commit**: `git commit -m "feat(shop): rotating hero slideshow"`

---

## After this branch (not tasks here)

- Release: set up R2 in Cloudflare and the five `R2_*` variables in Render, apply `0011` with `npx supabase db push`, deploy, then check the menu, the admin uploads and the Render memory graph.
- Later release: add `0012_drop_item_image_url.sql` and remove `image_url` from the seeds and types. Do not add it to this branch: `db push` would apply it together with `0011`.
