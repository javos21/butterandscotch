"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { AlertCircleIcon, CheckCircle2, Loader2 } from "lucide-react";
import { changePasswordAction } from "./actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH, type ChangePasswordField, type ChangePasswordResult } from "@/lib/admin/change-password";

export function ChangePasswordForm() {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState<ChangePasswordResult | null, FormData>(
    changePasswordAction,
    null,
  );

  // Clear the fields once the password has changed, so nobody re-submits old values.
  useEffect(() => {
    if (state && "ok" in state) formRef.current?.reset();
  }, [state]);

  const error = state && "error" in state ? state : null;
  const errorField: ChangePasswordField | undefined = error?.field;
  const fieldError = (field: ChangePasswordField) => (errorField === field ? error?.error : undefined);

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-xl border bg-card">
      <form ref={formRef} action={formAction} noValidate>
        <div className="space-y-1 border-b px-4 py-4 md:px-6">
          <h2 id={`${id}-title`} className="text-base font-semibold">
            Change password
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            Enter your current password, then a new one of at least {MIN_PASSWORD_LENGTH} characters.
          </p>
        </div>

        <div className="space-y-5 p-4 md:p-6">
          <PasswordField
            id={`${id}-current`}
            name="currentPassword"
            label="Current password"
            autoComplete="current-password"
            error={fieldError("currentPassword")}
          />
          <PasswordField
            id={`${id}-new`}
            name="newPassword"
            label="New password"
            autoComplete="new-password"
            error={fieldError("newPassword")}
          />
          <PasswordField
            id={`${id}-confirm`}
            name="confirmPassword"
            label="Confirm new password"
            autoComplete="new-password"
            error={fieldError("confirmPassword")}
          />

          {error && !errorField ? (
            <Alert variant="destructive" role="alert">
              <AlertCircleIcon />
              <AlertDescription>{error.error}</AlertDescription>
            </Alert>
          ) : null}
          {state && "ok" in state ? (
            <Alert role="status">
              <CheckCircle2 />
              <AlertDescription>Your password has been changed.</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <div className="flex justify-end border-t px-4 py-3 md:px-6">
          <Button type="submit" className="min-h-11 w-full gap-2 sm:w-auto" disabled={isPending}>
            {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Change password
          </Button>
        </div>
      </form>
    </section>
  );
}

function PasswordField({
  id,
  name,
  label,
  autoComplete,
  error,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: string;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        type="password"
        autoComplete={autoComplete}
        className="h-11"
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
