import Link from "next/link";
import { FileText } from "lucide-react";
import { isPdfPath } from "@/lib/admin/proof-file";
import { Button } from "@/components/ui/button";
import { listPaymentQueue, type PaymentQueueRow } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/require-staff";
import { formatFulfilDate } from "@/lib/format-date";
import { formatMoney } from "@/lib/money";

export default async function AdminPaymentsPage() {
  await requireStaff();
  const rows = await listPaymentQueue();

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">Payments</h1>

      {rows.length === 0 ? (
        <p className="rounded-lg border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          No proofs to check
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.paymentId ?? row.orderId}>
              <PaymentCard row={row} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PaymentCard({ row }: { row: PaymentQueueRow }) {
  return (
    <article className="flex items-center gap-3 rounded-xl border bg-card p-2.5">
      <Thumbnail receiptPath={row.receiptPath} receiptUrl={row.receiptUrl} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">{row.orderNumber}</span>
          <span className="text-sm font-semibold tabular-nums">{formatMoney(row.totalCents)}</span>
        </div>
        <p className="truncate text-base font-semibold">{row.customerName}</p>
        <p className="text-sm font-medium tabular-nums">{formatFulfilDate(row.fulfilDate)}</p>
        {row.stuck ? (
          <p className="mt-0.5 text-xs font-medium text-status-warning">No proof file — ask the customer to re-upload</p>
        ) : null}
      </div>

      <Button variant="outline" className="min-h-11 shrink-0 px-4" asChild>
        <Link href={row.stuck ? `/admin/orders/${row.orderId}` : `/admin/orders/${row.orderId}#proof`}>
          {row.stuck ? "Open" : "Review"}
          <span className="sr-only"> {row.orderNumber}</span>
        </Link>
      </Button>
    </article>
  );
}

function Thumbnail({ receiptPath, receiptUrl }: { receiptPath: string | null; receiptUrl: string | null }) {
  if (!receiptUrl) {
    return (
      <div className="flex size-16 shrink-0 items-center justify-center rounded-lg border bg-muted text-xs text-muted-foreground">
        No file
      </div>
    );
  }
  if (isPdfPath(receiptPath)) {
    return (
      <div className="flex size-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border bg-muted text-xs font-medium">
        <FileText className="size-6 text-muted-foreground" aria-hidden="true" />
        PDF
      </div>
    );
  }
  return (
    // Signed storage URL, so next/image is not used.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={receiptUrl} alt="Payment proof" className="size-16 shrink-0 rounded-lg border object-cover" />
  );
}
