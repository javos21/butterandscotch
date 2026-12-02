"use client";

import { useEffect, useState } from "react";
import { ItemPhoto } from "@/components/shop/ItemPhoto";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { cn } from "@/lib/utils";

const SIZES = "(min-width: 640px) 640px, 92vw";
const FRAME = "aspect-[4/3] w-full rounded-xl";

/**
 * The product pop-up's photos: a swipeable carousel with one slide per photo, arrows from `sm` up,
 * a dot per photo and a position label for screen readers. A single photo is shown on its own.
 */
export function ProductPhotoCarousel({ urls, name }: { urls: string[]; name: string }) {
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const count = urls.length;

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  if (count === 1) {
    return <ItemPhoto src={urls[0]} name={name} variant="large" sizes={SIZES} priority className={FRAME} fit="contain" />;
  }

  return (
    <div className="flex flex-col gap-2">
      <Carousel setApi={setApi} className="relative w-full" aria-label={`${name} photos`}>
        <CarouselContent className="ml-0">
          {urls.map((url, i) => (
            <CarouselItem key={url} className="pl-0">
              <ItemPhoto src={url} name={name} variant="large" sizes={SIZES} priority={i === 0} className={FRAME} fit="contain" />
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious
          className="hidden sm:flex size-11 left-3 bg-cream/90 text-olive-ink hover:bg-cream"
        />
        <CarouselNext
          className="hidden sm:flex size-11 right-3 bg-cream/90 text-olive-ink hover:bg-cream"
        />
      </Carousel>

      <div className="flex items-center justify-center">
        {urls.map((url, i) => (
          <button
            key={url}
            type="button"
            aria-label={`Go to photo ${i + 1}`}
            aria-current={i === index ? "true" : undefined}
            onClick={() => api?.scrollTo(i)}
            className="flex size-11 touch-manipulation items-center justify-center rounded-full"
          >
            <span
              aria-hidden="true"
              className={cn("block size-2.5 rounded-full transition-colors", i === index ? "bg-crimson" : "bg-olive/40")}
            />
          </button>
        ))}
      </div>

      <p aria-live="polite" className="sr-only">
        {`Photo ${index + 1} of ${count}`}
      </p>
    </div>
  );
}
