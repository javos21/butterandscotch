import { CalendarDays } from "lucide-react";
import { addDays } from "@/lib/dates";
import { formatFulfilDate } from "@/lib/format-date";
import type { OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

export type DueState = { label: string | null; text: string; pill: string };

/**
 * How urgent a fulfil date is for an open order (ADMIN-DESIGN.md 2.4): overdue is red, today is
 * amber, tomorrow is blue. Finished orders are muted. The word is always shown with the colour.
 */
export function dueState(date: string, status: OrderStatus, today: string): DueState {
  if (status === "completed" || status === "cancelled") {
    return { label: null, text: "text-muted-foreground", pill: "" };
  }
  if (date < today) return { label: "Overdue", text: "text-status-danger", pill: "bg-status-danger-bg" };
  if (date === today) return { label: "Today", text: "text-status-warning", pill: "bg-status-warning-bg" };
  if (date === addDays(today, 1)) return { label: "Tomorrow", text: "text-status-info", pill: "bg-status-info-bg" };
  return { label: null, text: "text-foreground", pill: "" };
}

/** The urgency word as a small pill, or nothing when the date is not close. */
export function DuePill({ date, status, today }: { date: string; status: OrderStatus; today: string }) {
  const due = dueState(date, status, today);
  if (!due.label) return null;
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", due.pill, due.text)}>{due.label}</span>
  );
}

/** Calendar icon, the date, and the urgency pill, coloured by urgency. */
export function DueDate({ date, status, today }: { date: string; status: OrderStatus; today: string }) {
  const due = dueState(date, status, today);
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1.5 font-medium", due.text)}>
      <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
      {formatFulfilDate(date)}
      <DuePill date={date} status={status} today={today} />
    </span>
  );
}
