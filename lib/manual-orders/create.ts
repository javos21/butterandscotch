import { randomBytes } from "node:crypto";
import { z } from "zod";
import { isIsoDate, trinidadToday } from "@/lib/dates";
import { sendTemplate, type EmailDeps } from "@/lib/email/send";
import type { BankDetails } from "@/lib/types";
import { MAX_LINES, isValidQuantity, manualLineTotalCents, manualSubtotalCents } from "@/lib/manual-orders/math";

const CREATE_ERROR = "Couldn't create the order — check the details and try again";

export const manualLineSchema = z.object({
  description: z.string().trim().min(1, "Describe the item").max(200, "Keep the description under 200 characters"),
  quantity: z.number().int().refine(isValidQuantity, "Quantity must be a whole number from 1 to 10,000"),
  unitCents: z.number().int().min(0, "Amount can't be negative"),
});

export const manualOrderSchema = z
  .object({
    customerName: z.string().trim().min(1, "Enter the customer's name").max(100),
    email: z.string().trim().email("Enter a valid email address").max(200),
    phone: z.string().trim().max(40),
    fulfilDate: z.string().refine(isIsoDate, "Pick a valid date"),
    fulfilment: z.enum(["pickup", "delivery"]),
    pickupLocation: z.string().trim().max(200).nullable(),
    deliveryAddress: z.string().trim().max(500).nullable(),
    allergies: z.string().trim().min(1, "Enter allergies, or 'None'").max(300),
    notes: z.string().trim().max(1000),
    lines: z.array(manualLineSchema).min(1, "Add at least one line").max(MAX_LINES, `Use at most ${MAX_LINES} lines`),
    emailCustomer: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.fulfilment === "pickup" && !value.pickupLocation) {
      ctx.addIssue({ code: "custom", path: ["pickupLocation"], message: "Choose a pickup location" });
    }
    if (value.fulfilment === "delivery" && !value.deliveryAddress) {
      ctx.addIssue({ code: "custom", path: ["deliveryAddress"], message: "Enter the delivery address" });
    }
  });

export type ManualOrderInput = z.infer<typeof manualOrderSchema>;

export type NewManualOrder = {
  idempotencyKey: string;
  accessToken: string;
  customerName: string;
  email: string;
  phone: string;
  fulfilment: "pickup" | "delivery";
  deliveryAddress: string | null;
  pickupLocation: string | null;
  fulfilDate: string;
  allergies: string;
  notes: string | null;
  subtotalCents: number;
  totalCents: number;
  policyVersion: number;
};

export type ManualOrderRepo = {
  getPolicyVersion(): Promise<number>;
  insertManualOrder(
    order: NewManualOrder,
    lines: { description: string; quantity: number; unitCents: number }[],
  ): Promise<{ id: string; orderNumber: string; token: string }>;
  addEvent(orderId: string, kind: string, detail: Record<string, unknown>, staffId: string): Promise<void>;
  getBank(): Promise<BankDetails>;
};

export type CreateManualOrderDeps = {
  repo: ManualOrderRepo;
  email: EmailDeps;
  staff: { userId: string };
  now: () => Date;
  /** Injected so tests can pin the random parts. */
  newToken?: () => string;
};

export type CreateManualOrderResult = { ok: true; id: string; orderNumber: string; emailFailed: boolean } | { error: string };

function defaultToken(): string {
  return randomBytes(24).toString("base64url");
}

/**
 * Creates a manual order: a normal order with free-text lines, no daily cap, and no customer policy
 * acceptance. Prices are whatever the owner typed, stored as unit price times quantity. The customer
 * gets the usual order email (private link and bank details) when `emailCustomer` is true.
 */
export async function createManualOrder(
  input: unknown,
  deps: CreateManualOrderDeps,
): Promise<CreateManualOrderResult> {
  const parsed = manualOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? CREATE_ERROR };
  }
  const order = parsed.data;

  const today = trinidadToday(deps.now());
  if (order.fulfilDate < today) return { error: "Pick today or a later date" };

  const subtotalCents = manualSubtotalCents(order.lines.map((line) => ({ unitCents: line.unitCents, quantity: line.quantity })));
  const policyVersion = await deps.repo.getPolicyVersion();
  const token = (deps.newToken ?? defaultToken)();

  const created = await deps.repo.insertManualOrder(
    {
      idempotencyKey: token,
      accessToken: token,
      customerName: order.customerName,
      email: order.email.toLowerCase(),
      phone: order.phone,
      fulfilment: order.fulfilment,
      deliveryAddress: order.fulfilment === "delivery" ? (order.deliveryAddress ?? null) : null,
      pickupLocation: order.fulfilment === "pickup" ? (order.pickupLocation ?? null) : null,
      fulfilDate: order.fulfilDate,
      allergies: order.allergies,
      notes: order.notes || null,
      subtotalCents,
      totalCents: subtotalCents,
      policyVersion,
    },
    order.lines.map((line) => ({ description: line.description, quantity: line.quantity, unitCents: line.unitCents })),
  );

  await deps.repo.addEvent(created.id, "manual_order_created", { lines: order.lines.length }, deps.staff.userId);

  let emailFailed = false;
  if (order.emailCustomer) {
    const sent = await sendTemplate(deps.email, {
      orderId: created.id,
      template: "order_received",
      to: order.email.toLowerCase(),
      data: {
        orderNumber: created.orderNumber,
        token: created.token,
        customerName: order.customerName,
        items: order.lines.map((line) => ({
          name: line.description,
          flavour: null,
          quantity: line.quantity,
          lineTotalCents: manualLineTotalCents(line.unitCents, line.quantity),
        })),
        subtotalCents,
        totalCents: subtotalCents,
        fulfilment: order.fulfilment,
        bank: await deps.repo.getBank(),
        manual: true,
      },
    });
    emailFailed = !sent.ok;
  }

  return { ok: true, id: created.id, orderNumber: created.orderNumber, emailFailed };
}
