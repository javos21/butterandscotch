"use client";

import { useState, useTransition, type FormEvent } from "react";
import { CircleCheck } from "lucide-react";
import { joinCommunityAction } from "@/app/(shop)/community/actions";
import { COMMUNITY_CONSENT_TEXT } from "@/lib/customers/consent-text";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-holly focus-visible:ring-offset-2 focus-visible:ring-offset-card-cream";

/**
 * Footer "Join the community" panel. Saves the email with its own opt-in, separate from broadcast.
 * After a successful join the heading stays and the form is replaced by a thank-you line.
 */
export function CommunitySignup() {
  const [status, setStatus] = useState<{ kind: "idle" } | { kind: "ok" } | { kind: "error"; message: string }>({
    kind: "idle",
  });
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const result = await joinCommunityAction(data);
        setStatus(result.ok ? { kind: "ok" } : { kind: "error", message: result.error });
      } catch {
        setStatus({ kind: "error", message: "Something went wrong. Please try again." });
      }
    });
  }

  return (
    <section
      aria-labelledby="community-heading"
      className="rounded-[22px] border border-olive-line bg-card-cream p-5 text-center sm:p-7 md:text-left lg:p-6"
    >
      <h2 id="community-heading" className="font-display text-[clamp(1.5rem,5vw,1.75rem)] leading-[1.1] text-crimson-deep">
        Join the community
      </h2>
      <p className="mx-auto mt-2 max-w-[42ch] text-[0.9375rem] leading-relaxed text-olive-ink md:mx-0">
        {COMMUNITY_CONSENT_TEXT}
      </p>

      {status.kind === "ok" ? (
        <p role="status" className="mt-5 flex items-center justify-center gap-2 font-bold text-olive-ink md:justify-start">
          <CircleCheck className="size-5 shrink-0 text-holly" aria-hidden="true" />
          Thanks for joining the community.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="community-email" className="sr-only">
            Email address
          </label>
          <input
            id="community-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="you@example.com"
            aria-invalid={status.kind === "error" ? true : undefined}
            aria-describedby={status.kind === "error" ? "community-error" : undefined}
            className="h-13 w-full min-w-0 rounded-[10px] sm:flex-1 border border-olive bg-cream px-4 text-base font-medium text-olive-ink placeholder:text-olive focus-visible:border-crimson-deep focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-holly/60 aria-invalid:border-crimson"
          />
          <button
            type="submit"
            disabled={pending}
            className={`h-13 shrink-0 rounded-[16px] bg-crimson px-7 text-[0.9375rem] font-bold text-cream transition-[background-color,transform] duration-150 hover:bg-crimson-deep active:scale-[0.98] disabled:opacity-45 ${FOCUS}`}
          >
            {pending ? "Joining…" : "Join"}
          </button>
        </form>
      )}

      {status.kind === "error" ? (
        <p id="community-error" role="alert" className="mt-2 text-sm font-bold text-crimson-deep">
          {status.message}
        </p>
      ) : null}
    </section>
  );
}
