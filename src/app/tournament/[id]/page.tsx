"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusBadge } from "@/components/StatusBadge";
import { formatIstDate } from "@/components/TournamentCard";
import { LockIcon, TrophyIcon } from "@/components/Icons";
import {
  fetchPlayerRegistrations,
  fetchTournamentById,
  getAuthContext,
  getSandboxState,
  type AuthContext,
} from "@/lib/esports-store";
import type { MatchResult, RegistrationRecord, Tournament } from "@/types/esports";

function TournamentDetailsInner() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [ctx, setCtx] = useState<AuthContext | null>(null);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [myRegistration, setMyRegistration] = useState<RegistrationRecord | null>(null);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const authCtx = await getAuthContext();
      if (!authCtx) {
        router.push("/login");
        return;
      }
      setCtx(authCtx);

      const { tournament: t, error: tErr } = await fetchTournamentById(
        id,
        authCtx.mode
      );
      if (tErr || !t) {
        setError(tErr || "Tournament not found.");
        setLoading(false);
        return;
      }
      setTournament(t);

      const regs = await fetchPlayerRegistrations(authCtx);
      const foundReg = regs.find((r) => r.tournament_id === id) || null;
      setMyRegistration(foundReg);

      if (authCtx.mode === "sandbox") {
        const sb = getSandboxState();
        setResults(sb.results.filter((r) => r.tournament_id === id));
      }

      setLoading(false);
    }

    if (id) load();
  }, [id, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-300">
        Loading tournament...
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-black text-white">
          {error || "Tournament not found"}
        </h1>
        <Link
          href="/dashboard"
          className="mt-5 bg-purple-600 hover:bg-purple-500 px-6 py-3 rounded-xl font-bold"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const canRegister =
    tournament.status === "upcoming" ||
    tournament.status === "registration_open";

  const isPrivileged = ctx?.role === "owner" || ctx?.role === "organizer";
  const canSeeRoom =
    (isPrivileged || myRegistration?.status === "approved") &&
    tournament.room_id &&
    tournament.room_password;

  return (
    <main className="min-h-screen p-5 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <BrandLogo size="sm" href="/dashboard" />
          <Link
            href="/dashboard"
            className="text-sm font-bold text-purple-300 hover:text-amber-300"
          >
            ← Back to Player Panel
          </Link>
        </div>

        {/* HERO CARD */}
        <div className="rounded-3xl border border-purple-500/35 bg-gradient-to-br from-[#231043] via-[#17102a] to-[#0d0d18] p-7 md:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-black uppercase tracking-widest text-amber-400">
              {tournament.game} • {tournament.category}
            </span>
            <StatusBadge status={tournament.status} />
          </div>

          <h1 className="text-3xl md:text-5xl font-black text-white mt-3">
            {tournament.title}
          </h1>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
            <div className="bg-black/40 border border-white/10 p-4 rounded-2xl">
              <p className="text-gray-400 text-xs uppercase">Entry Fee</p>
              <p className="text-2xl font-black text-white mt-1">
                {tournament.entry_fee === 0 ? (
                  <span className="text-emerald-400">FREE</span>
                ) : (
                  `₹${tournament.entry_fee}`
                )}
              </p>
            </div>
            <div className="bg-black/40 border border-amber-500/25 p-4 rounded-2xl">
              <p className="text-gray-400 text-xs uppercase">Prize Pool</p>
              <p className="text-2xl font-black text-amber-400 mt-1">
                ₹{tournament.prize_pool}
              </p>
            </div>
            <div className="bg-black/40 border border-white/10 p-4 rounded-2xl">
              <p className="text-gray-400 text-xs uppercase">Max Slots</p>
              <p className="text-2xl font-black text-white mt-1">
                {tournament.registered_count ?? 0} / {tournament.max_slots ?? "∞"}
              </p>
            </div>
            <div className="bg-black/40 border border-white/10 p-4 rounded-2xl">
              <p className="text-gray-400 text-xs uppercase">Format</p>
              <p className="text-2xl font-black capitalize text-purple-300 mt-1">
                {tournament.format}
                {tournament.format === "custom" && tournament.custom_team_size
                  ? ` (${tournament.custom_team_size})`
                  : ""}
              </p>
            </div>
          </div>
        </div>

        {/* SCHEDULE & REGISTRATION STATUS */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="esports-card rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-black">Schedule & Deadlines</h2>
            <div>
              <p className="text-xs uppercase text-gray-400">Match Date & Time</p>
              <p className="font-semibold text-white mt-1">
                {formatIstDate(tournament.starts_at)}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase text-gray-400">Registration Closes</p>
              <p className="font-semibold text-white mt-1">
                {formatIstDate(tournament.registration_closes_at)}
              </p>
            </div>
          </div>

          <div className="esports-card rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-black">Your Entry & Room Access</h2>
            {myRegistration ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-300">Team:</span>
                  <strong className="text-white">{myRegistration.team_name}</strong>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={myRegistration.status} />
                  <StatusBadge status={myRegistration.payment_status} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-400">
                You have not registered for this match yet.
              </p>
            )}

            {canSeeRoom ? (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-4 space-y-1.5">
                <p className="text-xs font-black uppercase text-emerald-300">
                  Private Room Credentials
                </p>
                <p className="text-sm text-white">
                  Room ID: <strong className="font-mono">{tournament.room_id}</strong>
                </p>
                <p className="text-sm text-white">
                  Password:{" "}
                  <strong className="font-mono text-amber-300">
                    {tournament.room_password}
                  </strong>
                </p>
                {tournament.room_instructions && (
                  <p className="text-xs text-gray-300 pt-1">
                    {tournament.room_instructions}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 flex items-center gap-2.5 text-xs text-gray-400">
                <LockIcon className="w-4 h-4 text-purple-400 shrink-0" />
                <span>
                  Room credentials are private and only visible to approved
                  participants once released.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* RULES & DESCRIPTION */}
        <div className="esports-card rounded-2xl p-6 space-y-3">
          <h2 className="text-xl font-black">Tournament Description & Rules</h2>
          <p className="text-gray-300 text-sm leading-relaxed">
            {tournament.description ||
              "Competitive UNWRITTEN BATTLE lobby. Play fair and follow organizer instructions."}
          </p>
          {tournament.rules && (
            <pre className="whitespace-pre-wrap text-xs text-gray-300 bg-black/40 border border-white/10 rounded-xl p-4 font-sans leading-relaxed">
              {tournament.rules}
            </pre>
          )}
        </div>

        {/* RESULTS IF COMPLETED */}
        {results.length > 0 && (
          <div className="esports-card rounded-2xl p-6 space-y-4">
            <h2 className="text-xl font-black flex items-center gap-2">
              <TrophyIcon className="w-5 h-5 text-amber-400" />
              Official Match Results
            </h2>
            <div className="space-y-3">
              {results.map((r) => (
                <div
                  key={r.id}
                  className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-black text-white">
                      #{r.placement} — {r.team_name}
                    </p>
                    <p className="text-xs text-gray-400">
                      {r.kills} Kills • {r.points} Points
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-black text-amber-400">₹{r.prize_won}</span>
                    <StatusBadge status={r.payout_status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ACTION CTA */}
        <div>
          {myRegistration ? (
            <div className="w-full text-center py-4 rounded-2xl bg-purple-600/20 border border-purple-500/40 text-purple-200 font-bold">
              Entry Submitted — Current Status: {myRegistration.status.toUpperCase()}
            </div>
          ) : canRegister ? (
            <Link
              href={`/tournament/${tournament.id}/register`}
              className="w-full inline-flex items-center justify-center bg-gradient-to-r from-purple-600 to-amber-500 hover:brightness-110 text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-purple-900/30 transition"
            >
              Register {tournament.format.toUpperCase()} Entry →
            </Link>
          ) : (
            <button
              disabled
              className="w-full bg-zinc-800 text-gray-400 py-4 rounded-2xl font-bold cursor-not-allowed"
            >
              Registration Closed ({tournament.status.replace(/_/g, " ").toUpperCase()})
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export default function TournamentDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-gray-300">
          Loading tournament...
        </div>
      }
    >
      <TournamentDetailsInner />
    </Suspense>
  );
}
