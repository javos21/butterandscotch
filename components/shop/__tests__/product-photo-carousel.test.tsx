import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ItemPhoto } from "@/components/shop/ItemPhoto";
import { ProductPhotoCarousel } from "@/components/shop/ProductPhotoCarousel";

const a = "https://photos.example.com/products/abc-1700000000000.webp";
const b = "https://photos.example.com/products/abc-1700000000001.webp";
const c = "https://photos.example.com/products/abc-1700000000002.webp";
const legacy = "/items/hummingbird-cake.webp";

describe("ItemPhoto variants", () => {
  test("a sized photo in the row uses the small file, unoptimized", () => {
    const html = renderToStaticMarkup(
      <ItemPhoto src={a} name="Cake" sizes="112px" variant="small" className="aspect-square" />,
    );
    expect(html).toContain(`src="https://photos.example.com/products/abc-1700000000000-sm.webp"`);
    expect(html).not.toContain("/_next/image");
  });

  test("a sized photo in the pop-up uses the large file, unoptimized", () => {
    const html = renderToStaticMarkup(
      <ItemPhoto src={a} name="Cake" sizes="640px" variant="large" className="aspect-[4/3]" />,
    );
    expect(html).toContain(`src="${a}"`);
    expect(html).not.toContain("-sm.webp");
    expect(html).not.toContain("/_next/image");
  });

  test("a legacy unsized photo keeps going through the optimizer", () => {
    const html = renderToStaticMarkup(
      <ItemPhoto src={legacy} name="Cake" sizes="112px" variant="small" className="aspect-square" />,
    );
    expect(html).toContain("/_next/image");
  });
});

describe("ProductPhotoCarousel", () => {
  test("one photo: no arrows, no dots, no position text", () => {
    const html = renderToStaticMarkup(<ProductPhotoCarousel urls={[a]} name="Cookie Jar" />);
    expect(html).not.toContain("Next slide");
    expect(html).not.toContain("Previous slide");
    expect(html).not.toContain('aria-label="Go to photo');
    expect(html).not.toContain("Photo 1 of");
  });

  test("several photos: arrows, a dot per photo and a position label", () => {
    const html = renderToStaticMarkup(<ProductPhotoCarousel urls={[a, b, c]} name="Cookie Jar" />);
    expect(html).toContain("Next slide");
    expect(html).toContain("Previous slide");
    expect(html.match(/aria-label="Go to photo \d"/g)).toHaveLength(3);
    expect(html).toContain("Photo 1 of 3");
    expect(html).toContain('aria-live="polite"');
  });

  test("arrows are hidden below the sm breakpoint", () => {
    const html = renderToStaticMarkup(<ProductPhotoCarousel urls={[a, b]} name="Cookie Jar" />);
    expect(html).toContain("hidden sm:flex");
  });
});

describe("ItemPhoto loading", () => {
  test("priority makes the photo eager, without the deprecated next/image priority", () => {
    const html = renderToStaticMarkup(
      <ItemPhoto src={a} name="Cake" sizes="640px" variant="large" className="aspect-[4/3]" priority />,
    );
    expect(html).toContain('loading="eager"');
    expect(html).not.toContain('loading="lazy"');
  });

  test("without priority the photo stays lazy", () => {
    const html = renderToStaticMarkup(
      <ItemPhoto src={a} name="Cake" sizes="640px" variant="large" className="aspect-[4/3]" />,
    );
    expect(html).toContain('loading="lazy"');
  });
});
