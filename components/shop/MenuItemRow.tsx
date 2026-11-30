"use client";

import { useState, type KeyboardEvent } from "react";
import { Egg, Nut, ShoppingBasket } from "lucide-react";
import { useCart } from "@/components/shop/CartProvider";
import { FlavourSheet } from "@/components/shop/FlavourSheet";
import { ItemPhoto } from "@/components/shop/ItemPhoto";
import { PriceTag } from "@/components/shop/PriceTag";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { allergenIcons } from "@/lib/allergen-icons";
import { roomFor } from "@/lib/cart";
import type { Item } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Descriptions longer than this get a show more / show less toggle on phones. */
const COLLAPSE_OVER = 90;

/** Dietary icons for a note. The text beside them carries the meaning for screen readers. */
function AllergenIcons({ note, className = "size-4" }: { note: string; className?: string }) {
  return allergenIcons(note).map((kind) => {
    const Icon = kind === "nut" ? Nut : Egg;
    return <Icon key={kind} className={cn(className, "shrink-0")} strokeWidth={1.75} aria-hidden="true" />;
  });
}

/** The seeded placeholder art is not a photo, so it does not open the viewer. */
function hasPhoto(src: string | null): src is string {
  return !!src && !src.includes("placehold.co");
}

/**
 * One menu row, laid out like a printed menu: a small photo with its Seasonal and allergen tags
 * underneath, the name, the description, then the price with Add to basket on the same line.
 * Tapping a photo opens it larger. Used for every section (see app/(shop)/page.tsx).
 */
export function MenuItemRow({ item, priority }: { item: Item; priority?: boolean }) {
  const { lines } = useCart();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const room = roomFor(lines, item.id, item.max_qty);
  const collapsible = (item.description?.length ?? 0) > COLLAPSE_OVER;
  const photo = hasPhoto(item.image_url);

  function openPhoto() {
    if (photo) setPhotoOpen(true);
  }

  function onPhotoKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPhoto();
    }
  }

  return (
    <article className="flex gap-4 border-b border-olive-line py-4 sm:gap-6 sm:py-6">
      <div className="flex w-28 shrink-0 flex-col items-start gap-1.5 self-start sm:w-40">
        <div
          role={photo ? "button" : undefined}
          tabIndex={photo ? 0 : undefined}
          aria-label={photo ? `View photo of ${item.name}` : undefined}
          onClick={openPhoto}
          onKeyDown={photo ? onPhotoKey : undefined}
          className={cn(
            "w-full rounded-2xl transition-transform duration-200 ease-out",
            photo && "cursor-zoom-in hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holly",
          )}
        >
          <ItemPhoto
            src={item.image_url}
            name={item.name}
            sizes="(min-width: 640px) 160px, 112px"
            priority={priority}
            className="aspect-square w-full"
          />
        </div>

        {item.seasonal ? (
          <span className="whitespace-nowrap rounded-full bg-cream-warm px-1.5 py-0.5 text-[0.6875rem] font-bold text-crimson-deep sm:px-2.5 sm:text-xs">
            Seasonal
          </span>
        ) : null}
        {item.allergen_note ? (
          <p className="flex items-center gap-1 whitespace-nowrap rounded-full bg-sage-wash px-1.5 py-0.5 text-[0.6875rem] font-bold text-olive-ink sm:gap-1.5 sm:px-2.5 sm:text-xs">
            <AllergenIcons note={item.allergen_note} className="size-3 sm:size-3.5" />
            {item.allergen_note}
          </p>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="font-display text-[1.25rem] leading-tight text-crimson-deep sm:text-[1.5rem]">{item.name}</h3>

        {item.description ? (
          <div className="mt-1.5">
            <p
              className={cn(
                "text-[0.9375rem] leading-relaxed text-olive-ink",
                !expanded && collapsible && "line-clamp-2 sm:line-clamp-none",
              )}
            >
              {item.description}
            </p>
            {collapsible ? (
              <button
                type="button"
                onClick={() => setExpanded((open) => !open)}
                aria-expanded={expanded}
                className="mt-0.5 text-sm font-bold text-crimson underline underline-offset-2 hover:text-crimson-deep sm:hidden"
              >
                {expanded ? "Show less" : "Show more"}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <PriceTag item={item} inline />
          {room <= 0 ? (
            <p className="rounded-full bg-cream-warm px-3 py-2 text-sm font-bold text-olive-ink">Max in basket</p>
          ) : (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label={`Add ${item.name} to basket`}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-crimson px-3 text-sm font-bold text-cream shadow-[0_4px_12px_rgba(86,0,8,0.16)] transition-colors hover:bg-crimson-deep active:scale-[0.97] sm:px-5"
            >
              <ShoppingBasket className="size-5 shrink-0 sm:size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Add</span>
            </button>
          )}
        </div>
      </div>

      <FlavourSheet item={item} open={sheetOpen} onOpenChange={setSheetOpen} />

      {photo ? (
        <Dialog open={photoOpen} onOpenChange={setPhotoOpen}>
          <DialogContent className="w-[min(92vw,40rem)] max-w-none gap-3 overflow-hidden p-3 duration-300 sm:max-w-none">
            <DialogTitle className="sr-only">{item.name}</DialogTitle>
            <ItemPhoto
              src={item.image_url}
              name={item.name}
              sizes="(min-width: 640px) 640px, 92vw"
              className="aspect-[4/3] w-full rounded-xl"
            />
            <p className="px-1 font-display text-xl leading-tight text-crimson-deep">{item.name}</p>
          </DialogContent>
        </Dialog>
      ) : null}
    </article>
  );
}
