"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { createManualOrderAction } from "@/app/admin/(protected)/orders/new/actions";
import { runStaffAction } from "@/components/admin/action-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_LINES, parseAmountToCents, manualLineTotalCents, manualSubtotalCents } from "@/lib/manual-orders/math";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

type Line = { key: number; description: string; quantity: string; amount: string };

type Props = { today: string; pickupLocations: string[] };

/** Stable React keys for lines, so removing one does not shift the others' inputs. */
let nextKey = 1;
function newLine(): Line {
  return { key: nextKey++, description: "", quantity: "1", amount: "" };
}

/**
 * Staff create a manual order: free-text lines with a description, quantity and amount per unit.
 * The server re-checks everything; the live totals here are for the owner to read while typing.
 */
export function ManualOrderForm({ today, pickupLocations }: Props) {
  const router = useRouter();
  const ids = {
    name: useId(),
    email: useId(),
    phone: useId(),
    date: useId(),
    address: useId(),
    allergies: useId(),
    notes: useId(),
    email_send: useId(),
  };
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [fulfilDate, setFulfilDate] = useState("");
  const [fulfilment, setFulfilment] = useState<"pickup" | "delivery">("pickup");
  const [pickupLocation, setPickupLocation] = useState(pickupLocations[0] ?? "");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [allergies, setAllergies] = useState("None");
  const [notes, setNotes] = useState("");
  const [emailCustomer, setEmailCustomer] = useState(true);
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const parsedLines = lines.map((line) => {
    const quantity = Number(line.quantity);
    const unitCents = parseAmountToCents(line.amount);
    const valid =
      line.description.trim().length > 0 &&
      Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= 10000 &&
      unitCents !== null;
    return { quantity, unitCents: unitCents ?? 0, valid, lineTotal: unitCents === null ? 0 : manualLineTotalCents(unitCents, quantity) };
  });
  const subtotalCents = manualSubtotalCents(parsedLines.map((l) => ({ unitCents: l.unitCents, quantity: l.quantity || 0 })));

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (lines.length > MAX_LINES) {
      setError(`Use at most ${MAX_LINES} lines`);
      return;
    }
    if (!parsedLines.every((line) => line.valid)) {
      setError("Each line needs a description, a whole quantity and an amount");
      return;
    }
    startTransition(async () => {
      const result = await runStaffAction(() =>
        createManualOrderAction({
          customerName,
          email,
          phone,
          fulfilDate,
          fulfilment,
          pickupLocation: fulfilment === "pickup" ? pickupLocation : null,
          deliveryAddress: fulfilment === "delivery" ? deliveryAddress : null,
          allergies,
          notes,
          emailCustomer,
          lines: lines.map((line, index) => ({
            description: line.description,
            quantity: parsedLines[index]?.quantity ?? 0,
            unitCents: parsedLines[index]?.unitCents ?? 0,
          })),
        }),
      );
      if ("ok" in result) {
        router.push(`/admin/orders?created=${encodeURIComponent(result.orderNumber)}`);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  const inputClass = "min-h-11";

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Customer</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={ids.name}>Name</Label>
            <Input id={ids.name} value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputClass} required autoComplete="off" />
          </div>
          <div className="space-y-2">
            <Label htmlFor={ids.email}>Email</Label>
            <Input id={ids.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required autoComplete="off" />
          </div>
          <div className="space-y-2">
            <Label htmlFor={ids.phone}>Phone (optional)</Label>
            <Input id={ids.phone} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} autoComplete="off" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>When and where</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={ids.date}>Date</Label>
            <Input id={ids.date} type="date" min={today} value={fulfilDate} onChange={(e) => setFulfilDate(e.target.value)} className={inputClass} required />
          </div>
          <div className="space-y-2">
            <span className="text-sm font-medium">Fulfilment</span>
            <div role="radiogroup" aria-label="Fulfilment" className="grid grid-cols-2 gap-2">
              {(["pickup", "delivery"] as const).map((option) => (
                <Button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={fulfilment === option}
                  variant={fulfilment === option ? "default" : "outline"}
                  className="min-h-11 capitalize"
                  onClick={() => setFulfilment(option)}
                >
                  {option}
                </Button>
              ))}
            </div>
          </div>
          {fulfilment === "pickup" ? (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor={`${ids.date}-pickup`}>Pickup location</Label>
              <select
                id={`${ids.date}-pickup`}
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                className="flex min-h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                {pickupLocations.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor={ids.address}>Delivery address</Label>
              <Textarea id={ids.address} value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} rows={2} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Items</CardTitle>
        </CardHeader>
        <CardContent className="gap-3">
          <p className="text-sm text-muted-foreground">
            Type what the client ordered. The amount is the price for one unit.
          </p>
          <ul className="space-y-3">
            {lines.map((line, index) => {
              const parsed = parsedLines[index];
              return (
                <li key={line.key} className="space-y-2 rounded-xl border bg-muted/40 p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Label htmlFor={`line-${line.key}-desc`}>Description</Label>
                      <Input
                        id={`line-${line.key}-desc`}
                        value={line.description}
                        onChange={(e) => updateLine(line.key, { description: e.target.value })}
                        placeholder="e.g. Wedding cake, three tiers"
                        className={inputClass}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="mt-6 shrink-0"
                      aria-label={`Remove line ${index + 1}`}
                      disabled={lines.length === 1}
                      onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-2">
                      <Label htmlFor={`line-${line.key}-qty`}>Qty</Label>
                      <Input
                        id={`line-${line.key}-qty`}
                        inputMode="numeric"
                        value={line.quantity}
                        onChange={(e) => updateLine(line.key, { quantity: e.target.value.replace(/\D/g, "") })}
                        className={inputClass}
                      />
                    </div>
                    <div className="col-span-1 space-y-2">
                      <Label htmlFor={`line-${line.key}-amt`}>Amount each</Label>
                      <Input
                        id={`line-${line.key}-amt`}
                        inputMode="decimal"
                        value={line.amount}
                        onChange={(e) => updateLine(line.key, { amount: e.target.value })}
                        placeholder="0.00"
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-2">
                      <span className="block text-sm font-medium">Line total</span>
                      <p className={cn("flex min-h-11 items-center text-sm font-semibold tabular-nums", parsed?.valid ? "text-foreground" : "text-muted-foreground")}>
                        {parsed?.valid ? formatMoney(parsed.lineTotal) : "—"}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-2"
            onClick={() => setLines((current) => [...current, newLine()])}
            disabled={lines.length >= MAX_LINES}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add line
          </Button>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-3">
            <span className="text-base font-bold">Total</span>
            <span className="text-lg font-bold tabular-nums" data-testid="order-total">{formatMoney(subtotalCents)}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notes and allergies</CardTitle>
        </CardHeader>
        <CardContent className="gap-4">
          <div className="space-y-2">
            <Label htmlFor={ids.allergies}>Allergies</Label>
            <Input id={ids.allergies} value={allergies} onChange={(e) => setAllergies(e.target.value)} className={inputClass} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={ids.notes}>Notes (optional)</Label>
            <Textarea id={ids.notes} value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
          <div className="flex items-center gap-3">
            <Checkbox id={ids.email_send} checked={emailCustomer} onCheckedChange={(checked) => setEmailCustomer(checked === true)} className="size-5" />
            <Label htmlFor={ids.email_send} className="min-h-11 items-center font-normal">
              Email the client their order link and bank details
            </Label>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <p role="alert" className="rounded-lg bg-status-danger-bg px-3 py-2 text-sm font-medium text-status-danger">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => router.push("/admin/orders")} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="success" className="min-h-11 gap-2" disabled={isPending}>
          {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Create order
        </Button>
      </div>
    </form>
  );
}
