const CURRENCY_PREFIX = "";

const numberFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Cents as "300.00". */
export function formatMoney(cents: number): string {
  return `${CURRENCY_PREFIX}${numberFormat.format(cents / 100)}`;
}

/** Like formatMoney, but drops ".00" from whole amounts ("300"). For prices on product cards. */
export function formatPrice(cents: number): string {
  if (cents % 100 !== 0) return formatMoney(cents);
  return `${CURRENCY_PREFIX}${(cents / 100).toLocaleString("en-US")}`;
}

export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Unit price times quantity, in cents. */
export function lineTotal(unitPriceCents: number, quantity: number): number {
  return unitPriceCents * quantity;
}

/**
 * A stored order line's total. Manual-order lines are priced per line ("12 cupcakes, $500") and carry
 * `line_total_cents`; every other line is unit price times quantity.
 */
export function orderLineTotal(item: { unit_price_cents: number; quantity: number; line_total_cents?: number | null }): number {
  return item.line_total_cents ?? lineTotal(item.unit_price_cents, item.quantity);
}

/** True when a stored line is priced per line, so it has no meaningful unit price to show. */
export function isPricedPerLine(item: { line_total_cents?: number | null }): boolean {
  return item.line_total_cents != null;
}
