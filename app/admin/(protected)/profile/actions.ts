"use server";

import { changePassword, type ChangePasswordResult, type PasswordPort } from "@/lib/admin/change-password";
import { requireStaff } from "@/lib/auth/require-staff";
import { createServerSupabase } from "@/lib/supabase/server";

const SAVE_FAILED = "Couldn't change the password — try again";

/** Auth calls for the signed-in user, through the cookie-bound client. */
function supabasePasswordPort(supabase: Awaited<ReturnType<typeof createServerSupabase>>): PasswordPort {
  return {
    async verifyCurrent(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return !error;
    },
    async updatePassword(password) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) console.error("[profile] updateUser failed", error.message);
      return !error;
    },
  };
}

/** Changes the signed-in staff member's own password (FormData: currentPassword, newPassword, confirmPassword). */
export async function changePasswordAction(
  _previous: ChangePasswordResult | null,
  formData: FormData,
): Promise<ChangePasswordResult> {
  const staff = await requireStaff();
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || user.id !== staff.userId || !user.email) {
      return { error: SAVE_FAILED };
    }
    return await changePassword(
      {
        currentPassword: String(formData.get("currentPassword") ?? ""),
        newPassword: String(formData.get("newPassword") ?? ""),
        confirmPassword: String(formData.get("confirmPassword") ?? ""),
      },
      { email: user.email, port: supabasePasswordPort(supabase) },
    );
  } catch (error) {
    console.error("[profile] change password failed", error);
    return { error: SAVE_FAILED };
  }
}
