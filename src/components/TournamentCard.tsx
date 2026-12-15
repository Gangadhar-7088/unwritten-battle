"use client";

import Link from "next/link";
import type { Tournament } from "../types/esports";
import { StatusBadge } from "./StatusBadge";
import { CrosshairIcon, FlameIcon } from "./Icons";

export function formatIstDate(date: string | null) {
  if (!date) return "Schedule TBA";
  return new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function TournamentCard({
  tournament,
  actionHref,
  actionLabel = "View Tournament Details",
}: {
  tournament: Tournament;
  actionHref?: string;
  actionLabel?: string;
}) {
  const isFreeFire =
    tournament.game_slug === "free-fire" ||
    tournament.game.toLowerCase().includes("free fire");
  const isFree = Number(tournament.entry_fee) === 0;
  const href = actionHref || `/tournament/${tournament.id}`;

  const registered = tournament.registered_count ?? 0;
  const slotsLabel = tournament.max_slots
    ? `${registered} / ${tournament.max_slots}`
    : "Open";

  return (
    <div className="esports-card rounded-2xl overflow-hidden hover:border-purple-400/70 transition group flex flex-col">
      <div className="relative bg-gradient-to-r from-[#240e47] via-[#1b1035] to-[#11111e] p-5 border-b border-purple-500/20">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/40 border border-white/10 text-xs font-bold">
            {isFreeFire ? (
              <FlameIcon className="w-4 h-4 text-amber-400" />
            ) : (
              <CrosshairIcon className="w-4 h-4 text-purple-400" />
            )}
            <span className="text-white">{tournament.game}</span>
            <span className="text-gray-400">•</span>
            <span className="text-purple-300">{tournament.category}</span>
          </div>

          <StatusBadge status={tournament.status} />
        </div>

        <h3 className="text-xl font-black text-white mt-4 group-hover:text-amber-300 transition">
          {tournament.title}
        </h3>

        <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
          <span className="px-2.5 py-0.5 rounded-md bg-purple-600/25 text-purple-200 border border-purple-500/30 uppercase font-semibold">
            {tournament.format}
            {tournament.format === "custom" && tournament.custom_team_size
              ? ` (${tournament.custom_team_size}P)`
              : ""}
          </span>
          {isFree && (
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
              FREE GIVEAWAY
            </span>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-black/35 border border-white/5 rounded-xl p-3">
            <p className="text-[11px] uppercase tracking-wider text-gray-400">
              Entry Fee
            </p>
            <p className="text-lg font-black text-white mt-0.5">
              {isFree ? (
                <span className="text-emerald-400">FREE</span>
              ) : (
                `₹${tournament.entry_fee}`
              )}
            </p>
          </div>

          <div className="bg-black/35 border border-amber-500/20 rounded-xl p-3">
            <p className="text-[11px] uppercase tracking-wider text-gray-400">
              Prize Pool
            </p>
            <p className="text-lg font-black text-amber-400 mt-0.5">
              ₹{tournament.prize_pool}
            </p>
          </div>

          <div className="bg-black/35 border border-white/5 rounded-xl p-3">
            <p className="text-[11px] uppercase tracking-wider text-gray-400">
              Slots
            </p>
            <p className="text-sm font-bold text-gray-100 mt-0.5">
              {slotsLabel}
            </p>
          </div>

          <div className="bg-black/35 border border-white/5 rounded-xl p-3">
            <p className="text-[11px] uppercase tracking-wider text-gray-400">
              Match Start
            </p>
            <p className="text-xs font-semibold text-gray-200 mt-1">
              {formatIstDate(tournament.starts_at)}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
          <span>Reg. Closes:</span>
          <span className="text-gray-200 font-medium">
            {formatIstDate(tournament.registration_closes_at)}
          </span>
        </div>

        <Link
          href={href}
          className="mt-4 w-full inline-flex items-center justify-center bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-amber-500 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg shadow-purple-900/30"
        >
          {actionLabel}
        </Link>
      </div>
    </div>
  );
}
