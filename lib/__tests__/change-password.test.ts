import { describe, expect, test, vi } from "vitest";
import {
  changePassword,
  MIN_PASSWORD_LENGTH,
  validateChangePassword,
  type PasswordPort,
} from "@/lib/admin/change-password";

const good = {
  currentPassword: "OldPassword-2026",
  newPassword: "NewPassword-2026",
  confirmPassword: "NewPassword-2026",
};

function port(overrides: Partial<PasswordPort> = {}): PasswordPort {
  return {
    verifyCurrent: vi.fn(async () => true),
    updatePassword: vi.fn(async () => true),
    ...overrides,
  };
}

describe("validateChangePassword", () => {
  test("accepts a valid change", () => {
    expect(validateChangePassword(good)).toBeNull();
  });

  test("requires the current password", () => {
    expect(validateChangePassword({ ...good, currentPassword: "" })).toMatchObject({ field: "currentPassword" });
  });

  test("requires the new password to be at least the minimum length", () => {
    const short = "x".repeat(MIN_PASSWORD_LENGTH - 1);
    expect(validateChangePassword({ ...good, newPassword: short, confirmPassword: short })).toMatchObject({
      field: "newPassword",
    });
  });

  test("accepts a new password of exactly the minimum length", () => {
    const exact = "y".repeat(MIN_PASSWORD_LENGTH);
    expect(validateChangePassword({ ...good, newPassword: exact, confirmPassword: exact })).toBeNull();
  });

  test("rejects a new password equal to the current one", () => {
    expect(
      validateChangePassword({ currentPassword: "SamePassword-12", newPassword: "SamePassword-12", confirmPassword: "SamePassword-12" }),
    ).toMatchObject({ field: "newPassword" });
  });

  test("rejects a confirmation that does not match", () => {
    expect(validateChangePassword({ ...good, confirmPassword: "Different-Password-1" })).toMatchObject({
      field: "confirmPassword",
    });
  });
});

describe("changePassword", () => {
  test("verifies the current password, then updates it", async () => {
    const p = port();
    const result = await changePassword(good, { email: "owner@example.test", port: p });
    expect(result).toEqual({ ok: true });
    expect(p.verifyCurrent).toHaveBeenCalledWith("owner@example.test", "OldPassword-2026");
    expect(p.updatePassword).toHaveBeenCalledWith("NewPassword-2026");
  });

  test("does not touch Auth when validation fails", async () => {
    const p = port();
    const result = await changePassword({ ...good, confirmPassword: "nope-nope-nope" }, { email: "a@b.test", port: p });
    expect(result).toMatchObject({ field: "confirmPassword" });
    expect(p.verifyCurrent).not.toHaveBeenCalled();
    expect(p.updatePassword).not.toHaveBeenCalled();
  });

  test("reports a wrong current password and does not update", async () => {
    const p = port({ verifyCurrent: vi.fn(async () => false) });
    const result = await changePassword(good, { email: "a@b.test", port: p });
    expect(result).toEqual({ error: "Current password is incorrect", field: "currentPassword" });
    expect(p.updatePassword).not.toHaveBeenCalled();
  });

  test("reports a failed update", async () => {
    const p = port({ updatePassword: vi.fn(async () => false) });
    const result = await changePassword(good, { email: "a@b.test", port: p });
    expect(result).toEqual({ error: "Couldn't change the password — try again" });
  });
});
