import { beforeEach, describe, expect, it, vi } from "vitest";
import { createManualOrder, type ManualOrderRepo, type NewManualOrder } from "@/lib/manual-orders/create";
import {
  addPartPayment,
  markManualPaid,
  removePartPayment,
  type ManualOrderRecord,
  type ManualPaymentRepo,
  type PartPayment,
} from "@/lib/manual-orders/payments";
import type { EmailDeps, EmailLogEntry } from "@/lib/email/types";
import type { OrderStatus } from "@/lib/order-status";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
});

const NOW = new Date("2026-11-28T12:00:00Z");
const TODAY = "2026-11-28";

function recordingEmail() {
  const sent: { to: string; subject: string }[] = [];
  const logs: EmailLogEntry[] = [];
  const email: EmailDeps = {
    provider: {
      async send(msg) {
        sent.push({ to: msg.to, subject: msg.subject });
        return { id: `msg-${sent.length}` };
      },
    },
    async log(entry) {
      logs.push(entry);
    },
  };
  return { sent, logs, email };
}

const BANK = {
  bank: "Scotiabank",
  account_name: "Butter & Scotch",
  account_type: "Savings",
  transit: "00000",
  account_no_same_bank: "123",
  account_no_other_bank: "456",
};

function createRepo() {
  const inserted: { order: NewManualOrder; lines: { description: string; quantity: number; amountCents: number }[] }[] = [];
  const events: { kind: string; detail: Record<string, unknown> }[] = [];
  const repo: ManualOrderRepo = {
    async getPolicyVersion() {
      return 3;
    },
    async insertManualOrder(order, lines) {
      inserted.push({ order, lines });
      return { id: "order-1", orderNumber: "BS-0500", token: order.accessToken };
    },
    async addEvent(_orderId, kind, detail) {
      events.push({ kind, detail });
    },
    async getBank() {
      return BANK;
    },
  };
  return { repo, inserted, events };
}

const baseInput = {
  customerName: "Asha Mohammed",
  email: "Asha@Example.com",
  phone: "",
  fulfilDate: "2026-12-10",
  fulfilment: "pickup" as const,
  pickupLocation: "West",
  deliveryAddress: null,
  allergies: "None",
  notes: "",
  lines: [
    { description: "Wedding cake, three tiers", quantity: 1, amountCents: 150000 },
    { description: "Cupcakes", quantity: 150, amountCents: 150000 },
  ],
  emailCustomer: true,
};

describe("createManualOrder", () => {
  it("stores free-text lines, totals them, and skips policy acceptance", async () => {
    const { repo, inserted, events } = createRepo();
    const mail = recordingEmail();
    const result = await createManualOrder(baseInput, {
      repo,
      email: mail.email,
      staff: { userId: "staff-1" },
      now: () => NOW,
      newToken: () => "tok-1",
    });

    expect(result).toEqual({ ok: true, id: "order-1", orderNumber: "BS-0500", emailFailed: false });
    expect(inserted[0].order.subtotalCents).toBe(300000);
    expect(inserted[0].order.totalCents).toBe(300000);
    expect(inserted[0].order.email).toBe("asha@example.com");
    expect(inserted[0].order.policyVersion).toBe(3);
    expect(inserted[0].order.pickupLocation).toBe("West");
    expect(inserted[0].order.deliveryAddress).toBeNull();
    expect(inserted[0].lines).toHaveLength(2);
    expect(events.map((e) => e.kind)).toEqual(["manual_order_created"]);
    expect(mail.sent).toEqual([{ to: "asha@example.com", subject: expect.stringContaining("BS-0500") }]);
  });

  it("does not email the customer when told not to", async () => {
    const { repo } = createRepo();
    const mail = recordingEmail();
    await createManualOrder({ ...baseInput, emailCustomer: false }, {
      repo, email: mail.email, staff: { userId: "s" }, now: () => NOW, newToken: () => "t",
    });
    expect(mail.sent).toHaveLength(0);
  });

  it("allows a date that is full or blocked on the website, because it is staff's call", async () => {
    const { repo } = createRepo();
    const result = await createManualOrder({ ...baseInput, fulfilDate: TODAY }, {
      repo, email: recordingEmail().email, staff: { userId: "s" }, now: () => NOW, newToken: () => "t",
    });
    expect(result).toMatchObject({ ok: true });
  });

  it("refuses a past date", async () => {
    const { repo } = createRepo();
    const result = await createManualOrder({ ...baseInput, fulfilDate: "2026-11-27" }, {
      repo, email: recordingEmail().email, staff: { userId: "s" }, now: () => NOW, newToken: () => "t",
    });
    expect(result).toEqual({ error: "Pick today or a later date" });
  });

  it("refuses an order with no lines, a zero quantity, or a missing pickup location", async () => {
    const { repo } = createRepo();
    const deps = { repo, email: recordingEmail().email, staff: { userId: "s" }, now: () => NOW, newToken: () => "t" };
    expect(await createManualOrder({ ...baseInput, lines: [] }, deps)).toMatchObject({ error: expect.any(String) });
    expect(
      await createManualOrder({ ...baseInput, lines: [{ description: "x", quantity: 0, amountCents: 100 }] }, deps),
    ).toMatchObject({ error: expect.any(String) });
    expect(await createManualOrder({ ...baseInput, pickupLocation: null }, deps)).toMatchObject({
      error: "Choose a pickup location",
    });
  });
});

