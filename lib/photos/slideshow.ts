/**
 * Hero slideshow timing and autoplay rules. Plain functions with no React, so the
 * component just feeds in what it observes and renders the result.
 */

export const SLIDE_INTERVAL_MS = 6000;
export const FADE_MS = 1000;

/** The slide after `index`, wrapping back to the first. */
export function nextSlide(index: number, count: number): number {
  return (index + 1) % count;
}

export type AutoplayState = {
  count: number;
  reducedMotion: boolean;
  userPaused: boolean;
  hovered: boolean;
  focused: boolean;
  hidden: boolean;
  userPlayed: boolean;
};

export type IntentState = Pick<AutoplayState, "reducedMotion" | "userPaused" | "userPlayed">;

/**
 * The visitor's intent, ignoring hover, focus and tab visibility: the slideshow should run
 * unless they paused it, or, under reduced motion, unless they have not pressed play yet.
 */
export function wantsToPlay(state: IntentState): boolean {
  return !state.userPaused && (!state.reducedMotion || state.userPlayed);
}

/** The visitor pressed the pause/play button: pause if they want it playing, otherwise play. */
export function togglePlay(state: IntentState): { userPaused: boolean; userPlayed: boolean } {
  if (wantsToPlay(state)) return { userPaused: true, userPlayed: state.userPlayed };
  return { userPaused: false, userPlayed: true };
}

/**
 * Autoplays only with 2+ photos, the visitor wanting it, and nothing stopping it: hovered,
 * focused or in a hidden tab.
 */
export function shouldAutoplay(state: AutoplayState): boolean {
  if (state.count < 2) return false;
  if (state.hovered || state.focused || state.hidden) return false;
  return wantsToPlay(state);
}

/**
 * The slide indexes whose photos may download: everything already loaded, the current slide,
 * and the next slide only while playing (so it is ready before the fade). Photos never unload.
 */
export function slidesToLoad(loaded: number[], current: number, count: number, playing: boolean): number[] {
  if (count <= 0) return [];
  const wanted = new Set(loaded.filter((i) => i >= 0 && i < count));
  wanted.add(current % count);
  if (playing) wanted.add(nextSlide(current % count, count));
  return [...wanted].sort((x, y) => x - y);
}
