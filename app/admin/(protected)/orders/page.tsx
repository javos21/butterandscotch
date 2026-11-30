import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Store, Truck } from "lucide-react";
import { DueDate } from "@/components/admin/DueDate";
import { ManualPill } from "@/components/admin/ManualPill";
import { OrderFilters, ORDER_FILTERS, ordersHref, type OrderFilterValue } from "@/components/admin/OrderFilters";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listOrders } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/require-staff";
import { isIsoDate, trinidadToday } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 25;

/** Statuses where the customer has paid and staff confirmed it. */
const PAID: OrderStatus[] = ["confirmed", "ready", "completed"];

function FulfilmentType({ fulfilment }: { fulfilment: string }) {
  const delivery = fulfilment === "delivery";
  const Icon = delivery ? Truck : Store;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {delivery ? "Delivery" : "Pickup"}
    </span>
  );
}

/** Total in green once paid, struck through when cancelled, plain otherwise. */
function totalClass(status: OrderStatus): string {
  if (status === "cancelled") return "text-muted-foreground line-through";
  if (PAID.includes(status)) return "text-status-success";
  return "text-foreground";
}

type SearchParams = { status?: string; q?: string; date?: string; page?: string };

function isFilter(value: string | undefined): value is OrderFilterValue {
  return ORDER_FILTERS.some((filter) => filter.value === value);
}

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff();
  const params = await searchParams;

  const status: OrderFilterValue = isFilter(params.status) ? params.status : "open";
  const q = (params.q ?? "").trim().slice(0, 100);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  // An impossible or malformed date is ignored, the same as no date.
  const date = params.date && isIsoDate(params.date) ? params.date : undefined;

  const { rows, total } = await listOrders({ status, q, date, page });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filter = ORDER_FILTERS.find((f) => f.value === status);
  const emptyText = q ? `No orders match "${q}"` : (filter?.empty ?? "No orders");
  const today = trinidadToday(new Date());

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Orders</h1>
        <Button variant="default" className="min-h-11 gap-2" asChild>
          <Link href="/admin/orders/new">
            <Plus className="size-4" aria-hidden="true" />
            New order
          </Link>
        </Button>
      </div>

      <OrderFilters active={status} q={q} date={date} />

      {rows.length === 0 ? (
        <p className="rounded-lg border bg-card px-4 py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <>
          <ul className="space-y-2 lg:hidden">
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/admin/orders/${row.id}`}
                  className="block min-h-11 rounded-xl border bg-card px-4 py-3 shadow-xs hover:bg-muted"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-semibold text-primary tabular-nums">
                        {row.orderNumber}
                        {row.source === "manual" ? <ManualPill /> : null}
                      </span>
                      <span className="block truncate font-medium">{row.customerName}</span>
                    </span>
                    <StatusBadge status={row.status} />
                  </span>
                  <span className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
                    <DueDate date={row.fulfilDate} status={row.status} today={today} />
                    <span className={cn("font-semibold tabular-nums", totalClass(row.status))}>
                      {formatMoney(row.totalCents)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-hidden rounded-lg border bg-card lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Fulfil date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  // The order number link is stretched over the whole row, so any cell opens the order.
                  <TableRow
                    key={row.id}
                    className="relative cursor-pointer hover:bg-muted has-[a:focus-visible]:bg-muted"
                  >
                    <TableCell className="font-semibold">
                      <Link
                        href={`/admin/orders/${row.id}`}
                        className="inline-flex min-h-11 items-center gap-2 text-primary tabular-nums after:absolute after:inset-0 after:content-[''] focus-visible:underline focus-visible:outline-none"
                      >
                        {row.orderNumber}
                        {row.source === "manual" ? <ManualPill /> : null}
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium">{row.customerName}</TableCell>
                    <TableCell>
                      <DueDate date={row.fulfilDate} status={row.status} today={today} />
                    </TableCell>
                    <TableCell>
                      <FulfilmentType fulfilment={row.fulfilment} />
                    </TableCell>
                    <TableCell className={cn("text-right font-semibold tabular-nums", totalClass(row.status))}>
                      {formatMoney(row.totalCents)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {totalPages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
          <PageButton
            direction="previous"
            disabled={page <= 1}
            href={ordersHref({ status, q, date, page: page - 1 })}
          />
          <span className="text-sm text-muted-foreground tabular-nums">
            Page {page} of {totalPages}
          </span>
          <PageButton
            direction="next"
            disabled={page >= totalPages}
            href={ordersHref({ status, q, date, page: page + 1 })}
          />
        </nav>
      ) : null}
    </div>
  );
}

function PageButton({ direction, disabled, href }: { direction: "previous" | "next"; disabled: boolean; href: string }) {
  const previous = direction === "previous";
  const content = (
    <>
      {previous ? <ChevronLeft className="size-4" aria-hidden="true" /> : null}
      {previous ? "Previous" : "Next"}
      {previous ? null : <ChevronRight className="size-4" aria-hidden="true" />}
    </>
  );
  if (disabled) {
    return (
      <Button variant="outline" className="min-h-11 gap-1" disabled>
        {content}
      </Button>
    );
  }
  return (
    <Button variant="outline" className="min-h-11 gap-1" asChild>
      <Link href={href}>{content}</Link>
    </Button>
  );
}
