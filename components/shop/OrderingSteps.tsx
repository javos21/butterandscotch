import { CalendarCheck, ReceiptText, ShoppingBasket } from "lucide-react";
import { WhatsAppIcon } from "@/components/shop/SocialIcons";

const ORDER_STEPS = [
  { icon: ShoppingBasket, label: "Choose your treats" },
  { icon: CalendarCheck, label: "Pick a date" },
  { icon: ReceiptText, label: "Pay to confirm" },
];

/**
 * Home "Ordering made easy": a ruled heading as wide as the menu, then the three steps as one
 * path, then the two reminders. From md the steps run across in three columns joined by a
 * horizontal rule, and the reminders sit side by side underneath (the special requests one in a
 * warm cream callout). Phones stack everything, centred, steps first with a vertical rule.
 * The reminder copy is the client's and stays word for word.
 */
export function OrderingSteps({ leadDays, questionsHref }: { leadDays: number; questionsHref: string | null }) {
  return (
    <section aria-labelledby="how-heading" className="mx-auto w-full max-w-6xl space-y-8 px-4 pt-12 md:space-y-10 md:pt-14">
      <div className="flex items-center gap-4">
        <span className="h-[1.5px] min-w-6 flex-1 bg-olive" aria-hidden="true" />
        <h2 id="how-heading" className="text-center font-display text-[clamp(1.5rem,5vw,2.25rem)] leading-[1.1] text-crimson-deep">
          Ordering made easy
        </h2>
        <span className="h-[1.5px] min-w-6 flex-1 bg-olive" aria-hidden="true" />
      </div>

      <ol className="relative mx-auto w-fit md:grid md:w-full md:max-w-4xl md:grid-cols-3">
        {/* md+: one olive rule through the three numbers, from the first centre to the last. */}
        <span className="absolute top-5 right-[16.667%] left-[16.667%] hidden h-[1.5px] bg-olive-line md:block" aria-hidden="true" />
        {ORDER_STEPS.map(({ icon: Icon, label }, index) => (
          <li
            key={label}
            className="relative flex items-center gap-4 pb-6 last:pb-0 md:flex-col md:gap-3 md:pb-0 md:text-center"
          >
            {/* Phones: olive rule joining this number to the next, so the three read as one path. */}
            {index < ORDER_STEPS.length - 1 ? (
              <span className="absolute top-10 bottom-0 left-5 w-[1.5px] -translate-x-1/2 bg-olive-line md:hidden" aria-hidden="true" />
            ) : null}
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-crimson text-lg font-extrabold text-cream">
              {index + 1}
            </span>
            <Icon className="size-9 shrink-0 text-olive" strokeWidth={1.5} aria-hidden="true" />
            <span className="text-lg font-bold leading-tight text-olive-ink sm:text-xl">{label}</span>
          </li>
        ))}
      </ol>

      <div className="mx-auto grid max-w-4xl items-center gap-4 text-center text-[0.9375rem] leading-relaxed text-olive-ink md:grid-cols-2 md:gap-8 md:text-left">
        <p>
          We want to ensure you get your treats for when you need them, so don&rsquo;t forget that your order is only
          confirmed once proof of payment is received and confirmed. Orders need a {leadDays} day lead time.
        </p>
        <p className="rounded-2xl bg-cream-warm px-5 py-4 font-semibold">
          If you have gifting questions, catering needs, specific requests or dietary requirements,{" "}
          {questionsHref ? (
            <a
              href={questionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-crimson underline underline-offset-2 hover:text-crimson-deep"
            >
              <WhatsAppIcon className="size-4" />
              reach out to us
            </a>
          ) : (
            "reach out to us"
          )}{" "}
          before you order.
        </p>
      </div>
    </section>
  );
}
