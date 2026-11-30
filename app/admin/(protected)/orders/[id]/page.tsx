import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronLeft,
  Clock,
  FileText,
  Download,
  Mail,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Store,
  StickyNote,
  Truck,
  TriangleAlert,
  User,
  type LucideIcon,
} from "lucide-react";
import { CancelOrderDialog } from "@/components/admin/CancelOrderDialog";
import { ChangeDateDialog } from "@/components/admin/ChangeDateDialog";
import { DueDate, dueState } from "@/components/admin/DueDate";
import { ManualMarkPaidCard, ManualPaymentsCard } from "@/components/admin/ManualPaymentControls";
import { ManualPill } from "@/components/admin/ManualPill";
import { OrderNextStep } from "@/components/admin/OrderActionsBar";
import { ProofReviewCard } from "@/components/admin/ProofReviewCard";
import { RequestProofAgainButton } from "@/components/admin/RequestProofAgainButton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminOrder } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/require-staff";
import { trinidadToday, TT_TIME_ZONE } from "@/lib/dates";
import { formatFulfilDate } from "@/lib/format-date";
import { formatMoney, lineTotal } from "@/lib/money";
import { waLink } from "@/lib/phone";
import type { OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import { isUuid } from "@/lib/uuid";

const EVENT_LABEL: Record<string, string> = {
  date_changed: "Date changed",
  proof_submitted: "Payment proof uploaded",
  payment_confirmed: "Payment confirmed",
  payment_rejected: "Payment proof rejected",
  order_confirmed: "Order confirmed",
  order_ready: "Order marked ready",
  proof_rejected: "Proof rejection emailed",
  order_cancelled: "Order cancelled",
};

const EMAIL_LABEL: Record<string, string> = {
  order_confirmed: "Confirmation email",
  proof_rejected: "Proof rejection email",
  date_changed: "Date change email",
  order_cancelled: "Cancellation email",
  order_ready: "Ready email",
};

type Tone = "info" | "progress" | "success" | "warning" | "danger" | "neutral";

/** Icon circle and timeline dot colours for each tone (ADMIN-DESIGN.md 2.3 and 2.4). */
const TONE_CIRCLE: Record<Tone, string> = {
  info: "bg-status-info-bg text-status-info",
  progress: "bg-status-progress-bg text-status-progress",
  success: "bg-status-success-bg text-status-success",
  warning: "bg-status-warning-bg text-status-warning",
  danger: "bg-status-danger-bg text-status-danger",
  neutral: "bg-status-neutral-bg text-status-neutral",
};

const TONE_DOT: Record<Tone, string> = {
  info: "bg-status-info",
  progress: "bg-status-progress",
  success: "bg-status-success",
  warning: "bg-status-warning",
  danger: "bg-status-danger",
  neutral: "bg-status-neutral",
};

/** History colour by what happened: forward steps green, problems red, proofs violet, dates blue. */
const EVENT_TONE: Record<string, Tone> = {
  date_changed: "info",
  proof_submitted: "progress",
  payment_confirmed: "success",
  order_confirmed: "success",
  order_ready: "success",
  payment_rejected: "danger",
  proof_rejected: "danger",
  order_cancelled: "danger",
};

const RECEIPT_STATUSES: OrderStatus[] = ["confirmed", "ready", "completed"];
const PAID_STATUSES: OrderStatus[] = ["confirmed", "ready", "completed"];

function humanise(text: string): string {
  const spaced = text.replace(/_/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function whenLabel(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: TT_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Card title with a coloured icon circle, so each card can be found at a glance. */
function IconTitle({ icon: Icon, tone, children }: { icon: LucideIcon; tone: Tone; children: React.ReactNode }) {
  return (
    <CardTitle className="flex items-center gap-3 text-base font-semibold">
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", TONE_CIRCLE[tone])}>
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      {children}
    </CardTitle>
  );
}

/** A labelled fact in a tinted box, for the summary row under the order header. */
function Fact({
  label,
  tone,
  children,
}: {
  label: string;
  tone: Tone;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0 rounded-xl px-3 py-2.5", TONE_CIRCLE[tone])}>
      <p className="text-xs font-semibold">{label}</p>
      <div className="mt-0.5 text-sm font-semibold text-foreground">{children}</div>
    </div>
  );
}

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const order = await getAdminOrder(id);
  if (!order) notFound();

  const today = trinidadToday(new Date());
  const whatsapp = waLink(order.phone, `Order ${order.orderNumber}`);
  const hasAllergy = order.allergies.trim() !== "" && order.allergies.trim() !== "None";
  // A stuck proof has no submitted payment row. An older rejected payment is not shown as the proof.
  const proof = order.latestPayment?.status === "submitted" ? order.latestPayment : null;
  const isOpen = order.status !== "completed" && order.status !== "cancelled";
  const isDelivery = order.fulfilment === "delivery";
  const paid = PAID_STATUSES.includes(order.status);
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const due = dueState(order.fulfilDate, order.status, today);
  const dueTone: Tone =
    due.label === "Overdue" ? "danger" : due.label === "Today" ? "warning" : due.label === "Tomorrow" ? "info" : "neutral";
  const totalTone: Tone = order.status === "cancelled" ? "neutral" : paid ? "success" : "info";
  const totalNote = order.status === "cancelled" ? "Cancelled" : paid ? "Paid" : "Not paid yet";

  const timeline = [
    ...order.events.map((event) => ({
      key: `event-${event.id}`,
      at: event.createdAt,
      text: EVENT_LABEL[event.kind] ?? humanise(event.kind),
      tone: EVENT_TONE[event.kind] ?? ("neutral" as Tone),
      icon: null as LucideIcon | null,
      failed: false,
    })),
    ...order.emails.map((email, index) => ({
      key: `email-${index}-${email.sentAt}`,
      at: email.sentAt,
      text: `${EMAIL_LABEL[email.template] ?? humanise(email.template)} to ${email.toEmail}`,
      tone: (email.error !== null ? "danger" : "neutral") as Tone,
      icon: Mail as LucideIcon | null,
      failed: email.error !== null,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="space-y-4">
      <Link
        href="/admin/orders"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Orders
      </Link>

      {/* Order header: who, how much, when, and the order-level action (cancel). */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="text-xl font-bold tabular-nums">{order.orderNumber}</h1>
            {order.source === "manual" ? <ManualPill /> : null}
            <StatusBadge status={order.status} />
          </div>
          {isOpen ? (
            <CardAction>
              <CancelOrderDialog orderId={order.id} />
            </CardAction>
          ) : null}
        </CardHeader>

        <CardContent className="gap-4">
          <div className="flex items-center gap-3">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", TONE_CIRCLE.neutral)}>
              <User className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-base font-semibold">{order.customerName}</p>
              <p className="break-all text-sm text-muted-foreground">
                {order.phone} · {order.email}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Fact label="Total" tone={totalTone}>
              <span className={cn("text-lg tabular-nums", order.status === "cancelled" && "line-through")}>
                {formatMoney(order.totalCents)}
              </span>
              <span className="block text-xs font-medium text-muted-foreground">{totalNote}</span>
            </Fact>
            <Fact label={isDelivery ? "Delivery" : "Pickup"} tone={dueTone}>
              <span className="block">{formatFulfilDate(order.fulfilDate)}</span>
              {due.label ? (
                <span className="block text-xs font-medium text-muted-foreground">{due.label}</span>
              ) : null}
            </Fact>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {whatsapp ? (
              <Button variant="outline" className="min-h-11 gap-2" asChild>
                <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="size-4" aria-hidden="true" />
                  WhatsApp
                </a>
              </Button>
            ) : null}
            <Button variant="outline" className={whatsapp ? "min-h-11 gap-2" : "col-span-2 min-h-11 gap-2"} asChild>
              <a href={`mailto:${order.email}`}>
                <Mail className="size-4" aria-hidden="true" />
                Email customer
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>

      {order.source === "manual" ? <ManualMarkPaidCard orderId={order.id} status={order.status} /> : null}

      <OrderNextStep orderId={order.id} status={order.status} />

      {order.status === "proof_submitted" ? (
        proof ? (
          <ProofReviewCard
            paymentId={proof.id}
            receiptPath={proof.receiptPath}
            receiptUrl={proof.receiptUrl}
            reference={proof.reference}
            totalCents={order.totalCents}
          />
        ) : (
          <Card>
            <CardHeader>
              <IconTitle icon={TriangleAlert} tone="warning">
                Payment proof
              </IconTitle>
            </CardHeader>
            <CardContent className="gap-3">
              <p className="rounded-lg bg-status-warning-bg px-3 py-2 text-sm font-medium text-status-warning">
                No proof file — ask the customer to re-upload
              </p>
              <RequestProofAgainButton orderId={order.id} />
            </CardContent>
          </Card>
        )
      ) : null}

      {/* Pickup or delivery: when and where, and the date change action. */}
      <Card>
        <CardHeader>
          <IconTitle icon={isDelivery ? Truck : Store} tone="info">
            {isDelivery ? "Delivery" : "Pickup"}
          </IconTitle>
          {isOpen ? (
            <CardAction>
              <ChangeDateDialog orderId={order.id} currentDate={order.fulfilDate} today={today} />
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          <dl className="divide-y rounded-xl border">
            <div className="flex items-start justify-between gap-3 px-3 py-2.5">
              <dt className="text-sm text-muted-foreground">Date</dt>
              <dd className="text-right text-sm">
                <DueDate date={order.fulfilDate} status={order.status} today={today} />
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3 px-3 py-2.5">
              <dt className="text-sm text-muted-foreground">{isDelivery ? "Address" : "Location"}</dt>
              <dd className="inline-flex min-w-0 items-start gap-1.5 text-right text-sm font-medium">
                <MapPin className="mt-0.5 size-4 shrink-0 text-status-info" aria-hidden="true" />
                <span className="break-words">
                  {isDelivery ? (order.address ?? "—") : (order.pickupLocation ?? "—")}
                </span>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {order.source === "manual" ? (
        <ManualPaymentsCard
          orderId={order.id}
          status={order.status}
          totalCents={order.totalCents}
          parts={order.partPayments}
          today={today}
        />
      ) : null}

      {/* Items, allergies, notes and money. */}
      <Card>
        <CardHeader>
          <IconTitle icon={ShoppingBag} tone="neutral">
            Items
          </IconTitle>
          <CardAction>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          </CardAction>
        </CardHeader>
        <CardContent className="gap-3">
          <ul className="divide-y rounded-xl border">
            {order.items.map((item, index) => (
              <li key={`${item.name}-${item.flavour}-${index}`} className="flex items-start gap-3 px-3 py-2.5">
                <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-status-info-bg px-1.5 text-sm font-bold text-status-info tabular-nums">
                  {item.quantity}×
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold">{item.name}</span>
                  <span className="block text-muted-foreground">
                    {item.unitLabel}
                    {item.flavour ? ` · ${item.flavour}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  {formatMoney(lineTotal(item.unitPriceCents, item.quantity))}
                </span>
              </li>
            ))}
          </ul>

          {hasAllergy ? (
            <p className="flex items-start gap-2 rounded-xl border border-status-warning/30 bg-status-warning-bg px-3 py-2.5 text-sm font-semibold text-status-warning">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Allergies: {order.allergies}</span>
            </p>
          ) : (
            <p className="px-1 text-sm text-muted-foreground">Allergies: none</p>
          )}

          {order.notes ? (
            <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
              <StickyNote className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>
                <span className="font-semibold">Note: </span>
                {order.notes}
              </span>
            </p>
          ) : null}

          <dl className="space-y-1.5 rounded-xl bg-muted px-3 py-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(order.subtotalCents)}</dd>
            </div>
            {order.adjustmentsCents !== 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Adjustments</dt>
                <dd className="tabular-nums">{formatMoney(order.adjustmentsCents)}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3 border-t pt-2">
              <dt className="flex items-center gap-2 text-base font-bold">
                Total
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", TONE_CIRCLE[totalTone])}>
                  {totalNote}
                </span>
              </dt>
              <dd
                className={cn(
                  "text-lg font-bold tabular-nums",
                  paid && "text-status-success",
                  order.status === "cancelled" && "text-muted-foreground line-through",
                )}
              >
                {formatMoney(order.totalCents)}
              </dd>
            </div>
          </dl>

          {order.source === "manual" && order.status !== "cancelled" ? (
            <Button variant="outline" className="min-h-11 w-full gap-2" asChild>
              <a href={`/admin/orders/${order.id}/invoice`}>
                <FileText className="size-4" aria-hidden="true" />
                Download invoice
              </a>
            </Button>
          ) : null}

          {RECEIPT_STATUSES.includes(order.status) ? (
            <Button variant="outline" className="min-h-11 w-full gap-2" asChild>
              <a href={`/admin/orders/${order.id}/receipt`}>
                <Download className="size-4" aria-hidden="true" />
                Download receipt
              </a>
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {/* What happened, newest first, coloured by kind. */}
      <Card>
        <CardHeader>
          <IconTitle icon={Clock} tone="neutral">
            History
          </IconTitle>
        </CardHeader>
        <CardContent>
          {timeline.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing yet</p>
          ) : (
            <ol className="relative space-y-4 text-sm before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-border">
              {timeline.map((entry) => (
                <li key={entry.key} className="relative flex gap-3 pl-0">
                  <span
                    className={cn("relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-card", TONE_DOT[entry.tone])}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 font-medium">
                      {entry.icon ? <entry.icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
                      <span className="break-words">{entry.text}</span>
                    </span>
                    <span className="block text-muted-foreground">{whenLabel(entry.at)}</span>
                    {entry.failed ? (
                      <span className="mt-1 inline-block rounded-full bg-status-danger-bg px-2 py-0.5 text-xs font-semibold text-status-danger">
                        Email failed to send
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
