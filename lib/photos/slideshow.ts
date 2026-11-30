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

/**
 * Autoplays only with 2+ photos and nothing stopping it: the visitor paused it, or it is
 * hovered, focused or in a hidden tab. With reduced motion on, it waits for the visitor to press play.
 */
export function shouldAutoplay(state: AutoplayState): boolean {
  if (state.count < 2) return false;
  if (state.userPaused || state.hovered || state.focused || state.hidden) return false;
  if (state.reducedMotion) return state.userPlayed;
  return true;
}
