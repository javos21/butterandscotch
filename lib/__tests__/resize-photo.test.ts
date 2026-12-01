import { describe, expect, test, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));
import { resizePhotoPair } from "@/lib/storage/resize-photo";

const input3000x2000 = await sharp({
  create: { width: 3000, height: 2000, channels: 3, background: "#c08040" },
})
  .jpeg()
  .toBuffer();

const input400x300 = await sharp({
  create: { width: 400, height: 300, channels: 3, background: "#c08040" },
})
  .jpeg()
  .toBuffer();

// 36 million pixels: over the 30 million cap, so it is refused before decoding.
const input6000x6000 = await sharp({
  create: { width: 6000, height: 6000, channels: 3, background: "#c08040" },
})
  .png()
  .toBuffer();

describe("resizePhotoPair", () => {
  test("makes a large and a small WebP within the product sizes", async () => {
    const { large, small } = await resizePhotoPair(input3000x2000, "product");
    expect(await sharp(large).metadata()).toMatchObject({ format: "webp", width: 1600, height: 1067 });
    expect(await sharp(small).metadata()).toMatchObject({ format: "webp", width: 480, height: 320 });
  });

  test("never enlarges a small photo", async () => {
    const { large } = await resizePhotoPair(input400x300, "hero");
    expect((await sharp(large).metadata()).width).toBe(400);
  });

  test("refuses an image over the pixel cap before decoding it", async () => {
    await expect(resizePhotoPair(input6000x6000, "product")).rejects.toThrow();
  });
});
