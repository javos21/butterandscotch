import Link from "next/link";
import { CalendarClock, ChevronRight, Hourglass, PackageCheck, ReceiptText, type LucideIcon } from "lucide-react";
import { HomeCalendar } from "@/components/admin/HomeCalendar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { parseDate, parseMonth } from "@/lib/admin/home-calendar";
import { requireStaff } from "@/lib/auth/require-staff";
import { getHomeData, type HomeOrder } from "@/lib/admin/queries";
import { trinidadToday } from "@/lib/dates";
import { formatFulfilDate } from "@/lib/format-date";
import { cn } from "@/lib/utils";

type Tone = "violet" | "blue" | "amber" | "green";

/**
 * Home tile colours (ADMIN-DESIGN.md 2.5). With work waiting, the tile is the solid colour with
 * white text. With a count of zero it is a white card and only the icon circle keeps the colour.
 */
const TONE: Record<Tone, { solid: string; circle: string }> = {
  violet: { solid: "bg-status-progress text-white", circle: "bg-status-progress-bg text-status-progress" },
  blue: { solid: "bg-status-info text-white", circle: "bg-status-info-bg text-status-info" },
  amber: { solid: "bg-status-warning text-white", circle: "bg-status-warning-bg text-status-warning" },
  green: { solid: "bg-status-success text-white", circle: "bg-status-success-bg text-status-success" },
};

function itemSummary(items: HomeOrder["items"]): string {
  return items
    .map((item) => `${item.quantity} × ${item.name}${item.flavour ? ` (${item.flavour})` : ""}`)
    .join(", ");
}

export default async function AdminHomePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string | string[]; date?: string | string[] }>;
}) {
  await requireStaff();
  const params = await searchParams;
  const today = trinidadToday(new Date());
  const monthStart = parseMonth(typeof params.month === "string" ? params.month : undefined, today);
  const selectedDate = parseDate(typeof params.date === "string" ? params.date : undefined);
  const home = await getHomeData(today, monthStart, selectedDate);

  const tiles: { key: string; href: string; count: number; label: string; tone: Tone; icon: LucideIcon }[] = [
    {
      key: "proofs",
      href: "/admin/payments",
      count: home.tiles.proofsToCheck,
      label: "Proofs to check",
      tone: "violet",
      icon: ReceiptText,
    },
    {
      key: "awaiting",
      href: "/admin/orders?status=awaiting_payment",
      count: home.tiles.awaitingPayment,
      label: "Awaiting payment",
      tone: "blue",
      icon: Hourglass,
    },
    {
      key: "today",
      href: `/admin/orders?date=${today}&status=open`,
      count: home.tiles.ordersToday,
      label: "Due today",
      tone: "amber",
      icon: CalendarClock,
    },
    {
      key: "complete",
      href: "/admin/orders?status=ready",
      count: home.tiles.readyToComplete,
      label: "Ready to complete",
      tone: "green",
      icon: PackageCheck,
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Home</h1>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((tile) => {
          const active = tile.count > 0;
          const Icon = tile.icon;
          return (
            <li key={tile.key}>
              <Link
                href={tile.href}
                className={cn(
                  "flex h-full min-h-36 flex-col justify-between gap-4 rounded-2xl p-4 transition-[filter] hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  active ? TONE[tile.tone].solid : "border bg-card text-foreground shadow-xs",
                )}
              >
                <span className="flex items-start justify-between gap-2">
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-full",
                      active ? "bg-white/20 text-white" : TONE[tile.tone].circle,
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <ChevronRight className="size-4 shrink-0 opacity-80" aria-hidden="true" />
                </span>
                <span className="space-y-0.5">
                  <span className="block text-4xl font-bold leading-none tabular-nums">{tile.count}</span>
                  <span className="block text-sm font-medium">{tile.label}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <HomeCalendar
        monthStart={monthStart}
        today={today}
        countsByDate={home.countsByDate}
        selectedDate={selectedDate}
      />

      {selectedDate ? (
        <section aria-labelledby="day-orders" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="day-orders" className="text-base font-semibold">
              {formatFulfilDate(selectedDate)}
            </h2>
            <Link
              href={`/admin/orders?date=${selectedDate}`}
              className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline"
            >
              Open in Orders
            </Link>
          </div>

          {home.dayOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders on this day.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="hidden md:table-cell">Items</TableHead>
                    <TableHead className="hidden md:table-cell">Delivery</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {home.dayOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">
                        <Link href={`/admin/orders/${order.id}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                          {order.orderNumber}
                        </Link>
                      </TableCell>
                      <TableCell>{order.customerName}</TableCell>
                      <TableCell className="hidden max-w-xs whitespace-normal md:table-cell">
                        {itemSummary(order.items)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {order.fulfilment === "delivery" ? "Delivery" : "Pickup"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">Tap a day to see its orders.</p>
      )}
    </div>
  );
}
