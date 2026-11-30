import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { HeroSlideshow } from "@/components/shop/HeroSlideshow";

const a = "https://photos.example.com/hero/1700000000000.webp";
const b = "https://photos.example.com/hero/1700000000001.webp";

describe("HeroSlideshow", () => {
  test("one photo: no pause button", () => {
    expect(renderToStaticMarkup(<HeroSlideshow urls={[a]} />)).not.toContain("slideshow");
  });

  test("several photos: labelled region and a pause button", () => {
    const html = renderToStaticMarkup(<HeroSlideshow urls={[a, b]} />);
    expect(html).toContain('aria-label="Bakery photos"');
    expect(html).toContain("Pause slideshow");
    expect(html).toContain('aria-label="Pause slideshow"');
  });

  test("sized photos get a small and large srcSet, not the optimizer", () => {
    const html = renderToStaticMarkup(<HeroSlideshow urls={[a, b]} />);
    expect(html).toContain(
      `srcSet="https://photos.example.com/hero/1700000000000-sm.webp 1200w, ${a} 2400w"`,
    );
    expect(html).not.toContain("/_next/image");
  });
});
