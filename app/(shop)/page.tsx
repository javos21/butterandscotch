import { CalendarX, Hourglass, Truck } from "lucide-react";
import { HeroSlideshow } from "@/components/shop/HeroSlideshow";
import { MenuItemRow } from "@/components/shop/MenuItemRow";
import { OrderingSteps } from "@/components/shop/OrderingSteps";
import { WhatsAppIcon } from "@/components/shop/SocialIcons";
import { formatMonthDay, formatShortMonthDay } from "@/lib/format-date";
import { getMenu } from "@/lib/data/menu";
import { getPublicSettings } from "@/lib/data/settings";
import { realPhotos } from "@/lib/photos/photo-url";
import { waLink } from "@/lib/phone";
import { SEASON, YEAR_ROUND } from "@/lib/season";

export const dynamic = "force-dynamic";

/**
 * Home: hero slideshow (when there are photos), one ruled line of key dates and help links,
 * how ordering works, then the menu.
 */
export default async function MenuPage() {
  const [menu, settings] = await Promise.all([getMenu(), getPublicSettings()]);
  const whatsappHref = waLink(settings.whatsapp_number, "Hi! I'd like to ask about a larger order.");
  const questionsHref = waLink(settings.whatsapp_number, "Hi! I have a question before I order.");
  const festive = SEASON.festive;
  const copy = festive ? SEASON : YEAR_ROUND;
  const photos = realPhotos(settings.hero_photo_urls);
  let cardIndex = 0;

  const leadDays = settings.lead_time_days;
  const keyDates = [
    {
      icon: Hourglass,
      value: `${leadDays} ${leadDays === 1 ? "day" : "days"}`,
      label: "Lead time",
      spoken: `${leadDays} day lead time`,
    },
    {
      icon: CalendarX,
      value: formatShortMonthDay(settings.order_close_date),
      label: "Orders close",
      spoken: `Orders close on ${formatMonthDay(settings.order_close_date)}`,
    },
    {
      icon: Truck,
      value: formatShortMonthDay(settings.last_fulfilment_date),
      label: "Last delivery or pickup",
      spoken: `Last day for delivery/pickup ${formatMonthDay(settings.last_fulfilment_date)}`,
    },
  ];

  return (
    <main>
      <section className="mx-auto max-w-6xl px-4 pt-8 text-center md:pt-10">
        <h1 className="whitespace-nowrap font-display text-[clamp(1.25rem,5.2vw,3rem)] leading-tight tracking-[-0.01em] text-oxblood">
          {copy.heroTitle}
        </h1>
      </section>

      {photos.length > 0 ? <HeroSlideshow urls={photos} /> : null}

      <div className="mx-auto max-w-6xl px-4">
        {settings.store_open ? null : (
          <p className="mx-auto mt-6 relative max-w-xl rounded-2xl bg-card-cream px-6 py-4 text-center text-lg font-bold text-olive-ink ring-1 ring-olive-line">
            We&rsquo;re not taking orders right now. Check back soon.
          </p>
        )}

        {/* One ruled line, as wide as the hero and menu: the key dates, then the gifting link. Stacks below lg. */}
        <div className="mt-6 flex flex-col items-center gap-2 border-y border-olive-line py-3 lg:flex-row lg:justify-between lg:gap-6">
          <ul aria-label="Key dates" className="grid w-full grid-cols-3 gap-2 lg:flex lg:w-auto lg:gap-6">
            {keyDates.map(({ icon: Icon, value, label, spoken }) => (
              <li key={label} className="flex flex-col items-center text-center lg:flex-row lg:items-center lg:gap-1.5 lg:whitespace-nowrap">
                <Icon className="hidden size-4 shrink-0 text-crimson lg:block" strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">{spoken}</span>
                <span aria-hidden="true" className="text-base font-extrabold leading-tight text-olive-ink lg:order-2 lg:text-sm">
                  {value}
                </span>
                <span aria-hidden="true" className="text-xs font-bold leading-tight text-olive lg:order-1 lg:text-sm">
                  {label}
                </span>
              </li>
            ))}
          </ul>
          {whatsappHref ? (
            <p className="whitespace-nowrap text-sm text-olive-ink lg:shrink-0">
              Gifting or catering?{" "}
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1 font-bold text-crimson underline underline-offset-2 hover:text-crimson-deep lg:min-h-0"
              >
                <WhatsAppIcon className="size-3.5" />
                WhatsApp us
              </a>
            </p>
          ) : null}
        </div>
      </div>

      {settings.store_open ? (
        <OrderingSteps leadDays={leadDays} questionsHref={questionsHref} />
      ) : null}

      {settings.store_open ? (
        <div id="menu" className="mx-auto max-w-6xl scroll-mt-4 space-y-12 px-4 pt-14 md:pt-16">
          {festive ? (
            <h2 className="text-center font-display text-[clamp(2rem,6.5vw,3rem)] leading-[1.04] tracking-[-0.01em] text-oxblood">
              Our Christmas Menu
            </h2>
          ) : null}
          {menu.sections.map((section) =>
            section.items.length === 0 ? null : (
              <section key={section.id} aria-labelledby={`section-${section.id}`} className="space-y-5">
                <div className="flex items-center gap-4">
                  <span className="h-[1.5px] flex-1 bg-olive" aria-hidden="true" />
                  <h2 id={`section-${section.id}`} className="text-center font-display text-[clamp(1.5rem,5vw,2rem)] leading-[1.1] text-crimson-deep">
                    {section.name}
                  </h2>
                  <span className="h-[1.5px] flex-1 bg-olive" aria-hidden="true" />
                </div>
                <div className="grid md:grid-cols-2 md:gap-x-10">
                  {section.items.map((item) => (
                    <MenuItemRow key={item.id} item={item} priority={cardIndex++ < 2} />
                  ))}
                </div>
              </section>
            ),
          )}

          <aside className="mx-auto max-w-3xl rounded-2xl bg-sage-wash px-6 py-5 text-center text-base leading-relaxed text-olive-ink">
            <p>
              Any special requests or dietary concerns make sure you{" "}
              {questionsHref ? (
                <a
                  href={questionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-crimson-deep underline underline-offset-2 hover:text-crimson"
                >
                  <WhatsAppIcon className="size-4" />
                  contact us
                </a>
              ) : (
                "contact us"
              )}{" "}
              first to ensure we can fulfill it.
            </p>
          </aside>
        </div>
      ) : null}
    </main>
  );
}
