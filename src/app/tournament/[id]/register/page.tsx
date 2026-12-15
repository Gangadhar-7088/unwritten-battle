"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { UpiQrCard, buildUpiUri } from "@/components/UpiQrCard";
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchPaymentSettings,
  fetchTournamentById,
  getAuthContext,
  submitTournamentRegistration,
  type AuthContext,
} from "@/lib/esports-store";
import type {
  PaymentMethod,
  PaymentSettings,
  RegistrationMember,
  Tournament,
} from "@/types/esports";

function getRequiredTeamSize(tournament: Tournament): number {
  if (tournament.format === "solo") return 1;
  if (tournament.format === "duo") return 2;
  if (tournament.format === "custom") {
    return Math.max(1, tournament.custom_team_size || 5);
  }
  return 4;
}

function TournamentRegistrationInner() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [ctx, setCtx] = useState<AuthContext | null>(null);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [teamName, setTeamName] = useState("");
  const [members, setMembers] = useState<RegistrationMember[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [payerUpi, setPayerUpi] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentProofUrl, setPaymentProofUrl] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [agreedRules, setAgreedRules] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function load() {
      const authCtx = await getAuthContext();
      if (!authCtx) {
        router.push("/login");
        return;
      }
      setCtx(authCtx);

      const [{ tournament: t, error: tErr }, pSettings] = await Promise.all([
        fetchTournamentById(id, authCtx.mode),
        fetchPaymentSettings(authCtx.mode),
      ]);
      setPaymentSettings(pSettings);
      if (authCtx.profile.payout_upi) {
        setPayerUpi(authCtx.profile.payout_upi);
      }

      if (tErr || !t) {
        setError(tErr || "Tournament not found.");
        setLoading(false);
        return;
      }

      setTournament(t);
      const count = getRequiredTeamSize(t);
      const initialMembers: RegistrationMember[] = Array.from(
        { length: count },
        (_, idx) => ({
          in_game_name:
            idx === 0
              ? authCtx.profile.in_game_name || authCtx.username
              : "",
          game_uid:
            idx === 0
              ? t.game_slug === "bgmi"
                ? authCtx.profile.bgmi_uid || ""
                : authCtx.profile.free_fire_uid || ""
              : "",
          is_leader: idx === 0,
        })
      );
      setMembers(initialMembers);
      if (t.format === "solo") {
        setTeamName(authCtx.profile.in_game_name || authCtx.username);
      }

      setLoading(false);
    }

    if (id) load();
  }, [id, router]);

  function updateMember(
    index: number,
    field: "in_game_name" | "game_uid",
    value: string
  ) {
    setMembers((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx || !tournament) return;

    setError("");
    setSuccess("");

    if (!teamName.trim()) {
      setError("Please enter a team or player name.");
      return;
    }

    if (members.some((m) => !m.in_game_name.trim() || !m.game_uid.trim())) {
      setError("Please complete all required player IGNs and Game UIDs.");
      return;
    }

    if (Number(tournament.entry_fee) > 0 && !paymentReference.trim()) {
      setError("Please enter your manual UPI / payment transaction reference ID.");
      return;
    }

    if (!agreedRules) {
      setError("Please confirm that you have read the tournament rules.");
      return;
    }

    setSubmitting(true);
    const result = await submitTournamentRegistration(ctx, {
      tournament,
      teamName: teamName.trim(),
      members: members.map((m) => ({
        ...m,
        in_game_name: m.in_game_name.trim(),
        game_uid: m.game_uid.trim(),
      })),
      paymentMethod,
      payerUpi: payerUpi.trim() || undefined,
      paymentReference: paymentReference.trim() || undefined,
      paymentProofUrl: paymentProofUrl.trim() || undefined,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    setSuccess(result.message);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center text-gray-300">
        Loading registration form...
      </main>
    );
  }

  if (!tournament) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-6">
        <p className="text-xl font-bold">Tournament not found.</p>
        <Link href="/dashboard" className="mt-4 text-purple-400 underline">
          Back to Dashboard
        </Link>
      </main>
    );
  }

  const isOpen =
    tournament.status === "upcoming" ||
    tournament.status === "registration_open";

  if (!isOpen) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="esports-card p-8 rounded-2xl max-w-lg text-center space-y-4">
          <h1 className="text-2xl font-black">Registration Unavailable</h1>
          <p className="text-gray-400 text-sm">
            This tournament is currently{" "}
            <strong className="text-white">{tournament.status}</strong> and is
            not accepting new entries.
          </p>
          <Link
            href={`/tournament/${id}`}
            className="inline-block bg-purple-600 px-6 py-3 rounded-xl font-bold"
          >
            Back to Tournament
          </Link>
        </div>
      </main>
    );
  }

  const isPaid = Number(tournament.entry_fee) > 0;

  return (
    <main className="min-h-screen p-5 md:p-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo size="sm" href="/dashboard" />
          <Link
            href={`/tournament/${id}`}
            className="text-sm font-bold text-purple-300 hover:text-amber-300"
          >
            ← Back to Details
          </Link>
        </div>

        <div className="rounded-3xl bg-gradient-to-r from-[#261149] to-[#141022] border border-purple-500/35 p-7">
          <p className="text-amber-400 text-xs font-black tracking-widest uppercase">
            {tournament.game} • {tournament.category} • {tournament.format.toUpperCase()}
          </p>
          <h1 className="text-3xl font-black text-white mt-2">
            Tournament Registration
          </h1>
          <p className="text-gray-300 mt-1">{tournament.title}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="esports-card rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-black">
              {tournament.format === "solo" ? "Player Entry Name" : "Team Information"}
            </h2>
            <div>
              <label className="text-xs uppercase text-gray-400 font-semibold">
                {tournament.format === "solo" ? "Display / Alias Name" : "Team Name"}
              </label>
              <input
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder={
                  tournament.format === "solo"
                    ? "Enter your player alias"
                    : "Enter your squad / team name"
                }
                className="w-full mt-1.5 bg-[#080810] border border-white/15 rounded-xl p-3.5 text-white outline-none focus:border-purple-500"
              />
            </div>
          </div>

          {members.map((member, index) => (
            <div key={index} className="esports-card rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-black text-amber-300">
                {index === 0
                  ? tournament.format === "solo"
                    ? "Player Details"
                    : "Player 1 — Team Leader"
                  : `Player ${index + 1}`}
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    In-Game Name
                  </label>
                  <input
                    value={member.in_game_name}
                    onChange={(e) =>
                      updateMember(index, "in_game_name", e.target.value)
                    }
                    placeholder="Enter IGN"
                    className="w-full mt-1.5 bg-[#080810] border border-white/15 rounded-xl p-3.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    Game UID
                  </label>
                  <input
                    value={member.game_uid}
                    onChange={(e) =>
                      updateMember(index, "game_uid", e.target.value)
                    }
                    placeholder="Enter Game UID"
                    className="w-full mt-1.5 bg-[#080810] border border-white/15 rounded-xl p-3.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
              </div>
            </div>
          ))}

          {isPaid ? (
            <div className="esports-card rounded-2xl p-6 border-amber-500/35 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black text-amber-400">
                    Entry Fee Payment & Verification
                  </h2>
                  <p className="text-[11px] text-gray-400">
                    Manual UPI verification active (zero gateway surcharge)
                  </p>
                </div>
                <span className="text-2xl font-black text-white">
                  ₹{tournament.entry_fee}
                </span>
              </div>

              <div className="rounded-xl bg-black/45 border border-white/10 p-4 space-y-3">
                <p className="text-xs text-gray-300 leading-relaxed">
                  {paymentSettings.instructions}
                </p>

                {paymentSettings.upi_id ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#090913] border border-amber-400/30 rounded-xl p-3.5">
                    <div>
                      <p className="text-[11px] uppercase text-gray-400">
                        Pay to UPI ID ({paymentSettings.payee_name})
                      </p>
                      <p className="font-mono font-black text-amber-300 text-base">
                        {paymentSettings.upi_id}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(paymentSettings.upi_id);
                          setCopiedUpi(true);
                          setTimeout(() => setCopiedUpi(false), 1800);
                        }}
                        className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
                      >
                        {copiedUpi ? "Copied!" : "Copy UPI ID"}
                      </button>
                      <a
                        href={buildUpiUri({
                          upiId: paymentSettings.upi_id,
                          payeeName: paymentSettings.payee_name,
                          amount: tournament.entry_fee,
                          note: tournament.title,
                        })}
                        className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-black"
                      >
                        Pay ₹{tournament.entry_fee} via UPI App
                      </a>
                    </div>
                  </div>
                ) : !paymentSettings.qr_image_url ? (
                  <p className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                    Owner UPI ID / QR has not been configured yet in Owner Panel → Payments & Prizes. You can still submit your manual payment reference below.
                  </p>
                ) : null}

                {(paymentSettings.upi_id.trim() ||
                  paymentSettings.qr_image_url) && (
                  <UpiQrCard
                    upiId={paymentSettings.upi_id}
                    payeeName={paymentSettings.payee_name}
                    amount={tournament.entry_fee}
                    note={tournament.title}
                    customQrUrl={paymentSettings.qr_image_url}
                  />
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full mt-1.5 bg-[#080810] border border-white/15 rounded-xl p-3 text-sm text-white"
                  >
                    <option value="upi">UPI App (GPay / PhonePe / Paytm)</option>
                    <option value="qr">QR Code Scan</option>
                    <option value="manual">Other Manual Transfer</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    Your UPI ID (Optional)
                  </label>
                  <input
                    value={payerUpi}
                    onChange={(e) => setPayerUpi(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full mt-1.5 bg-[#080810] border border-white/15 rounded-xl p-3 text-sm text-white outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs uppercase text-gray-400 font-semibold">
                  Transaction / 12-Digit UTR Reference ID *
                </label>
                <input
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Enter UPI Ref / UTR / Transaction ID"
                  required
                  className="w-full mt-1.5 bg-[#080810] border border-amber-400/35 rounded-xl p-3.5 text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-xs uppercase text-gray-400 font-semibold">
                  Payment Screenshot URL (Optional)
                </label>
                <input
                  value={paymentProofUrl}
                  onChange={(e) => setPaymentProofUrl(e.target.value)}
                  placeholder="https://... (optional screenshot link)"
                  className="w-full mt-1.5 bg-[#080810] border border-white/15 rounded-xl p-3 text-sm text-white outline-none focus:border-purple-500"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-sm text-emerald-300 font-semibold">
              Free Giveaway Tournament — No entry fee required.
            </div>
          )}

          <label className="flex items-start gap-3 text-sm text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={agreedRules}
              onChange={(e) => setAgreedRules(e.target.checked)}
              className="mt-1 accent-purple-600"
            />
            <span>
              I confirm all player UIDs are accurate and our team agrees to follow
              UNWRITTEN BATTLE fair-play rules.
            </span>
          </label>

          {error && (
            <div className="bg-rose-500/15 border border-rose-500/30 text-rose-300 p-4 rounded-xl text-sm">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 p-4 rounded-xl text-sm space-y-3">
              <p>{success}</p>
              <Link
                href="/dashboard"
                className="inline-block px-4 py-2 rounded-lg bg-emerald-500 text-black font-bold text-xs"
              >
                Go to Player Dashboard →
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !!success}
            className="w-full bg-gradient-to-r from-purple-600 to-amber-500 hover:brightness-110 disabled:opacity-50 py-4 rounded-2xl font-black text-lg transition"
          >
            {submitting
              ? "Submitting Registration..."
              : `Submit ${tournament.format.toUpperCase()} Registration`}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function TournamentRegistrationPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center text-gray-300">
          Loading registration form...
        </main>
      }
    >
      <TournamentRegistrationInner />
    </Suspense>
  );
}
