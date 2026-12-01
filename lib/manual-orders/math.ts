/**
 * Pure money rules for manual orders (see docs/superpowers/specs/2026-11-28-manual-orders-design.md).
 * Amounts are TTD cents. The owner types one amount for each whole line ("12 cupcakes, $500"); the
 * quantity is kept for records only. Nothing here touches the database.
 */

export const MAX_LINE_QUANTITY = 10000;
export const MAX_LINES = 50;

/**
 * Parses a typed TTD amount ("1,500", "12.5", "12.50") into cents. Returns null for anything that is
 * not a non-negative amount with at most two decimal places.
 */
export function parseAmountToCents(text: string): number | null {
  const cleaned = text.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Quantity must be a whole number from 1 to MAX_LINE_QUANTITY. */
export function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_LINE_QUANTITY;
}

/** The order subtotal is the sum of the line amounts. Quantity never multiplies the amount. */
export function manualSubtotalCents(lines: { amountCents: number }[]): number {
  return lines.reduce((sum, line) => sum + line.amountCents, 0);
}

export type Balance = {
  paidCents: number;
  balanceCents: number;
  /** True when the part payments cover the whole total. Only Mark paid makes an order paid. */
  coveredByParts: boolean;
};

/** What has been logged against the total. The balance never goes below zero. */
export function balance(totalCents: number, partPaymentsCents: number[]): Balance {
  const paidCents = partPaymentsCents.reduce((sum, cents) => sum + cents, 0);
  const balanceCents = Math.max(0, totalCents - paidCents);
  return { paidCents, balanceCents, coveredByParts: paidCents >= totalCents && totalCents > 0 };
}
