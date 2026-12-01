import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { PhotoListEditor } from "@/components/admin/PhotoListEditor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const a = "https://photos.example.com/products/abc-1700000000000.webp";
const b = "https://photos.example.com/products/abc-1700000000001.webp";
const sixUrls = [1, 2, 3, 4, 5, 6].map((n) => `https://photos.example.com/products/abc-170000000000${n}.webp`);

const actions = {
  add: async () => ({ ok: true as const, urls: [] }),
  remove: async () => ({ ok: true as const, urls: [] }),
  reorder: async () => ({ ok: true as const, urls: [] }),
};

const props = {
  title: "Photos",
  description: "Use well-lit photos of the real bake.",
  actions,
};

describe("PhotoListEditor", () => {
  test("labels the first photo and shows move and remove controls", () => {
    const html = renderToStaticMarkup(<PhotoListEditor {...props} urls={[a, b]} firstLabel="Main photo" />);
    expect(html).toContain("Main photo");
    expect(html.match(/aria-label="Remove photo/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Move photo 2 earlier"');
    expect(html).toContain('aria-label="Move photo 1 later"');
  });

  // Matches the real disabled attribute only: the button classes also contain "disabled:" variants.
  const disabledAddButton = /<button(?=[^>]*\sdisabled="")[^>]*>[^<]*Add photos/;

  test("disables adding at 6 photos", () => {
    const html = renderToStaticMarkup(<PhotoListEditor {...props} urls={sixUrls} firstLabel="Shown first" />);
    expect(html).toMatch(disabledAddButton);
    expect(html).toContain("You can add up to 6 photos.");
  });

  test("keeps adding available below 6 photos", () => {
    const html = renderToStaticMarkup(<PhotoListEditor {...props} urls={[a]} firstLabel="Shown first" />);
    expect(html).not.toMatch(disabledAddButton);
    expect(html).not.toContain("You can add up to 6 photos.");
  });

  test("shows the first-photo label only once", () => {
    const html = renderToStaticMarkup(<PhotoListEditor {...props} urls={[a, b]} firstLabel="Shown first" />);
    expect(html.match(/Shown first/g)).toHaveLength(1);
  });
});
