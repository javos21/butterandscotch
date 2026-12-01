import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createManualOrder } from "@/lib/manual-orders/create";
import { addPartPayment, markManualPaid } from "@/lib/manual-orders/payments";
import { manualOrderRepo, manualPaymentRepo } from "@/lib/manual-orders/repo";
import type { EmailDeps } from "@/lib/email/types";

// Server-only modules throw outside Next.js. Stub the guard; the real route still enforces it.
vi.mock("server-only", () => ({}));

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const sent: string[] = [];
const email: EmailDeps = {
  provider: {
    async send(msg) {
      sent.push(msg.subject);
      return { id: "int" };
    },
  },
  async log() {},
};

const NOW = new Date();

describe.skipIf(!url || !serviceKey)("manual orders against local Supabase", () => {
  let orderId: string | null = null;

  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
  });

  afterAll(async () => {
    // Customer rows are shared; only the test order is removed (its items and payments cascade).
    if (orderId) await createAdminSupabase().from("orders").delete().eq("id", orderId);
  });

  it("creates, marks paid, and records a part payment through the real database", async () => {
    const { data: staffRow } = await createAdminSupabase().from("staff").select("user_id").limit(1).maybeSingle();
    if (!staffRow?.user_id) return;
    const staffId = staffRow.user_id;

    const created = await createManualOrder(
      {
        customerName: "Integration Test",
        email: `manual-int-${Date.now()}@example.test`,
        phone: "",
        fulfilDate: "2099-12-20",
        fulfilment: "pickup",
        pickupLocation: "West",
        deliveryAddress: null,
        allergies: "None",
        notes: "",
        lines: [{ description: "Test cake", quantity: 12, amountCents: 50000 }],
        emailCustomer: false,
      },
      { repo: manualOrderRepo(), email, staff: { userId: staffId }, now: () => NOW },
    );
    expect(created).toMatchObject({ ok: true });
    if (!("ok" in created)) return;
    orderId = created.id;

    const db = createAdminSupabase();
    const { data: row } = await db.from("orders").select("source, status, total_cents, policy_accepted_at").eq("id", created.id).single();
    expect(row).toMatchObject({ source: "manual", status: "awaiting_payment", total_cents: 50000, policy_accepted_at: null });

    const { data: lines } = await db.from("order_items").select("item_name, unit_label, quantity, unit_price_cents, line_total_cents").eq("order_id", created.id);
    expect(lines).toEqual([{ item_name: "Test cake", unit_label: "each", quantity: 12, unit_price_cents: 0, line_total_cents: 50000 }]);

    const part = await addPartPayment(
      { orderId: created.id, amountCents: 1500, receivedOn: "2026-11-28", note: "deposit" },
      { repo: manualPaymentRepo(), staff: { userId: staffId }, now: () => NOW },
    );
    expect(part).toEqual({ ok: true });
    const { data: afterPart } = await db.from("orders").select("status").eq("id", created.id).single();
    expect(afterPart?.status).toBe("awaiting_payment");

    const paid = await markManualPaid(
      { orderId: created.id, notify: false },
      {
        repo: manualPaymentRepo(),
        receipt: { repo: manualPaymentRepo(), email, now: () => NOW, renderPdf: async () => Buffer.from("%PDF") },
        staff: { userId: staffId },
        now: () => NOW,
      },
    );
    expect(paid).toEqual({ ok: true, emailFailed: false });
    const { data: confirmed } = await db.from("orders").select("status").eq("id", created.id).single();
    expect(confirmed?.status).toBe("confirmed");
  });
});
