"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/require-staff";
import { defaultEmailDeps } from "@/lib/email/deps";
import { createManualOrder, type CreateManualOrderResult, type ManualOrderInput } from "@/lib/manual-orders/create";
import { manualOrderRepo } from "@/lib/manual-orders/repo";

/** Creates a manual order for a custom or catering job. Staff only; the RPC is service-role only. */
export async function createManualOrderAction(input: ManualOrderInput): Promise<CreateManualOrderResult> {
  const staff = await requireStaff();
  const result = await createManualOrder(input, {
    repo: manualOrderRepo(),
    email: defaultEmailDeps(),
    staff: { userId: staff.userId },
    now: () => new Date(),
  });
  revalidatePath("/admin", "layout");
  return result;
}
