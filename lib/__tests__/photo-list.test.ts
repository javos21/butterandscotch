import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  PHOTO_READ_ERROR,
  PHOTO_TYPE_ERROR,
  type PhotoFile,
  addPhoto,
  removePhoto,
  removePhotoFiles,
  reorderPhotos,
  type PhotoListDeps,
} from "@/lib/admin/photo-list";
import { PhotoQueueFullError } from "@/lib/storage/photo-queue";

const NOW = new Date(1700000000000);
const NOT_FOUND = "This item no longer exists — refresh the page.";

const A = "https://p.example/products/a-1.webp";
const B = "https://p.example/products/b-1.webp";
const C = "https://p.example/products/c-1.webp";
const D = "https://p.example/products/d-1.webp";
const SIX = [
  "https://p.example/products/1-1.webp",
  "https://p.example/products/2-1.webp",
  "https://p.example/products/3-1.webp",
  "https://p.example/products/4-1.webp",
  "https://p.example/products/5-1.webp",
  "https://p.example/products/6-1.webp",
];

const jpeg: PhotoFile = { name: "cake.jpg", type: "image/jpeg", size: 4, bytes: new Uint8Array([1, 2, 3, 4]).buffer };
const input = { kind: "product" as const, ownerId: "abc", file: jpeg };

type Fakes = ReturnType<typeof makeFakes>;

/** In-memory list and storage. `calls` records the order of list writes and file removals. */
function makeFakes() {
  const calls: string[] = [];
  const puts: { key: string; body: Buffer; contentType: string }[] = [];
  const removed: string[] = [];
  let failPutSuffix: string | null = null;

  const list = {
    urls: [] as string[],
    exists: true,
    failSet: false,
    async get(): Promise<string[] | null> {
      return list.exists ? [...list.urls] : null;
    },
    async set(urls: string[]): Promise<void> {
      calls.push("set");
      if (list.failSet) throw new Error("db down");
      list.urls = [...urls];
    },
  };

  const storage = {
    puts,
    removed,
    failPutSuffix: (suffix: string | null) => {
      failPutSuffix = suffix;
    },
    async put(key: string, body: Buffer, contentType: string): Promise<string> {
      if (failPutSuffix && key.endsWith(failPutSuffix)) throw new Error("r2 down");
      puts.push({ key, body, contentType });
      return `https://p.example/${key}`;
    },
    async remove(url: string): Promise<void> {
      calls.push(`remove ${url}`);
      removed.push(url);
    },
  };

  return { calls, list, storage };
}

function makeDeps(fakes: Fakes, overrides: Partial<PhotoListDeps> = {}): PhotoListDeps {
  return {
    list: fakes.list,
    storage: fakes.storage,
    resize: async () => ({ large: Buffer.from("large"), small: Buffer.from("small") }),
    queue: {
      run<T>(job: () => Promise<T>): Promise<T> {
        return job();
      },
    },
    now: () => NOW,
    notFound: NOT_FOUND,
    ...overrides,
  };
}

/** removePhoto takes a non-null storage, since removal does not depend on R2 being set up. */
function removeDeps() {
  return { list: fakes.list, storage: fakes.storage, notFound: NOT_FOUND };
}

let fakes: Fakes;

