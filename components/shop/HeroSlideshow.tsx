"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState, type FocusEvent } from "react";
import { FADE_MS, SLIDE_INTERVAL_MS, nextSlide, shouldAutoplay, togglePlay, wantsToPlay } from "@/lib/photos/slideshow";
import { isSizedPhoto, smallPhotoUrl } from "@/lib/photos/photo-url";

const SIZES = "(min-width: 1152px) 1120px, 100vw";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * The home page hero: the owner's photos, one at a time in a stacked box that fades every
 * few seconds. Sized photos load directly (not through the image optimizer) at two widths.
 * A pause/play button shows when there is more than one photo.
 */
export function HeroSlideshow({ urls }: { urls: string[] }) {
  const count = urls.length;
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [userPlayed, setUserPlayed] = useState(false);

  const playing = shouldAutoplay({ count, reducedMotion, userPaused, hovered, focused, hidden, userPlayed });
  // The button follows the visitor's intent, not the effective state: hovering or focusing it must not flip its label.
  const intent = wantsToPlay({ reducedMotion, userPaused, userPlayed });

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => setHidden(document.visibilityState === "hidden");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(REDUCED_MOTION);
    const onChange = () => setReducedMotion(query.matches);
    onChange();
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setIndex((i) => nextSlide(i, count)), SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playing, count]);

  if (count === 0) return null;

  const current = index % count;
  const upcoming = nextSlide(current, count);

  const onFocus = (event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setFocused(true);
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setFocused(false);
  };

  const onPlayToggle = () => {
    const next = togglePlay({ reducedMotion, userPaused, userPlayed });
    setUserPaused(next.userPaused);
    setUserPlayed(next.userPlayed);
  };

  return (
    <section
      role="region"
      aria-label="Bakery photos"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={onFocus}
      onBlur={onBlur}
      className="relative mx-auto mt-6 max-w-6xl md:px-4"
    >
      <div className="relative overflow-hidden aspect-[4/3] md:aspect-[21/9] md:rounded-[22px] bg-cream-warm">
        {urls.map((url, i) => {
          const sized = isSizedPhoto(url);
          const loading = i === current || i === upcoming ? ("eager" as const) : ("lazy" as const);
          const visible = i === current;
          const className = `absolute inset-0 h-full w-full object-cover ${reducedMotion ? "" : "transition-opacity"} ${
            visible ? "opacity-100" : "opacity-0"
          }`;
          const style = reducedMotion ? undefined : { transitionDuration: `${FADE_MS}ms` };
          const fetchPriority = i === 0 ? ("high" as const) : undefined;
          const ariaHidden = visible ? undefined : true;
          // Sized photos are served as-is from storage at two widths; the optimizer must not resize them.
          return sized ? (
            // eslint-disable-next-line @next/next/no-img-element -- sized photos are pre-resized in storage; the optimizer would resize them per view
            <img
              key={url}
              src={url}
              srcSet={`${smallPhotoUrl(url)} 1200w, ${url} 2400w`}
              sizes={SIZES}
              alt=""
              className={className}
              style={style}
              loading={loading}
              fetchPriority={fetchPriority}
              aria-hidden={ariaHidden}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- unsized legacy photo, served as-is
            <img
              key={url}
              src={url}
              alt=""
              className={className}
              style={style}
              loading={loading}
              fetchPriority={fetchPriority}
              aria-hidden={ariaHidden}
            />
          );
        })}
        {count > 1 ? (
          <button
            type="button"
            onClick={onPlayToggle}
            aria-label={intent ? "Pause slideshow" : "Play slideshow"}
            className="absolute bottom-3 right-3 flex size-11 items-center justify-center rounded-full bg-olive-ink/70 text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream md:bottom-5 md:right-7"
          >
            {intent ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
          </button>
        ) : null}
      </div>
    </section>
  );
}
