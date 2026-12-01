import { describe, expect, it } from "vitest";
import { buildInvoiceData, type InvoiceOrder } from "@/lib/invoice/invoice-data";

const BANK = { bank: "Scotiabank", account_name: "Butter & Scotch", account_type: "Savings", transit: "1", account_no_same_bank: "2", account_no_other_bank: "3" };
const ORDER: InvoiceOrder = {
  orderNumber: "BS-0500",
  customerName: "Asha",
  email: "asha@example.com",
  phone: "",
  createdAt: "2026-11-28T12:00:00Z",
  fulfilDate: "2026-12-10",
  fulfilment: "pickup",
  pickupLocation: "West",
  deliveryAddress: null,
  totalCents: 300000,
  paidInFull: false,
  lines: [{ description: "Wedding cake", quantity: 3, unitCents: 100000 }],
};
const CONTEXT = { bank: BANK, whatsappNumber: "+18685550100", issuedOn: "2026-11-28" };

describe("buildInvoiceData", () => {
  it("shows the balance still owed after part payments, and the lines with totals", () => {
    const data = buildInvoiceData(ORDER, [{ receivedOn: "2026-11-30", amountCents: 100000 }], CONTEXT);
    expect(data.lines).toEqual([{ description: "Wedding cake", quantity: 3, unitCents: 100000, lineTotalCents: 300000 }]);
    expect(data.paidCents).toBe(100000);
    expect(data.balanceCents).toBe(200000);
    expect(data.paidInFull).toBe(false);
    expect(data.location).toBe("West");
  });

  it("shows a line priced as a whole with its amount and no unit price", () => {
    const data = buildInvoiceData(
      { ...ORDER, lines: [{ description: "Red label cupcakes", quantity: 12, unitCents: 0, lineTotalCents: 50000 }] },
      [],
      CONTEXT,
    );
    expect(data.lines).toEqual([{ description: "Red label cupcakes", quantity: 12, unitCents: null, lineTotalCents: 50000 }]);
  });

  it("shows no balance once marked paid in full", () => {
    const data = buildInvoiceData({ ...ORDER, paidInFull: true }, [{ receivedOn: "2026-11-30", amountCents: 100000 }], CONTEXT);
    expect(data.balanceCents).toBe(0);
    expect(data.paidInFull).toBe(true);
  });

  it("lists part payments by date with no staff notes", () => {
    const data = buildInvoiceData(ORDER, [
      { receivedOn: "2026-12-01", amountCents: 50000 },
      { receivedOn: "2026-11-30", amountCents: 50000 },
    ], CONTEXT);
    expect(data.parts.map((p) => p.receivedOn)).toEqual(["2026-11-30", "2026-12-01"]);
    expect(Object.keys(data.parts[0])).toEqual(["receivedOn", "amountCents"]);
  });

  it("uses the delivery address for delivery orders", () => {
    const data = buildInvoiceData({ ...ORDER, fulfilment: "delivery", pickupLocation: null, deliveryAddress: "12 Main St" }, [], CONTEXT);
    expect(data.location).toBe("12 Main St");
  });
});
