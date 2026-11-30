"use client";

import { useId, useState, useTransition } from "react";
import { CheckCheck, Loader2, PackageCheck } from "lucide-react";
import { markCompletedAction, markReadyAction } from "@/app/admin/(protected)/orders/[id]/actions";
import { runStaffAction } from "@/components/admin/action-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { OrderStatus } from "@/lib/order-status";

type PendingAction = "ready" | "completed" | null;

/** The one forward step for the order's current status: mark ready, then mark completed. */
export function OrderNextStep({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const notifyId = useId();
  const [notify, setNotify] = useState(true);
  const [pending, setPending] = useState<PendingAction>(null);
  const [isPending, startTransition] = useTransition();

  const canMarkReady = status === "confirmed";
  const canMarkCompleted = status === "confirmed" || status === "ready";
  if (!canMarkReady && !canMarkCompleted) return null;

  function markReady() {
    setPending("ready");
    startTransition(async () => {
      await runStaffAction(() => markReadyAction({ orderId, notify }));
      setPending(null);
    });
  }

  function markCompleted() {
    setPending("completed");
    startTransition(async () => {
      await runStaffAction(() => markCompletedAction({ orderId }));
      setPending(null);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Next step</CardTitle>
      </CardHeader>
      <CardContent className="gap-4">
        {canMarkReady ? (
          <div className="flex items-center gap-3">
            <Checkbox
              id={notifyId}
              checked={notify}
              onCheckedChange={(checked) => setNotify(checked === true)}
              className="size-5"
            />
            <Label htmlFor={notifyId} className="min-h-11 items-center font-normal">
              Email the customer
            </Label>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {canMarkReady ? (
            <Button variant="success" className="min-h-11 gap-2" onClick={markReady} disabled={isPending}>
              {pending === "ready" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <PackageCheck className="size-4" aria-hidden="true" />
              )}
              Mark ready
            </Button>
          ) : null}

          {canMarkCompleted ? (
            <Button
              variant={canMarkReady ? "outline" : "success"}
              className="min-h-11 gap-2"
              onClick={markCompleted}
              disabled={isPending}
            >
              {pending === "completed" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="size-4" aria-hidden="true" />
              )}
              Mark completed
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
