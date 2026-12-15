import type {
  PaymentStatus,
  PayoutStatus,
  RegistrationStatus,
  TournamentStatus,
} from "../types/esports";

const STATUS_STYLES: Record<string, string> = {
  upcoming: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  registration_open: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  registration_closed: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  ready: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  live: "bg-red-500/25 text-red-300 border-red-500/50 animate-pulse",
  completed: "bg-zinc-500/20 text-zinc-300 border-zinc-500/40",
  cancelled: "bg-rose-900/40 text-rose-300 border-rose-700/50",

  pending: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  approved: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  rejected: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  waitlisted: "bg-indigo-500/20 text-indigo-300 border-indigo-500/40",

  free: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  pending_verification: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  verified: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",

  processing: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  paid: "bg-amber-400/20 text-amber-300 border-amber-400/50",
};

export function StatusBadge({
  status,
}: {
  status: TournamentStatus | RegistrationStatus | PaymentStatus | PayoutStatus | string;
}) {
  const key = status.toLowerCase();
  const classes =
    STATUS_STYLES[key] || "bg-purple-500/20 text-purple-200 border-purple-500/30";
  const label = key.replace(/_/g, " ").toUpperCase();

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider border ${classes}`}
    >
      {label}
    </span>
  );
}
