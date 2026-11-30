/** Marks orders the owner created by hand (custom and catering jobs). */
export function ManualPill() {
  return (
    <span className="rounded-full bg-status-progress-bg px-2 py-0.5 text-xs font-semibold text-status-progress">
      Manual
    </span>
  );
}
