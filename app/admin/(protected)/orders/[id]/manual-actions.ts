"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { renderReceiptPdf } from "@/lib/receipt/render-receipt";
import { defaultEmailDeps } from "@/lib/email/deps";
import {
  addPartPayment,
  markManualPaid,
  removePartPayment,
  type ManualPaymentResult,
} from "@/lib/manual-orders/payments";
import { manualPaymentRepo } from "@/lib/manual-orders/repo";

const SAFE_ERROR = "Something went wrong — refresh and try again";

const markPaidSchema = z.object({ orderId: z.string().min(1), notify: z.boolean() });
const partSchema = z.object({
  orderId: z.string().min(1),
  amountCents: z.number().int(),
  receivedOn: z.string(),
  note: z.string().max(200),
});
const removeSchema = z.object({ orderId: z.string().min(1), partPaymentId: z.string().min(1) });

function deps(userId: string) {
  return {
    repo: manualPaymentRepo(),
    staff: { userId },
    now: () => new Date(),
    receipt: {
      repo: manualPaymentRepo(),
      email: defaultEmailDeps(),
      now: () => new Date(),
      renderPdf: renderReceiptPdf,
    },
  };
}

/** Marks a manual order paid in full. Logs the payment, confirms the order and emails the receipt. */
export async function markManualPaidAction(input: { orderId: string; notify: boolean }): Promise<ManualPaymentResult> {
  const staff = await requireStaff();
  const parsed = markPaidSchema.safeParse(input);
  if (!parsed.success) return { error: SAFE_ERROR };
  const result = await markManualPaid(parsed.data, deps(staff.userId));
  revalidatePath("/admin", "layout");
  return result;
}

export async function addPartPaymentAction(input: {
  orderId: string;
  amountCents: number;
  receivedOn: string;
  note: string;
}): Promise<ManualPaymentResult> {
  const staff = await requireStaff();
  const parsed = partSchema.safeParse(input);
  if (!parsed.success) return { error: SAFE_ERROR };
  const result = await addPartPayment(parsed.data, deps(staff.userId));
  revalidatePath("/admin", "layout");
  return result;
}

export async function removePartPaymentAction(input: {
  orderId: string;
  partPaymentId: string;
}): Promise<ManualPaymentResult> {
  const staff = await requireStaff();
  const parsed = removeSchema.safeParse(input);
  if (!parsed.success) return { error: SAFE_ERROR };
  const result = await removePartPayment(parsed.data, deps(staff.userId));
  revalidatePath("/admin", "layout");
  return result;
}
