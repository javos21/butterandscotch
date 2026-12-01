import { describe, expect, test } from "vitest";
import { nextSlide, shouldAutoplay, slidesToLoad, togglePlay, wantsToPlay } from "@/lib/photos/slideshow";

describe("hero slideshow intent", () => {
  test("wantsToPlay is true by default, false after a pause", () => {
    expect(wantsToPlay({ reducedMotion: false, userPaused: false, userPlayed: false })).toBe(true);
    expect(wantsToPlay({ reducedMotion: false, userPaused: true, userPlayed: false })).toBe(false);
  });

  test("under reduced motion wantsToPlay is false until played", () => {
    expect(wantsToPlay({ reducedMotion: true, userPaused: false, userPlayed: false })).toBe(false);
    expect(wantsToPlay({ reducedMotion: true, userPaused: false, userPlayed: true })).toBe(true);
  });

  test("togglePlay pauses when playing and plays when paused", () => {
    expect(togglePlay({ reducedMotion: false, userPaused: false, userPlayed: false })).toEqual({ userPaused: true, userPlayed: false });
    expect(togglePlay({ reducedMotion: false, userPaused: true, userPlayed: false })).toEqual({ userPaused: false, userPlayed: true });
  });

  test("under reduced motion the first press plays and the second pauses", () => {
    const first = togglePlay({ reducedMotion: true, userPaused: false, userPlayed: false });
    expect(first).toEqual({ userPaused: false, userPlayed: true });
    const second = togglePlay({ reducedMotion: true, ...first });
    expect(second).toEqual({ userPaused: true, userPlayed: true });
  });
});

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

describe("hero slideshow photos to load", () => {
  test("starts with only the first photo", () => {
    expect(slidesToLoad([0], 0, 3, false)).toEqual([0]);
  });

  test("when playing it adds the next photo, wrapping", () => {
    expect(slidesToLoad([0], 0, 3, true)).toEqual([0, 1]);
    expect(slidesToLoad([0, 1, 2], 2, 3, true)).toEqual([0, 1, 2]);
    expect(slidesToLoad([0, 2], 2, 3, true)).toEqual([0, 2]);
  });

  test("when not playing it does not add the next photo", () => {
    expect(slidesToLoad([0], 0, 3, false)).toEqual([0]);
  });

  test("always adds the current photo", () => {
    expect(slidesToLoad([0], 1, 3, false)).toEqual([0, 1]);
    expect(slidesToLoad([0], 2, 3, true)).toEqual([0, 2]);
  });

  test("keeps what is already loaded and drops nothing", () => {
    expect(slidesToLoad([0, 1], 1, 3, false)).toEqual([0, 1]);
  });
});
