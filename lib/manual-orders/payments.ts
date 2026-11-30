import { isIsoDate, trinidadToday } from "@/lib/dates";
import { sendReceiptEmail, type ReceiptEmailDeps, type ReviewOrder } from "@/lib/admin/verify-payment";
import { nextStatus, OrderStateError, type OrderStatus } from "@/lib/order-status";
import { balance } from "@/lib/manual-orders/math";

const REFRESH_ERROR = "Order was updated — refresh";
const NOT_MANUAL = "Only manual orders are marked paid this way";
const ORDER_NOT_FOUND = "Order not found";
const PART_CLOSED = "Part payments can't be recorded on a cancelled or completed order";
const OVER_TOTAL = "That's more than the balance still owed";

export type ManualOrderRecord = ReviewOrder & { source: "website" | "manual"; orderNumber: string };

export type PartPayment = { id: string; amountCents: number; receivedOn: string; note: string | null };

export type ManualPaymentRepo = {
  findOrder(orderId: string): Promise<ManualOrderRecord | null>;
  /** Moves the order only while it still holds `from`. Returns false when it no longer does. */
  moveOrder(orderId: string, from: OrderStatus, to: OrderStatus): Promise<boolean>;
  insertConfirmedPayment(orderId: string, amountCents: number, staffId: string, at: string): Promise<void>;
  listPartPayments(orderId: string): Promise<PartPayment[]>;
  insertPartPayment(orderId: string, part: Omit<PartPayment, "id">, staffId: string): Promise<PartPayment>;
  deletePartPayment(orderId: string, partPaymentId: string): Promise<boolean>;
  addEvent(orderId: string, kind: string, detail: Record<string, unknown>, staffId: string): Promise<void>;
};

export type ManualPaymentDeps = {
  repo: ManualPaymentRepo;
  receipt: ReceiptEmailDeps;
  staff: { userId: string };
  now: () => Date;
  /** Injected so the action can defer the email; tests await it inline. */
  defer?: (task: () => Promise<void>) => void;
};

export type ManualPaymentResult = { ok: true; emailFailed?: boolean } | { error: string };

/**
 * The owner has received the full amount and marks the manual order paid. This logs one confirmed
 * payment for the whole total, moves the order to confirmed, and emails the receipt, the same as a
 * confirmed proof. Part payments are not counted: the owner decides when the order is paid in full.
 */
export async function markManualPaid(
  input: { orderId: string; notify: boolean },
  deps: ManualPaymentDeps,
): Promise<ManualPaymentResult> {
  const order = await deps.repo.findOrder(input.orderId);
  if (!order) return { error: ORDER_NOT_FOUND };
  if (order.source !== "manual") return { error: NOT_MANUAL };

  let next: OrderStatus;
  try {
    next = nextStatus(order.status, "mark_paid");
  } catch (err) {
    if (err instanceof OrderStateError) return { error: err.message };
    throw err;
  }

  const at = deps.now().toISOString();
  await deps.repo.insertConfirmedPayment(order.id, order.totalCents, deps.staff.userId, at);

  const moved = await deps.repo.moveOrder(order.id, order.status, next);
  if (!moved) return { error: REFRESH_ERROR };

  await deps.repo.addEvent(order.id, "marked_paid", { totalCents: order.totalCents }, deps.staff.userId);
  await deps.repo.addEvent(order.id, "order_confirmed", { manual: true }, deps.staff.userId);

  if (!input.notify) return { ok: true, emailFailed: false };
  const sendEmail = async (): Promise<boolean> => sendReceiptEmail(deps.receipt, { ...order, status: next });
  if (deps.defer) {
    deps.defer(async () => {
      await sendEmail();
    });
    return { ok: true };
  }
  return { ok: true, emailFailed: await sendEmail() };
}

export type PartPaymentInput = {
  orderId: string;
  amountCents: number;
  receivedOn: string;
  note: string;
};

/** Logs money the owner has received so far. It never changes the status or sends email. */
export async function addPartPayment(
  input: PartPaymentInput,
  deps: Pick<ManualPaymentDeps, "repo" | "staff" | "now">,
): Promise<ManualPaymentResult> {
  const order = await deps.repo.findOrder(input.orderId);
  if (!order) return { error: ORDER_NOT_FOUND };
  if (order.source !== "manual") return { error: NOT_MANUAL };
  if (order.status === "cancelled" || order.status === "completed") return { error: PART_CLOSED };
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    return { error: "Enter an amount greater than zero" };
  }
  if (!isIsoDate(input.receivedOn)) return { error: "Pick a valid date" };
  if (input.receivedOn > trinidadToday(deps.now())) return { error: "The date can't be in the future" };

  const existing = await deps.repo.listPartPayments(order.id);
  const owed = balance(order.totalCents, existing.map((part) => part.amountCents)).balanceCents;
  if (input.amountCents > owed) return { error: OVER_TOTAL };

  const note = input.note.trim();
  await deps.repo.insertPartPayment(
    order.id,
    { amountCents: input.amountCents, receivedOn: input.receivedOn, note: note || null },
    deps.staff.userId,
  );
  await deps.repo.addEvent(
    order.id,
    "part_payment_recorded",
    { amountCents: input.amountCents, receivedOn: input.receivedOn },
    deps.staff.userId,
  );
  return { ok: true };
}

/** Removes a mistaken part payment. Only the log changes; the order status does not. */
export async function removePartPayment(
  input: { orderId: string; partPaymentId: string },
  deps: Pick<ManualPaymentDeps, "repo" | "staff">,
): Promise<ManualPaymentResult> {
  const removed = await deps.repo.deletePartPayment(input.orderId, input.partPaymentId);
  if (!removed) return { error: "That payment was already removed" };
  await deps.repo.addEvent(input.orderId, "part_payment_removed", { partPaymentId: input.partPaymentId }, deps.staff.userId);
  return { ok: true };
}
