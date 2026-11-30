import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ManualOrderForm } from "@/components/admin/ManualOrderForm";
import { getPublicSettings } from "@/lib/data/settings";
import { requireStaff } from "@/lib/auth/require-staff";
import { trinidadToday } from "@/lib/dates";

export default async function NewManualOrderPage() {
  await requireStaff();
  const settings = await getPublicSettings();
  const today = trinidadToday(new Date());

  return (
    <div className="space-y-4">
      <Link
        href="/admin/orders"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Orders
      </Link>
      <div className="space-y-1">
        <h1 className="text-xl font-bold">New order</h1>
        <p className="text-sm text-muted-foreground">For custom and catering jobs. Enter what the client wants, the price per unit, and the date.</p>
      </div>
      <ManualOrderForm today={today} pickupLocations={settings.pickup_locations} />
    </div>
  );
}
