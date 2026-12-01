import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { BOOKING_HORIZON_DAYS, trinidadToday, addDays } from "@/lib/dates";
import { getUnavailableDates } from "@/lib/data/menu";
import { getPublicSettings } from "@/lib/data/settings";
import { isOrderingClosed } from "@/lib/dates";

export const dynamic = "force-dynamic";

/** Checkout. The date window and unavailable dates are computed on the server in Trinidad time. */
export default async function CheckoutPage() {
  const today = trinidadToday(new Date());
  const [settings, unavailable] = await Promise.all([
    getPublicSettings(),
    getUnavailableDates(today, addDays(today, BOOKING_HORIZON_DAYS)),
  ]);

  return (
    <CheckoutForm
      leadDays={settings.lead_time_days}
      today={today}
      unavailable={unavailable}
      lastFulfilmentDate={settings.last_fulfilment_date}
      orderingClosed={isOrderingClosed(new Date(), settings.order_close_date)}
      policyText={settings.policy_text}
      whatsappNumber={settings.whatsapp_number}
    />
  );
}
