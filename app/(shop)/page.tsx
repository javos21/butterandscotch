import { ReceiptText, ShoppingBasket, CalendarCheck } from "lucide-react";
import { MenuItemCard } from "@/components/shop/MenuItemCard";
import { formatMonthDay } from "@/lib/format-date";
import { getMenu } from "@/lib/data/menu";
import { getPublicSettings } from "@/lib/data/settings";
import { waLink } from "@/lib/phone";
import { SEASON, YEAR_ROUND } from "@/lib/season";

export const dynamic = "force-dynamic";

/** Home: hero, the menu by section, how ordering works, and the payment promise. */
export default async function MenuPage() {
  const [menu, settings] = await Promise.all([getMenu(), getPublicSettings()]);
  const whatsappHref = waLink(settings.whatsapp_number, "Hi! I'd like to ask about a larger order.");
  const dietaryHref = waLink(settings.whatsapp_number, "Hi! I have a special request or dietary concern.");
  const orderQuestionsHref = waLink(settings.whatsapp_number);
  const festive = SEASON.festive;
  const copy = festive ? SEASON : YEAR_ROUND;
  let cardIndex = 0;

  return (
    <main>
      <section className="mx-auto max-w-6xl px-4 pt-4 text-center">
        <h1 className="whitespace-nowrap font-display text-[clamp(1.25rem,5.2vw,3rem)] leading-tight tracking-[-0.01em] text-oxblood">
          {copy.heroTitle}
        </h1>
      </section>

      {/* Placeholder until the owner's "Hero Image" file from the shared Drive folder is added. */}
      <div className="mx-auto mt-6 max-w-6xl md:px-4">
        <div
          role="img"
          aria-label="Hero image to come"
          className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-cream-warm text-olive md:aspect-[21/9] md:rounded-[22px]"
        >
          <span className="text-base font-bold">Hero image to come</span>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4">
        {settings.store_open ? null : (
          <p className="mx-auto -mt-7 relative max-w-xl rounded-2xl bg-card-cream px-6 py-4 text-center text-lg font-bold text-olive-ink ring-1 ring-olive-line">
            We&rsquo;re not taking orders right now. Check back soon.
          </p>
        )}

        <ul className="mt-5 flex flex-col items-center gap-1 text-center text-sm font-bold text-olive-ink sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-2 sm:text-base">
          <li className="sm:whitespace-nowrap">
            {settings.lead_time_days} day lead time
            <span aria-hidden="true" className="ml-2 hidden text-olive sm:inline">•</span>
          </li>
          <li className="sm:whitespace-nowrap">
            Orders close on {formatMonthDay(settings.order_close_date)}
            <span aria-hidden="true" className="ml-2 hidden text-olive sm:inline">•</span>
          </li>
          <li className="sm:whitespace-nowrap">Last day for delivery/pickup {formatMonthDay(settings.last_fulfilment_date)}</li>
        </ul>
      </div>

      <section aria-labelledby="how-heading" className="mx-auto mt-14 max-w-5xl space-y-6 px-4">
        <div className="flex items-center gap-4">
          <span className="h-[1.5px] flex-1 bg-olive" aria-hidden="true" />
          <h2 id="how-heading" className="text-center font-display text-[clamp(1.75rem,6vw,2.5rem)] leading-[1.1] text-crimson-deep">
            Ordering made easy
          </h2>
          <span className="h-[1.5px] flex-1 bg-olive" aria-hidden="true" />
        </div>
        <ol className="grid gap-4 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-olive-line">
          {[
            { icon: ShoppingBasket, label: "Choose your treats", body: null },
            { icon: CalendarCheck, label: "Pick a date", body: null },
            {
              icon: ReceiptText,
              label: "Pay to confirm",
              body: "We want to ensure you get your treats for when you need them, so don't forget that your order is only confirmed once proof of payment is received and confirmed. Orders need a 5 day lead time.",
            },
          ].map(({ icon: Icon, label, body }, index) => (
            <li key={label} className="flex items-start gap-3 sm:justify-center sm:px-3">
              <Icon className="size-9 shrink-0 text-olive" strokeWidth={1.5} aria-hidden="true" />
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-crimson text-lg font-extrabold text-cream">
                {index + 1}
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-lg font-bold leading-tight text-olive-ink">{label}</span>
                {body ? <span className="text-[0.9375rem] leading-snug text-olive-ink">{body}</span> : null}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-center text-[0.9375rem] text-olive-ink">
          If you have gifting questions, catering needs, specific requests or dietary requirements,{" "}
          {orderQuestionsHref ? (
            <a
              href={orderQuestionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-crimson underline underline-offset-2 hover:text-crimson-deep"
            >
              reach out to us
            </a>
          ) : (
            "reach out to us"
          )}{" "}
          before you order.
        </p>
        <p className="rounded-2xl bg-crimson px-5 py-3.5 text-center text-base font-bold leading-snug text-cream sm:text-lg">
          Your order is confirmed after payment proof is checked.
        </p>
      </section>

      {settings.store_open ? (
        <div id="menu" className="mx-auto max-w-6xl scroll-mt-4 space-y-12 px-4 pt-12">
          {festive ? (
            <h2 className="text-center font-display text-[clamp(1.75rem,6vw,2.5rem)] leading-[1.1] text-crimson-deep">
              Our Christmas Menu
            </h2>
          ) : null}
          {menu.sections.map((section) =>
            section.items.length === 0 ? null : (
              <section key={section.id} aria-labelledby={`section-${section.id}`} className="space-y-5">
                <div className="space-y-2 text-center">
                  <h2 id={`section-${section.id}`} className="font-display text-[clamp(1.75rem,6vw,2.5rem)] leading-[1.1] text-crimson-deep">
                    {section.name}
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
                  {section.items.map((item) => (
                    <MenuItemCard key={item.id} item={item} priority={cardIndex++ < 2} />
                  ))}
                </div>
              </section>
            ),
          )}
          <p className="text-center text-[0.9375rem] text-olive-ink">
            Any special requests or dietary concerns, make sure you{" "}
            {dietaryHref ? (
              <a
                href={dietaryHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-crimson underline underline-offset-2 hover:text-crimson-deep"
              >
                contact us
              </a>
            ) : (
              "contact us"
            )}{" "}
            first to ensure we can fulfil it.
          </p>
        </div>
      ) : null}

      {whatsappHref ? (
        <section className="mx-auto mt-8 max-w-5xl px-4">
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-sage-wash px-5 py-5 text-center sm:flex-row sm:justify-between sm:text-left">
            <h2 className="font-display text-[1.75rem] leading-tight text-crimson-deep">Gifting or catering?</h2>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center justify-center rounded-2xl bg-crimson px-6 text-base font-bold text-cream transition-colors hover:bg-crimson-deep"
            >
              Ask about a larger order
            </a>
          </div>
        </section>
      ) : null}
    </main>
  );
}
