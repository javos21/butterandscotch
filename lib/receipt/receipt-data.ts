import type { OrderStatus } from "@/lib/order-status";

/** Statuses in which a receipt exists: the payment has been confirmed. */
export const RECEIPT_STATUSES: readonly OrderStatus[] = ["confirmed", "ready", "completed"];

export function hasReceipt(status: OrderStatus): boolean {
  return RECEIPT_STATUSES.includes(status);
}

export type ReceiptData = {
  orderNumber: string;
  customerName: string;
  /** ISO "YYYY-MM-DD" date the payment was confirmed. */
  paidOn: string;
  /** ISO "YYYY-MM-DD" fulfilment date. */
  fulfilDate: string;
  fulfilment: "pickup" | "delivery";
  lines: {
    name: string;
    flavour: string | null;
    quantity: number;
    /** Null for a line priced as a whole (manual orders), which has no unit price to show. */
    unitPriceCents: number | null;
    lineTotalCents: number;
  }[];
  adjustmentsCents: number;
  totalCents: number;
  whatsappNumber: string;
};

/** The order fields a receipt needs. Amounts are integer cents. */
export type ReceiptOrder = {
  orderNumber: string;
  customerName: string;
  fulfilDate: string;
  fulfilment: "pickup" | "delivery";
  adjustmentsCents: number;
  totalCents: number;
  items: {
    name: string;
    flavour: string | null;
    quantity: number;
    unitPriceCents: number;
    /** Set when the line is priced as a whole (manual orders); otherwise unit price times quantity. */
    lineTotalCents?: number | null;
  }[];
};

/** Shapes an order into receipt data. The total is the order's stored total, not a recomputed one. */
export function buildReceiptData(
  order: ReceiptOrder,
  paidOn: string,
  whatsappNumber: string,
): ReceiptData {
  return {
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    paidOn,
    fulfilDate: order.fulfilDate,
    fulfilment: order.fulfilment,
    lines: order.items.map((item) => ({
      name: item.name,
      flavour: item.flavour,
      quantity: item.quantity,
      unitPriceCents: item.lineTotalCents != null ? null : item.unitPriceCents,
      lineTotalCents: item.lineTotalCents ?? item.unitPriceCents * item.quantity,
    })),
    adjustmentsCents: order.adjustmentsCents,
    totalCents: order.totalCents,
    whatsappNumber,
  };
}

/** The download name, e.g. Butter-and-Scotch-receipt-BS-0142.pdf. */
export function receiptFilename(orderNumber: string): string {
  return `Butter-and-Scotch-receipt-${orderNumber}.pdf`;
}
