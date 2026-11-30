"use client";

import { useId, useState, useTransition } from "react";
import { BadgeCheck, Loader2, Trash2, Wallet } from "lucide-react";
import {
  addPartPaymentAction,
  markManualPaidAction,
  removePartPaymentAction,
} from "@/app/admin/(protected)/orders/[id]/manual-actions";
import { runStaffAction } from "@/components/admin/action-toast";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { balance, parseAmountToCents } from "@/lib/manual-orders/math";
import { formatMoney } from "@/lib/money";
import type { OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const OPEN_FOR_PAYMENT: OrderStatus[] = ["awaiting_payment", "proof_submitted"];

/** Next step for a manual order that has not been paid: the owner marks it paid in full. */
export function ManualMarkPaidCard({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const notifyId = useId();
  const [notify, setNotify] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!OPEN_FOR_PAYMENT.includes(status)) return null;

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await runStaffAction(() => markManualPaidAction({ orderId, notify }));
      if ("ok" in result) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Next step</CardTitle>
      </CardHeader>
      <CardContent className="gap-4">
        <p className="text-sm text-muted-foreground">
          Mark this order paid once the full amount is in your account. Part payments do not count.
        </p>
        <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
          <DialogTrigger asChild>
            <Button variant="success" className="min-h-11 gap-2 self-start">
              <BadgeCheck className="size-4" aria-hidden="true" />
              Mark paid in full
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Mark this order paid in full?</DialogTitle>
              <DialogDescription>
                The order is confirmed and the client is sent their receipt. This is not reversible from here.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-3">
              <Checkbox id={notifyId} checked={notify} onCheckedChange={(checked) => setNotify(checked === true)} className="size-5" />
              <Label htmlFor={notifyId} className="min-h-11 items-center font-normal">
                Email the client their receipt
              </Label>
            </div>
            {error ? (
              <p role="alert" className="text-sm font-medium text-status-danger">
                {error}
              </p>
            ) : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" className="min-h-11" disabled={isPending}>
                  Back
                </Button>
              </DialogClose>
              <Button variant="success" className="min-h-11 gap-2" onClick={confirm} disabled={isPending}>
                {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                Yes, mark paid
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

type Part = { id: string; amountCents: number; receivedOn: string; note: string | null };

/** Part payments log for a manual order, with the amount still owed. */
export function ManualPaymentsCard({
  orderId,
  status,
  totalCents,
  parts,
  today,
}: {
  orderId: string;
  status: OrderStatus;
  totalCents: number;
  parts: Part[];
  today: string;
}) {
  const summary = balance(totalCents, parts.map((part) => part.amountCents));
  const closed = status === "cancelled" || status === "completed";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-base font-semibold">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-status-info-bg text-status-info">
            <Wallet className="size-[18px]" aria-hidden="true" />
          </span>
          Payments
        </CardTitle>
        {!closed ? (
          <CardAction>
            <RecordPartPayment orderId={orderId} balanceCents={summary.balanceCents} today={today} />
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="gap-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-status-info-bg px-3 py-2.5">
            <p className="text-xs font-semibold text-status-info">Received so far</p>
            <p className="text-base font-bold tabular-nums text-foreground">{formatMoney(summary.paidCents)}</p>
          </div>
          <div className={cn("rounded-xl px-3 py-2.5", summary.balanceCents > 0 ? "bg-status-warning-bg" : "bg-status-success-bg")}>
            <p className={cn("text-xs font-semibold", summary.balanceCents > 0 ? "text-status-warning" : "text-status-success")}>
              Still owed
            </p>
            <p className="text-base font-bold tabular-nums text-foreground">{formatMoney(summary.balanceCents)}</p>
          </div>
        </div>

        {parts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No part payments logged. Log them here as they arrive.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {parts.map((part) => (
              <li key={part.id} className="flex items-start gap-3 px-3 py-2.5">
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold tabular-nums">{formatMoney(part.amountCents)}</span>
                  <span className="block text-muted-foreground">
                    {part.receivedOn}
                    {part.note ? ` · ${part.note}` : ""}
                  </span>
                </span>
                {!closed ? <RemovePartPayment orderId={orderId} partPaymentId={part.id} /> : null}
              </li>
            ))}
          </ul>
        )}
        {summary.coveredByParts ? (
          <p className="text-sm text-muted-foreground">
            The part payments cover the total. Mark the order paid in full to confirm it.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function RecordPartPayment({ orderId, balanceCents, today }: { orderId: string; balanceCents: number; today: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [receivedOn, setReceivedOn] = useState(today);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    const cents = parseAmountToCents(amount);
    if (cents === null || cents <= 0) {
      setError("Enter an amount greater than zero");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await runStaffAction(() => addPartPaymentAction({ orderId, amountCents: cents, receivedOn, note }));
      if ("ok" in result) {
        setOpen(false);
        setAmount("");
        setNote("");
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button variant="outline" className="min-h-11 gap-2">
          Record part payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a part payment</DialogTitle>
          <DialogDescription>
            This is a note for your records. It doesn&apos;t confirm the order. Still owed: {formatMoney(balanceCents)}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`${orderId}-part-amount`}>Amount (TTD)</Label>
            <Input id={`${orderId}-part-amount`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="min-h-11" />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${orderId}-part-date`}>Date received</Label>
            <Input id={`${orderId}-part-date`} type="date" max={today} value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} className="min-h-11" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={`${orderId}-part-note`}>Note (staff only, optional)</Label>
            <Input id={`${orderId}-part-note`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className="min-h-11" />
          </div>
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-status-danger">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" className="min-h-11" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>
          <Button variant="default" className="min-h-11 gap-2" onClick={save} disabled={isPending}>
            {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Save payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemovePartPayment({ orderId, partPaymentId }: { orderId: string; partPaymentId: string }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="min-h-11 min-w-11 shrink-0 text-status-danger hover:text-status-danger"
      aria-label="Remove this part payment"
      disabled={isPending}
      onClick={() => {
        if (!window.confirm("Remove this part payment from the record?")) return;
        startTransition(async () => {
          await runStaffAction(() => removePartPaymentAction({ orderId, partPaymentId }));
        });
      }}
    >
      {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
    </Button>
  );
}
