import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { renderInvoicePdf } from "@/lib/invoice/render-invoice";
import { buildInvoiceData } from "@/lib/invoice/invoice-data";

const BANK = { bank: "Scotiabank", account_name: "Butter & Scotch", account_type: "Savings", transit: "1", account_no_same_bank: "2", account_no_other_bank: "3" };

describe("renderInvoicePdf", () => {
  it("renders a PDF for an unpaid order with a part payment", async () => {
    const data = buildInvoiceData(
      {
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
      },
      [{ receivedOn: "2026-11-30", amountCents: 100000 }],
      { bank: BANK, whatsappNumber: "+18685550100", issuedOn: "2026-11-28" },
    );
    const pdf = await renderInvoicePdf(data);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pdf.length).toBeGreaterThan(1000);
  }, 30000);
});