type OrderState = { status: OrderStatus; parts: PartPayment[]; payments: number; events: string[] };

function paymentRepo(initial: { status: OrderStatus; source?: "website" | "manual"; total?: number }) {
  const state: OrderState = { status: initial.status, parts: [], payments: 0, events: [] };
  const record: ManualOrderRecord = {
    id: "order-1",
    orderNumber: "BS-0500",
    accessToken: "tok",
    customerName: "Asha",
    email: "asha@example.com",
    status: initial.status,
    source: initial.source ?? "manual",
    fulfilment: "pickup",
    fulfilDate: "2026-12-10",
    adjustmentsCents: 0,
    totalCents: initial.total ?? 300000,
    items: [{ name: "Cupcakes", flavour: null, quantity: 150, unitPriceCents: 1000 }],
  };
  let nextId = 1;
  const repo: ManualPaymentRepo & { getWhatsappNumber(): Promise<string> } = {
    async findOrder() {
      return { ...record, status: state.status };
    },
    async moveOrder(_id, from, to) {
      if (state.status !== from) return false;
      state.status = to;
      return true;
    },
    async insertConfirmedPayment() {
      state.payments += 1;
    },
    async listPartPayments() {
      return [...state.parts];
    },
    async insertPartPayment(_id, part) {
      const row = { id: `part-${nextId++}`, ...part };
      state.parts.push(row);
      return row;
    },
    async deletePartPayment(_id, partId) {
      const before = state.parts.length;
      state.parts = state.parts.filter((p) => p.id !== partId);
      return state.parts.length < before;
    },
    async addEvent(_id, kind) {
      state.events.push(kind);
    },
    async getWhatsappNumber() {
      return "+18685550100";
    },
  };
  return { repo, state };
}

const receiptDeps = (mail: ReturnType<typeof recordingEmail>) => ({
  repo: { getWhatsappNumber: async () => "+18685550100" },
  email: mail.email,
  now: () => NOW,
  renderPdf: async () => Buffer.from("%PDF"),
});

describe("markManualPaid", () => {
  it("confirms an unpaid manual order, logs one payment for the total, and emails the receipt", async () => {
    const { repo, state } = paymentRepo({ status: "awaiting_payment" });
    const mail = recordingEmail();
    const result = await markManualPaid({ orderId: "order-1", notify: true }, {
      repo, receipt: receiptDeps(mail), staff: { userId: "s" }, now: () => NOW,
    });
    expect(result).toEqual({ ok: true, emailFailed: false });
    expect(state.status).toBe("confirmed");
    expect(state.payments).toBe(1);
    expect(state.events).toEqual(["marked_paid", "order_confirmed"]);
    expect(mail.sent.map((m) => m.subject)).toEqual([expect.stringContaining("confirmed")]);
  });

  it("confirms without email when notify is off", async () => {
    const { repo, state } = paymentRepo({ status: "awaiting_payment" });
    const mail = recordingEmail();
    await markManualPaid({ orderId: "order-1", notify: false }, {
      repo, receipt: receiptDeps(mail), staff: { userId: "s" }, now: () => NOW,
    });
    expect(state.status).toBe("confirmed");
    expect(mail.sent).toHaveLength(0);
  });

  it("is refused for website orders", async () => {
    const { repo, state } = paymentRepo({ status: "awaiting_payment", source: "website" });
    const result = await markManualPaid({ orderId: "order-1", notify: true }, {
      repo, receipt: receiptDeps(recordingEmail()), staff: { userId: "s" }, now: () => NOW,
    });
    expect(result).toEqual({ error: "Only manual orders are marked paid this way" });
    expect(state.payments).toBe(0);
  });

  it("is refused once the order is already confirmed", async () => {
    const { repo } = paymentRepo({ status: "confirmed" });
    const result = await markManualPaid({ orderId: "order-1", notify: true }, {
      repo, receipt: receiptDeps(recordingEmail()), staff: { userId: "s" }, now: () => NOW,
    });
    expect(result).toMatchObject({ error: expect.stringMatching(/Can.t mark/) });
  });
});

