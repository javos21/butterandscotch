import { describe, expect, it } from "vitest";
import {
  balance,
  isValidQuantity,
  manualSubtotalCents,
  parseAmountToCents,
} from "@/lib/manual-orders/math";

describe("parseAmountToCents", () => {
  it("reads whole and decimal TTD amounts into cents", () => {
    expect(parseAmountToCents("10")).toBe(1000);
    expect(parseAmountToCents("12.5")).toBe(1250);
    expect(parseAmountToCents("12.50")).toBe(1250);
    expect(parseAmountToCents("1,500.00")).toBe(150000);
    expect(parseAmountToCents(" 0 ")).toBe(0);
  });

  it("rejects anything that is not a non-negative amount to two decimals", () => {
    expect(parseAmountToCents("")).toBeNull();
    expect(parseAmountToCents("-5")).toBeNull();
    expect(parseAmountToCents("1.234")).toBeNull();
    expect(parseAmountToCents("abc")).toBeNull();
    expect(parseAmountToCents("1.2.3")).toBeNull();
  });
});

describe("quantity and line maths", () => {
  it("accepts whole quantities from 1 to 10,000", () => {
    expect(isValidQuantity(1)).toBe(true);
    expect(isValidQuantity(10000)).toBe(true);
    expect(isValidQuantity(0)).toBe(false);
    expect(isValidQuantity(10001)).toBe(false);
    expect(isValidQuantity(1.5)).toBe(false);
  });

  it("sums the line amounts; quantity never multiplies them", () => {
    // 12 red label cupcakes for $500 and a cake for $1,000.
    expect(manualSubtotalCents([{ amountCents: 50000 }, { amountCents: 100000 }])).toBe(150000);
    expect(manualSubtotalCents([])).toBe(0);
  });
});

describe("balance", () => {
  it("shows what is still owed after part payments", () => {
    expect(balance(150000, [50000])).toEqual({
      paidCents: 50000,
      balanceCents: 100000,
      coveredByParts: false,
    });
  });

  it("never goes negative, and reports coverage when the parts reach the total", () => {
    expect(balance(100000, [60000, 60000])).toEqual({
      paidCents: 120000,
      balanceCents: 0,
      coveredByParts: true,
    });
  });

  it("is not covered when there is nothing to pay", () => {
    expect(balance(0, [])).toEqual({ paidCents: 0, balanceCents: 0, coveredByParts: false });
  });
});
