import { balance } from "@/lib/manual-orders/math";
import type { BankDetails } from "@/lib/types";

/**
 * What an invoice shows. Part payments appear by date and amount only: the staff note on a part
 * payment is for the owner's records and never reaches the client.
 */
export type InvoiceData = {
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  issuedOn: string;
  fulfilDate: string;
  fulfilment: "pickup" | "delivery";
  location: string | null;
  /** `unitCents` is null for a line priced as a whole, which has no unit price to show. */
  lines: { description: string; quantity: number; unitCents: number | null; lineTotalCents: number }[];
  totalCents: number;
  parts: { receivedOn: string; amountCents: number }[];
  paidCents: number;
  balanceCents: number;
  paidInFull: boolean;
  bank: BankDetails;
  whatsappNumber: string;
};

export type InvoiceOrder = {
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  /** ISO timestamp the order was created. Shown as the issue date. */
  createdAt: string;
  fulfilDate: string;
  fulfilment: "pickup" | "delivery";
  pickupLocation: string | null;
  deliveryAddress: string | null;
  totalCents: number;
  paidInFull: boolean;
  /** `lineTotalCents` is set for lines priced as a whole; otherwise the total is unit price times quantity. */
  lines: { description: string; quantity: number; unitCents: number; lineTotalCents?: number | null }[];
};

/** Pure: shapes a manual order and its part payments into invoice data. Never reads the database. */
export function buildInvoiceData(
  order: InvoiceOrder,
  parts: { receivedOn: string; amountCents: number }[],
  context: { bank: BankDetails; whatsappNumber: string; issuedOn: string },
): InvoiceData {
  const owed = balance(order.totalCents, parts.map((part) => part.amountCents));
  return {
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    email: order.email,
    phone: order.phone,
    issuedOn: context.issuedOn,
    fulfilDate: order.fulfilDate,
    fulfilment: order.fulfilment,
    location: order.fulfilment === "pickup" ? order.pickupLocation : order.deliveryAddress,
    lines: order.lines.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unitCents: line.lineTotalCents != null ? null : line.unitCents,
      lineTotalCents: line.lineTotalCents ?? line.unitCents * line.quantity,
    })),
    totalCents: order.totalCents,
    parts: [...parts].sort((a, b) => a.receivedOn.localeCompare(b.receivedOn)),
    paidCents: owed.paidCents,
    balanceCents: order.paidInFull ? 0 : owed.balanceCents,
    paidInFull: order.paidInFull,
    bank: context.bank,
    whatsappNumber: context.whatsappNumber,
  };
}

export function invoiceFilename(orderNumber: string): string {
  return `Invoice-${orderNumber}.pdf`;
}
