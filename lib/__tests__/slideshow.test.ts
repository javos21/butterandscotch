import { describe, expect, test } from "vitest";
import { nextSlide, shouldAutoplay } from "@/lib/photos/slideshow";

describe("hero slideshow", () => {
  test("wraps to the first slide", () => {
    expect(nextSlide(2, 3)).toBe(0);
    expect(nextSlide(0, 3)).toBe(1);
  });

  test("autoplays only with 2+ photos and nothing stopping it", () => {
    const base = { count: 3, reducedMotion: false, userPaused: false, hovered: false, focused: false, hidden: false, userPlayed: false };
    expect(shouldAutoplay(base)).toBe(true);
    expect(shouldAutoplay({ ...base, count: 1 })).toBe(false);
    for (const k of ["userPaused", "hovered", "focused", "hidden"] as const) {
      expect(shouldAutoplay({ ...base, [k]: true })).toBe(false);
    }
  });

  test("reduced motion waits for the visitor to press play", () => {
    const base = { count: 3, reducedMotion: true, userPaused: false, hovered: false, focused: false, hidden: false, userPlayed: false };
    expect(shouldAutoplay(base)).toBe(false);
    expect(shouldAutoplay({ ...base, userPlayed: true })).toBe(true);
  });
});