describe("part payments", () => {
  it("logs a part payment without changing the status or sending email", async () => {
    const { repo, state } = paymentRepo({ status: "awaiting_payment" });
    const result = await addPartPayment(
      { orderId: "order-1", amountCents: 100000, receivedOn: TODAY, note: "  first deposit " },
      { repo, staff: { userId: "s" }, now: () => NOW },
    );
    expect(result).toEqual({ ok: true });
    expect(state.status).toBe("awaiting_payment");
    expect(state.parts).toEqual([{ id: "part-1", amountCents: 100000, receivedOn: TODAY, note: "first deposit" }]);
    expect(state.events).toEqual(["part_payment_recorded"]);
  });

  it("refuses a part payment larger than the balance still owed", async () => {
    const { repo } = paymentRepo({ status: "awaiting_payment", total: 300000 });
    const deps = { repo, staff: { userId: "s" }, now: () => NOW };
    await addPartPayment({ orderId: "order-1", amountCents: 200000, receivedOn: TODAY, note: "" }, deps);
    const result = await addPartPayment({ orderId: "order-1", amountCents: 200000, receivedOn: TODAY, note: "" }, deps);
    expect(result).toEqual({ error: "That's more than the balance still owed" });
  });

  it("refuses zero, future dates, and website orders", async () => {
    const { repo } = paymentRepo({ status: "awaiting_payment" });
    const deps = { repo, staff: { userId: "s" }, now: () => NOW };
    expect(await addPartPayment({ orderId: "order-1", amountCents: 0, receivedOn: TODAY, note: "" }, deps)).toEqual({
      error: "Enter an amount greater than zero",
    });
    expect(await addPartPayment({ orderId: "order-1", amountCents: 100, receivedOn: "2026-12-01", note: "" }, deps)).toEqual({
      error: "The date can't be in the future",
    });
    const website = paymentRepo({ status: "awaiting_payment", source: "website" });
    expect(
      await addPartPayment({ orderId: "order-1", amountCents: 100, receivedOn: TODAY, note: "" }, {
        repo: website.repo, staff: { userId: "s" }, now: () => NOW,
      }),
    ).toEqual({ error: "Only manual orders are marked paid this way" });
  });

  it("refuses part payments on cancelled or completed orders", async () => {
    const { repo } = paymentRepo({ status: "cancelled" });
    expect(
      await addPartPayment({ orderId: "order-1", amountCents: 100, receivedOn: TODAY, note: "" }, {
        repo, staff: { userId: "s" }, now: () => NOW,
      }),
    ).toEqual({ error: "Part payments can't be recorded on a cancelled or completed order" });
  });

  it("removes a mistaken part payment and says so when it is already gone", async () => {
    const { repo, state } = paymentRepo({ status: "awaiting_payment" });
    const deps = { repo, staff: { userId: "s" }, now: () => NOW };
    await addPartPayment({ orderId: "order-1", amountCents: 500, receivedOn: TODAY, note: "" }, deps);
    expect(await removePartPayment({ orderId: "order-1", partPaymentId: "part-1" }, deps)).toEqual({ ok: true });
    expect(state.parts).toHaveLength(0);
    expect(await removePartPayment({ orderId: "order-1", partPaymentId: "part-1" }, deps)).toEqual({
      error: "That payment was already removed",
    });
  });
});

describe("proof upload is refused for manual orders", () => {
  it("returns the no-proof message instead of accepting a file", async () => {
    const { submitProof } = await import("@/lib/orders/submit-proof");
    const { MANUAL_NO_PROOF } = await import("@/lib/orders/submit-proof");
    const result = await submitProof(
      { token: "tok", reference: "", file: null } as never,
      {
        repo: {
          getOrderByToken: async () => ({
            id: "order-1",
            order_number: "BS-0500",
            access_token: "tok",
            customer_name: "Asha",
            email: "asha@example.com",
            status: "awaiting_payment",
            source: "manual",
            total_cents: 300000,
            payments: [],
          }),
        } as never,
      } as never,
    );
    expect(result).toEqual({ error: MANUAL_NO_PROOF });
  });
});
