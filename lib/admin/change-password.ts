/** Minimum length for a new staff password. Stricter than the Auth default (6) on purpose. */
export const MIN_PASSWORD_LENGTH = 12;

export type ChangePasswordField = "currentPassword" | "newPassword" | "confirmPassword";

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type ChangePasswordResult = { ok: true } | { error: string; field?: ChangePasswordField };

/** The two Supabase Auth calls the change needs, so the rules can be tested without Supabase. */
export type PasswordPort = {
  /** True when the password is correct for this email. */
  verifyCurrent(email: string, password: string): Promise<boolean>;
  /** True when the signed-in user's password was updated. */
  updatePassword(password: string): Promise<boolean>;
};

/** Checks the form fields before anything touches Auth. Returns null when they are fine. */
export function validateChangePassword(input: ChangePasswordInput): ChangePasswordResult | null {
  if (input.currentPassword === "") {
    return { error: "Enter your current password", field: "currentPassword" };
  }
  if (input.newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      field: "newPassword",
    };
  }
  if (input.newPassword === input.currentPassword) {
    return { error: "New password must be different from the current one", field: "newPassword" };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { error: "The new passwords don't match", field: "confirmPassword" };
  }
  return null;
}

/**
 * Changes the signed-in staff member's password. The current password is checked first,
 * so a stolen session alone cannot change the password.
 */
export async function changePassword(
  input: ChangePasswordInput,
  { email, port }: { email: string; port: PasswordPort },
): Promise<ChangePasswordResult> {
  const problem = validateChangePassword(input);
  if (problem) return problem;

  if (!(await port.verifyCurrent(email, input.currentPassword))) {
    return { error: "Current password is incorrect", field: "currentPassword" };
  }
  if (!(await port.updatePassword(input.newPassword))) {
    return { error: "Couldn't change the password — try again" };
  }
  return { ok: true };
}