beforeEach(() => {
  fakes = makeFakes();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("addPhoto", () => {
  test("adds a photo: stores large and small, appends the large URL", async () => {
    const r = await addPhoto(input, makeDeps(fakes));
    expect(fakes.storage.puts.map((p) => p.key)).toEqual([
      "products/abc-1700000000000.webp",
      "products/abc-1700000000000-sm.webp",
    ]);
    expect(fakes.storage.puts.map((p) => p.contentType)).toEqual(["image/webp", "image/webp"]);
    expect(r).toEqual({ ok: true, urls: ["https://p.example/products/abc-1700000000000.webp"] });
    expect(fakes.list.urls).toEqual(["https://p.example/products/abc-1700000000000.webp"]);
  });

  test("uses the hero folder with no owner id for the hero", async () => {
    await addPhoto({ kind: "hero", ownerId: null, file: jpeg }, makeDeps(fakes));
    expect(fakes.storage.puts.map((p) => p.key)).toEqual(["hero/1700000000000.webp", "hero/1700000000000-sm.webp"]);
  });

  test("refuses the 7th photo before storing anything", async () => {
    fakes.list.urls = SIX;
    expect(await addPhoto(input, makeDeps(fakes))).toEqual({ error: "You can add up to 6 photos." });
    expect(fakes.storage.puts).toEqual([]);
  });

  test("refuses without storage", async () => {
    expect(await addPhoto(input, { ...makeDeps(fakes), storage: null })).toEqual({
      error: "Photo storage isn't set up yet.",
    });
  });

  test("refuses a file that is not a JPG, PNG or WEBP photo", async () => {
    const gif = { ...jpeg, type: "image/gif" };
    expect(await addPhoto({ ...input, file: gif }, makeDeps(fakes))).toEqual({ error: PHOTO_TYPE_ERROR });
    expect(fakes.storage.puts).toEqual([]);
  });

  test("reports busy when the queue is full", async () => {
    const queue = {
      run: async () => {
        throw new PhotoQueueFullError();
      },
    };
    expect(await addPhoto(input, { ...makeDeps(fakes), queue })).toEqual({
      error: "Busy saving photos. Try again in a moment.",
    });
    expect(fakes.storage.puts).toEqual([]);
  });

  test("reports an unreadable file when resizing fails", async () => {
    const resize = async () => {
      throw new Error("not an image");
    };
    expect(await addPhoto(input, { ...makeDeps(fakes), resize })).toEqual({ error: PHOTO_READ_ERROR });
    expect(fakes.storage.puts).toEqual([]);
  });

  test("reports an unknown owner before storing anything", async () => {
    fakes.list.exists = false;
    expect(await addPhoto(input, makeDeps(fakes))).toEqual({ error: NOT_FOUND });
    expect(fakes.storage.puts).toEqual([]);
  });

  test("removes stored files when the list update fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakes.list.failSet = true;
    const r = await addPhoto(input, makeDeps(fakes));
    expect(r).toEqual({ error: "Couldn't save the photo. Try again." });
    expect(fakes.storage.removed).toEqual([
      "https://p.example/products/abc-1700000000000.webp",
      "https://p.example/products/abc-1700000000000-sm.webp",
    ]);
  });

  test("removes the large file when the small file cannot be stored", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakes.storage.failPutSuffix("-sm.webp");
    const r = await addPhoto(input, makeDeps(fakes));
    expect(r).toEqual({ error: "Couldn't save the photo. Try again." });
    expect(fakes.list.urls).toEqual([]);
    expect(fakes.storage.removed).toContain("https://p.example/products/abc-1700000000000.webp");
  });
});

describe("removePhoto", () => {
  test("remove drops the URL first, then deletes both files", async () => {
    fakes.list.urls = [A, B];
    const r = await removePhoto({ url: A }, removeDeps());
    expect(r).toEqual({ ok: true, urls: [B] });
    expect(fakes.calls).toEqual(["set", `remove ${A}`, "remove https://p.example/products/a-1-sm.webp"]);
  });

  test("removes only the large file for an unsized photo", async () => {
    fakes.list.urls = ["/items/hummingbird-cake.webp"];
    await removePhoto({ url: "/items/hummingbird-cake.webp" }, removeDeps());
    expect(fakes.storage.removed).toEqual(["/items/hummingbird-cake.webp"]);
  });

  test("remove refuses a URL not in the list", async () => {
    expect(await removePhoto({ url: "https://p.example/products/gone.webp" }, removeDeps())).toEqual({
      error: "The photos changed. Refresh and try again.",
    });
    expect(fakes.calls).toEqual([]);
  });
});

describe("reorderPhotos", () => {
  test("reorder accepts the same set in a new order", async () => {
    fakes.list.urls = [A, B, C];
    expect(await reorderPhotos({ urls: [C, A, B] }, makeDeps(fakes))).toEqual({ ok: true, urls: [C, A, B] });
    expect(fakes.list.urls).toEqual([C, A, B]);
  });

  test("reorder refuses a changed list", async () => {
    fakes.list.urls = [A, B, C];
    expect(await reorderPhotos({ urls: [C, A] }, makeDeps(fakes))).toEqual({
      error: "The photos changed. Refresh and try again.",
    });
    expect(await reorderPhotos({ urls: [C, A, D] }, makeDeps(fakes))).toEqual({
      error: "The photos changed. Refresh and try again.",
    });
    expect(await reorderPhotos({ urls: [A, A, B] }, makeDeps(fakes))).toEqual({
      error: "The photos changed. Refresh and try again.",
    });
    expect(fakes.list.urls).toEqual([A, B, C]);
    expect(fakes.calls).toEqual([]);
  });

  test("unknown owner returns notFound", async () => {
    fakes.list.exists = false;
    expect(await reorderPhotos({ urls: [] }, makeDeps(fakes))).toEqual({ error: NOT_FOUND });
  });
});

describe("removePhotoFiles", () => {
  test("removes the large and small files of a sized photo", async () => {
    await removePhotoFiles(fakes.storage, "https://p.example/hero/1-1.webp");
    expect(fakes.storage.removed).toEqual(["https://p.example/hero/1-1.webp", "https://p.example/hero/1-1-sm.webp"]);
  });

  test("logs and continues when one removal fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const storage = {
      async remove(url: string): Promise<void> {
        if (url.endsWith("-sm.webp")) throw new Error("r2 down");
        fakes.storage.removed.push(url);
      },
    };
    await expect(removePhotoFiles(storage, "https://p.example/hero/1-1.webp")).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledWith("[photos] failed to remove a photo file", expect.any(Error));
  });
});
