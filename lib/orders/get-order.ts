import "server-only";
import { isPricedPerLine, orderLineTotal } from "@/lib/money";
import { getBankDetails, getPublicSettings } from "@/lib/data/settings";
import { paymentOpen, STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { createAdminSupabase } from "@/lib/supabase/admin";
import type { BankDetails } from "@/lib/types";

/** Statuses in which the pickup location and hours are shared with the customer. */
const PICKUP_INFO_STATUSES: readonly OrderStatus[] = ["confirmed", "ready", "completed"];

export type OrderViewItem = {
  name: string;
  flavour: string | null;
  quantity: number;
  unitLabel: string;
  lineTotalCents: number;
};

export type OrderViewPayment = {
  status: "submitted" | "confirmed" | "rejected";
  rejectReason: string | null;
  createdAt: string;
};

/**
 * What the customer's private order page may show. No email, phone or access token.
 * Amounts are integer cents.
 */
export type OrderView = {
  orderNumber: string;
  status: OrderStatus;
  statusLabel: string;
  customerName: string;
  createdAt: string;
  fulfilment: "pickup" | "delivery";
  address: string | null;
  /** ISO "YYYY-MM-DD". */
  fulfilDate: string;
  items: OrderViewItem[];
  subtotalCents: number;
  adjustmentsCents: number;
  totalCents: number;
  /** Bank details to pay into. Set only while the customer can still pay. */
  bank: BankDetails | null;
  /** Website orders only. Manual orders are paid by transfer and confirmed by staff, never by proof. */
  canUploadProof: boolean;
  /** A manual order created by staff (custom or catering). */
  manual: {
    /** Money the owner has logged so far, oldest first. Notes are staff-only and never included. */
    parts: { receivedOn: string; amountCents: number }[];
    paidCents: number;
    balanceCents: number;
    paidInFull: boolean;
    /** The invoice is downloadable for any manual order that is not cancelled. */
    invoiceAvailable: boolean;
  } | null;
  /** The most recent payment proof, or null if none was uploaded. */
  latestPayment: OrderViewPayment | null;
  /** Pickup location and hours. Set only for a pickup order that is confirmed, ready or completed. */
  pickupInfo: string | null;
  whatsappNumber: string;
};

/** The order behind a private access token, shaped for the customer page. Null if no order has it. */
export async function getOrderView(token: string): Promise<OrderView | null> {
  const { data, error } = await createAdminSupabase()
    .from("orders")
    .select("*, order_items(*), payments(*), part_payments(*)")
    .eq("access_token", token)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const status = data.status as OrderStatus;
  const fulfilment = data.fulfilment as OrderView["fulfilment"];
  const settings = await getPublicSettings();
  const isManual = data.source === "manual";
  const canUploadProof = paymentOpen(status) && !isManual;
  // Bank details are needed to pay whether or not a proof can be uploaded.
  const bank = paymentOpen(status) ? await getBankDetails() : null;

  const manual = isManual
    ? (() => {
        const parts = [...data.part_payments]
          .sort((a, b) => a.received_on.localeCompare(b.received_on) || a.created_at.localeCompare(b.created_at))
          .map((part) => ({ receivedOn: part.received_on, amountCents: part.amount_cents }));
        const paidCents = parts.reduce((sum, part) => sum + part.amountCents, 0);
        const paidInFull = status === "confirmed" || status === "ready" || status === "completed";
        return {
          parts,
          paidCents,
          balanceCents: paidInFull ? 0 : Math.max(0, data.total_cents - paidCents),
          paidInFull,
          invoiceAvailable: status !== "cancelled",
        };
      })()
    : null;

  const latest =
    [...data.payments].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;

  return {
    orderNumber: data.order_number,
    status,
    statusLabel: STATUS_LABEL[status],
    customerName: data.customer_name,
    createdAt: data.created_at,
    fulfilment,
    address: data.delivery_address,
    fulfilDate: data.fulfil_date,
    // Sorted here, not in the query: an embed without an order is not guaranteed to stay stable.
    items: [...data.order_items]
      .sort(
        (a, b) =>
          a.item_name.localeCompare(b.item_name) ||
          (a.flavour ?? "").localeCompare(b.flavour ?? "") ||
          a.id.localeCompare(b.id),
      )
      .map((item) => ({
      name: item.item_name,
      flavour: item.flavour,
      quantity: item.quantity,
      unitLabel: isPricedPerLine(item) ? "" : item.unit_label,
      lineTotalCents: orderLineTotal(item),
    })),
    subtotalCents: data.subtotal_cents,
    adjustmentsCents: data.adjustments_cents,
    totalCents: data.total_cents,
    bank,
    canUploadProof,
    manual,
    latestPayment: latest
      ? {
          status: latest.status as OrderViewPayment["status"],
          rejectReason: latest.reject_reason,
          createdAt: latest.created_at,
        }
      : null,
    pickupInfo:
      fulfilment === "pickup" && PICKUP_INFO_STATUSES.includes(status)
        ? settings.pickup_info
        : null,
    whatsappNumber: settings.whatsapp_number,
  };
}
