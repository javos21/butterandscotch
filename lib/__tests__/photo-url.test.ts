import { expect, test } from "vitest";
import { isSizedPhoto, photoKeys, realPhotos, smallPhotoUrl } from "@/lib/photos/photo-url";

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

test("does not double the -sm suffix on a small file", () => {
  const small = "https://p.example/products/abc-1-sm.webp";
  expect(isSizedPhoto(small)).toBe(false);
  expect(smallPhotoUrl(small)).toBe(small);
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
