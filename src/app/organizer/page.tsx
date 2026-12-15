"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusBadge } from "@/components/StatusBadge";
import { formatIstDate } from "@/components/TournamentCard";
import {
  BellIcon,
  CheckCircleIcon,
  LogOutIcon,
  ShieldIcon,
  TrophyIcon,
  UsersIcon,
} from "@/components/Icons";
import {
  clearSandboxSession,
  createUniqueId,
  fetchAllTournaments,
  getAuthContext,
  getSandboxState,
  saveSandboxState,
  type AuthContext,
} from "@/lib/esports-store";
import type {
  CancellationRequest,
  MatchResult,
  NotificationItem,
  RegistrationRecord,
  Tournament,
  TournamentStatus,
} from "@/types/esports";

type OrgTab = "overview" | "tournaments" | "registrations" | "results" | "notifications";

export default function OrganizerPanelPage() {
  const router = useRouter();
  const [ctx, setCtx] = useState<AuthContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<OrgTab>("overview");

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [cancellations, setCancellations] = useState<CancellationRequest[]>([]);
  const [feedback, setFeedback] = useState("");

  // Room modal/form state
  const [roomTournamentId, setRoomTournamentId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [roomPassword, setRoomPassword] = useState("");
  const [roomInstructions, setRoomInstructions] = useState("");

  // Cancellation request form
  const [cancelTournamentId, setCancelTournamentId] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  // Result form
  const [resTournamentId, setResTournamentId] = useState("");
  const [resTeamName, setResTeamName] = useState("");
  const [resPlacement, setResPlacement] = useState("1");
  const [resKills, setResKills] = useState("0");
  const [resPoints, setResPoints] = useState("100");
  const [resPrize, setResPrize] = useState("0");
  const [resScreenshot, setResScreenshot] = useState("");

  async function loadData(authCtx: AuthContext) {
    if (authCtx.mode === "sandbox") {
      const sb = getSandboxState();
      const assigned = sb.tournaments.filter(
        (t) => t.assigned_organizer_id === authCtx.userId
      );
      setTournaments(assigned);
      const assignedIds = new Set(assigned.map((t) => t.id));
      setRegistrations(
        sb.registrations.filter((r) => assignedIds.has(r.tournament_id))
      );
      setResults(sb.results.filter((r) => assignedIds.has(r.tournament_id)));
      setNotifications(
        sb.notifications.filter(
          (n) => n.target_role === "organizer" || n.target_role === "all"
        )
      );
      setCancellations(
        sb.cancellations.filter((c) => c.organizer_id === authCtx.userId)
      );
      if (assigned[0]) {
        setRoomTournamentId((prev) => prev || assigned[0].id);
        setResTournamentId((prev) => prev || assigned[0].id);
        setCancelTournamentId((prev) => prev || assigned[0].id);
      }
      return;
    }

    const { tournaments: allT } = await fetchAllTournaments("supabase");
    const { data: assignRows } = await supabase
      .from("organizer_assignments")
      .select("tournament_id")
      .eq("organizer_id", authCtx.userId);

    const assignedSet = new Set(
      (assignRows || []).map((a: { tournament_id: string }) => a.tournament_id)
    );
    // Strict Organizer isolation: Organizers only access tournaments assigned to them
    const assigned =
      authCtx.role === "owner" && assignedSet.size === 0
        ? allT
        : allT.filter((t) => assignedSet.has(t.id));

    setTournaments(assigned);
    if (assigned.length > 0) {
      const ids = assigned.map((t) => t.id);
      const tMap = new Map(assigned.map((t) => [t.id, t]));
      const [{ data: regRows }, { data: resRows }, { data: notifRows }, { data: cancelRows }] =
        await Promise.all([
          supabase
            .from("registrations")
            .select("*")
            .in("tournament_id", ids)
            .order("created_at", { ascending: false }),
          supabase
            .from("match_results")
            .select("*")
            .in("tournament_id", ids)
            .order("submitted_at", { ascending: false }),
          supabase
            .from("notifications")
            .select("*")
            .in("target_role", ["organizer", "all"])
            .order("created_at", { ascending: false })
            .limit(30),
          supabase
            .from("cancellation_requests")
            .select("*")
            .eq("organizer_id", authCtx.userId)
            .order("created_at", { ascending: false }),
        ]);

      setRegistrations(
        (regRows || []).map((r: Record<string, unknown>) => {
          const t = tMap.get(String(r.tournament_id));
          return {
            id: String(r.id),
            tournament_id: String(r.tournament_id),
            tournament_title: t?.title,
            game: t?.game,
            player_id: String(r.player_id || ""),
            team_name: String(r.team_name || "Team"),
            format: (r.format as RegistrationRecord["format"]) || "squad",
            members: [],
            status: (r.status as RegistrationRecord["status"]) || "pending",
            payment_status:
              (r.payment_status as RegistrationRecord["payment_status"]) ||
              "free",
            payment_reference: (r.payment_reference as string) || undefined,
            entry_fee: Number(r.entry_fee ?? 0),
            created_at: String(r.created_at || new Date().toISOString()),
          };
        })
      );

      setResults(
        (resRows || []).map((res: Record<string, unknown>) => {
          const t = tMap.get(String(res.tournament_id));
          return {
            id: String(res.id),
            tournament_id: String(res.tournament_id),
            tournament_title: t?.title || "Tournament",
            game: t?.game || "Esports",
            category: t?.category || "General",
            team_name: String(res.team_name || ""),
            player_id: (res.player_id as string | undefined) || undefined,
            placement: Number(res.placement ?? 1),
            kills: Number(res.kills ?? 0),
            points: Number(res.points ?? 0),
            prize_won: Number(res.prize_won ?? 0),
            payout_status: (res.payout_status as MatchResult["payout_status"]) || "pending",
            screenshot_url: (res.screenshot_url as string | null) ?? null,
            verified_by_owner: Boolean(res.verified_by_owner),
            submitted_at: String(res.submitted_at || new Date().toISOString()),
          };
        })
      );

      setNotifications(
        (notifRows || []).map((n: Record<string, unknown>) => ({
          id: String(n.id),
          target_role: (n.target_role as NotificationItem["target_role"]) || "organizer",
          target_user_id: (n.target_user_id as string | null) ?? null,
          title: String(n.title || ""),
          message: String(n.message || ""),
          category: (n.category as NotificationItem["category"]) || "system",
          read: Boolean(n.read),
          created_at: String(n.created_at || new Date().toISOString()),
        }))
      );

      setCancellations(
        (cancelRows || []).map((c: Record<string, unknown>) => {
          const t = tMap.get(String(c.tournament_id));
          return {
            id: String(c.id),
            tournament_id: String(c.tournament_id),
            tournament_title: t?.title || "Tournament",
            organizer_id: String(c.organizer_id),
            organizer_name: authCtx.username,
            reason: String(c.reason || ""),
            status: (c.status as CancellationRequest["status"]) || "pending",
            created_at: String(c.created_at || new Date().toISOString()),
          };
        })
      );

      setRoomTournamentId((prev) => prev || assigned[0].id);
      setResTournamentId((prev) => prev || assigned[0].id);
      setCancelTournamentId((prev) => prev || assigned[0].id);
    }
  }

  useEffect(() => {
    async function init() {
      const authCtx = await getAuthContext();
      if (!authCtx) {
        router.replace("/organizer/login");
        return;
      }
      setCtx(authCtx);
      if (authCtx.role === "organizer" || authCtx.role === "owner") {
        await loadData(authCtx);
      }
      setLoading(false);
    }
    init();
  }, [router]);

  async function handleLogout() {
    clearSandboxSession();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function handleStatusChange(
    tournamentId: string,
    status: TournamentStatus
  ) {
    if (!ctx) return;
    setFeedback("");

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.tournaments = sb.tournaments.map((t) =>
        t.id === tournamentId ? { ...t, status } : t
      );
      saveSandboxState(sb);
      await loadData(ctx);
      setFeedback(`Match status updated to ${status.toUpperCase()}.`);
      return;
    }

    const { error } = await supabase
      .from("tournaments")
      .update({ status })
      .eq("id", tournamentId);

    if (error) setFeedback(error.message);
    else {
      await loadData(ctx);
      setFeedback(`Updated tournament status to ${status}.`);
    }
  }

  async function handleReleaseRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx || !roomTournamentId || !roomId.trim() || !roomPassword.trim()) {
      setFeedback("Please select a tournament and enter both Room ID and Password.");
      return;
    }

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      const target = sb.tournaments.find((t) => t.id === roomTournamentId);
      sb.tournaments = sb.tournaments.map((t) =>
        t.id === roomTournamentId
          ? {
              ...t,
              room_id: roomId.trim(),
              room_password: roomPassword.trim(),
              room_instructions: roomInstructions.trim() || null,
              room_released_at: new Date().toISOString(),
              status: t.status === "registration_open" ? "ready" : t.status,
            }
          : t
      );
      sb.notifications = [
        {
          id: `notif-${Date.now()}`,
          target_role: "player",
          title: "Room Information Released",
          message: `Room details for ${target?.title || "Tournament"} are now available to approved participants.`,
          category: "room",
          read: false,
          created_at: new Date().toISOString(),
        },
        ...sb.notifications,
      ];
      saveSandboxState(sb);
      await loadData(ctx);
      setFeedback("Room credentials published to eligible approved players!");
      return;
    }

    const { error } = await supabase
      .from("tournaments")
      .update({
        room_id: roomId.trim(),
        room_password: roomPassword.trim(),
        room_instructions: roomInstructions.trim() || null,
        room_released_at: new Date().toISOString(),
      })
      .eq("id", roomTournamentId);

    if (error) setFeedback(error.message);
    else {
      await loadData(ctx);
      setFeedback("Room credentials saved to Supabase!");
    }
  }

  async function handleRegistrationDecision(
    regId: string,
    status: "approved" | "rejected" | "waitlisted",
    verifyPayment: boolean
  ) {
    if (!ctx) return;

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      const reg = sb.registrations.find((r) => r.id === regId);
      sb.registrations = sb.registrations.map((r) =>
        r.id === regId
          ? {
              ...r,
              status,
              payment_status:
                r.entry_fee === 0
                  ? "free"
                  : verifyPayment
                    ? "verified"
                    : status === "rejected"
                      ? "rejected"
                      : r.payment_status,
              reviewed_by: ctx.username,
            }
          : r
      );
      if (reg) {
        sb.notifications = [
          {
            id: createUniqueId("notif"),
            target_role: "player",
            target_user_id: reg.player_id,
            title: `Registration ${status.toUpperCase()}`,
            message: `Your entry (${reg.team_name}) for ${reg.tournament_title || "Tournament"} was ${status}.`,
            category: "registration",
            read: false,
            created_at: new Date().toISOString(),
          },
          ...sb.notifications,
        ];
      }
      saveSandboxState(sb);
      await loadData(ctx);
      setFeedback(`Registration updated to ${status.toUpperCase()}.`);
      return;
    }

    const { error } = await supabase
      .from("registrations")
      .update({
        status,
        payment_status: verifyPayment ? "verified" : undefined,
      })
      .eq("id", regId);

    if (error) setFeedback(error.message);
    else {
      await loadData(ctx);
      setFeedback(`Registration updated to ${status}.`);
    }
  }

  async function handleSubmitResult(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx || !resTournamentId || !resTeamName.trim()) {
      setFeedback("Enter tournament and winning team name.");
      return;
    }

    const targetT = tournaments.find((t) => t.id === resTournamentId);

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      const matchedReg = sb.registrations.find(
        (r) =>
          r.tournament_id === resTournamentId &&
          r.team_name.toLowerCase() === resTeamName.trim().toLowerCase()
      );
      const newResult: MatchResult = {
        id: `res-${Date.now()}`,
        tournament_id: resTournamentId,
        tournament_title: targetT?.title || "Tournament",
        game: targetT?.game || "Free Fire",
        category: targetT?.category || "Full Map",
        team_name: resTeamName.trim(),
        player_id: matchedReg?.player_id,
        placement: Number(resPlacement) || 1,
        kills: Number(resKills) || 0,
        points: Number(resPoints) || 0,
        prize_won: Number(resPrize) || 0,
        payout_status: Number(resPrize) > 0 ? "pending" : "paid",
        screenshot_url: resScreenshot.trim() || null,
        verified_by_owner: false,
        submitted_at: new Date().toISOString(),
      };
      sb.results = [newResult, ...sb.results];
      sb.notifications = [
        {
          id: `notif-${Date.now()}`,
          target_role: "owner",
          title: "Match Result Submitted",
          message: `${ctx.username} submitted result for ${targetT?.title}: ${resTeamName} (#${resPlacement}).`,
          category: "result",
          read: false,
          created_at: new Date().toISOString(),
        },
        ...sb.notifications,
      ];
      saveSandboxState(sb);
      setResTeamName("");
      setResScreenshot("");
      await loadData(ctx);
      setFeedback("Match result submitted to Owner for oversight!");
      return;
    }

    const { error } = await supabase.from("match_results").insert({
      tournament_id: resTournamentId,
      team_name: resTeamName.trim(),
      placement: Number(resPlacement) || 1,
      kills: Number(resKills) || 0,
      points: Number(resPoints) || 0,
      prize_won: Number(resPrize) || 0,
      screenshot_url: resScreenshot.trim() || null,
      submitted_by: ctx.userId,
    });

    if (error) setFeedback(error.message);
    else {
      setResTeamName("");
      setResScreenshot("");
      await loadData(ctx);
      setFeedback("Match result saved to Supabase!");
    }
  }

  async function handleCancellationRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx || !cancelTournamentId || !cancelReason.trim()) return;
    const targetT = tournaments.find((t) => t.id === cancelTournamentId);

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.cancellations = [
        {
          id: `cancel-${Date.now()}`,
          tournament_id: cancelTournamentId,
          tournament_title: targetT?.title || "Tournament",
          organizer_id: ctx.userId,
          organizer_name: ctx.username,
          reason: cancelReason.trim(),
          status: "pending",
          created_at: new Date().toISOString(),
        },
        ...sb.cancellations,
      ];
      sb.notifications = [
        {
          id: `notif-${Date.now()}`,
          target_role: "owner",
          title: "Tournament Cancellation Request",
          message: `${ctx.username} requested cancellation of ${targetT?.title}: ${cancelReason.trim()}`,
          category: "cancellation",
          read: false,
          created_at: new Date().toISOString(),
        },
        ...sb.notifications,
      ];
      saveSandboxState(sb);
      setCancelReason("");
      await loadData(ctx);
      setFeedback("Cancellation request sent to Owner for final approval.");
      return;
    }

    const { error } = await supabase.from("cancellation_requests").insert({
      tournament_id: cancelTournamentId,
      organizer_id: ctx.userId,
      reason: cancelReason.trim(),
      status: "pending",
    });

    if (error) setFeedback(error.message);
    else {
      setCancelReason("");
      await loadData(ctx);
      setFeedback("Cancellation request sent to Owner.");
    }
  }

  const stats = useMemo(() => {
    const upcoming = tournaments.filter(
      (t) => t.status === "upcoming" || t.status === "registration_open"
    ).length;
    const active = tournaments.filter(
      (t) => t.status === "live" || t.status === "ready"
    ).length;
    const completed = tournaments.filter((t) => t.status === "completed").length;
    const pendingRegs = registrations.filter((r) => r.status === "pending").length;
    return {
      assigned: tournaments.length,
      upcoming,
      active,
      completed,
      registered: registrations.length,
      pendingRegs,
    };
  }, [tournaments, registrations]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-300">
        Loading Organizer Control Panel...
      </div>
    );
  }

  if (!ctx || (ctx.role !== "organizer" && ctx.role !== "owner")) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="esports-card rounded-3xl p-8 max-w-md text-center space-y-4">
          <ShieldIcon className="w-12 h-12 text-sky-400 mx-auto" />
          <h1 className="text-2xl font-black">Organizer Access Restricted</h1>
          <p className="text-sm text-gray-400">
            Your current role is{" "}
            <strong className="text-white uppercase">{ctx?.role || "guest"}</strong>.
            Only accounts approved as an Organizer (or Owner) can access the
            Organizer Panel.
          </p>
          <div className="flex flex-col gap-2">
            <Link
              href="/dashboard"
              className="py-3 rounded-xl bg-purple-600 font-bold text-sm"
            >
              Return to Player Dashboard
            </Link>
            <Link
              href="/login"
              className="py-2.5 rounded-xl border border-white/15 text-gray-300 text-xs font-bold"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-64 bg-[#090d18] border-r border-sky-500/25 flex-col p-5 z-30">
        <BrandLogo size="sm" subtitle="Organizer Panel" href="/" />

        <nav className="mt-8 space-y-1.5 flex-1">
          {(
            [
              ["overview", "Overview", <ShieldIcon key="o" className="w-5 h-5 text-sky-400" />],
              ["tournaments", "Assigned Matches", <TrophyIcon key="t" className="w-5 h-5" />],
              ["registrations", "Registrations", <UsersIcon key="r" className="w-5 h-5" />],
              ["results", "Submit Results", <CheckCircleIcon key="s" className="w-5 h-5" />],
              ["notifications", "Notifications", <BellIcon key="n" className="w-5 h-5" />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                tab === id
                  ? "bg-sky-600 text-white shadow-lg shadow-sky-900/30"
                  : "text-gray-300 hover:bg-white/5"
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-rose-600/15 text-rose-300 hover:bg-rose-600 hover:text-white text-sm font-bold transition"
        >
          <LogOutIcon className="w-4 h-4" />
          Logout
        </button>
      </aside>

      <main className="flex-1 md:ml-64 p-4 sm:p-6 md:p-8 space-y-6">
        {ctx.mode === "sandbox" && (
          <div className="rounded-2xl bg-sky-500/10 border border-sky-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              <strong className="text-sky-300 uppercase">Organizer Sandbox</strong> —
              Viewing tournaments assigned to <strong>{ctx.username}</strong>.
            </span>
            <Link href="/login" className="px-3 py-1 rounded-lg bg-sky-500 text-black font-bold">
              Switch Role / Login
            </Link>
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-sky-400 font-bold">
              Tournament Operations
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              Organizer Control Panel
            </h1>
          </div>
          <div className="flex gap-2 md:hidden flex-wrap">
            {(["overview", "tournaments", "registrations", "results"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase ${
                  tab === t ? "bg-sky-600 text-white" : "bg-[#121222] text-gray-300"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </header>

        {feedback && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-sm text-emerald-200">
            {feedback}
          </div>
        )}

        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                ["Assigned Tournaments", stats.assigned, "text-sky-400"],
                ["Upcoming Matches", stats.upcoming, "text-purple-300"],
                ["Registered Teams", stats.registered, "text-white"],
                ["Pending Approvals", stats.pendingRegs, "text-amber-400"],
                ["Active / Live Matches", stats.active, "text-emerald-400"],
                ["Completed Matches", stats.completed, "text-gray-300"],
              ].map(([label, val, color]) => (
                <div key={String(label)} className="esports-card rounded-2xl p-5">
                  <p className="text-xs uppercase text-gray-400">{label}</p>
                  <p className={`text-3xl font-black mt-2 ${color}`}>{val}</p>
                </div>
              ))}
            </div>

            <div className="esports-card rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-black">Assigned Tournaments Quick View</h2>
              {tournaments.length === 0 ? (
                <p className="text-sm text-gray-400">
                  No tournaments assigned to your Organizer account yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {tournaments.map((t) => (
                    <div
                      key={t.id}
                      className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs text-sky-300 font-bold">
                          {t.game} • {t.category}
                        </p>
                        <p className="font-bold text-white">{t.title}</p>
                        <p className="text-xs text-gray-400">
                          Start: {formatIstDate(t.starts_at)}
                        </p>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "tournaments" && (
          <div className="space-y-6">
            <div className="esports-card rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-black">Manage Assigned Match Status</h2>
              <div className="space-y-3">
                {tournaments.map((t) => (
                  <div
                    key={t.id}
                    className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-bold text-white">{t.title}</p>
                      <p className="text-xs text-gray-400">
                        {t.game} • {t.category} • Room:{" "}
                        {t.room_id ? `${t.room_id} / ${t.room_password}` : "Not released"}
                      </p>
                    </div>
                    <select
                      value={t.status}
                      onChange={(e) =>
                        handleStatusChange(t.id, e.target.value as TournamentStatus)
                      }
                      className="px-3 py-2 rounded-xl bg-[#0d111e] border border-sky-500/40 text-xs font-bold text-white"
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="registration_open">Registration Open</option>
                      <option value="registration_closed">Registration Closed</option>
                      <option value="ready">Ready</option>
                      <option value="live">Live</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <form onSubmit={handleReleaseRoom} className="esports-card rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-black text-emerald-300">
                  Publish Private Room Details
                </h2>
                <p className="text-xs text-gray-400">
                  Only approved registered participants can view Room ID and Password.
                </p>
                <select
                  value={roomTournamentId}
                  onChange={(e) => setRoomTournamentId(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    placeholder="Room ID (e.g. FF-908812)"
                    className="p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                  />
                  <input
                    value={roomPassword}
                    onChange={(e) => setRoomPassword(e.target.value)}
                    placeholder="Room Password"
                    className="p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                  />
                </div>
                <textarea
                  value={roomInstructions}
                  onChange={(e) => setRoomInstructions(e.target.value)}
                  placeholder="Lobby instructions (server, slot rules, start time)"
                  rows={2}
                  className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm"
                >
                  Release Room Credentials
                </button>
              </form>

              <form onSubmit={handleCancellationRequest} className="esports-card rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-black text-rose-300">
                  Request Tournament Cancellation
                </h2>
                <p className="text-xs text-gray-400">
                  Cancellation requires final administrative approval from the Owner.
                </p>
                <select
                  value={cancelTournamentId}
                  onChange={(e) => setCancelTournamentId(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason for requesting cancellation..."
                  rows={3}
                  required
                  className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm"
                >
                  Submit Request to Owner
                </button>
                {cancellations.length > 0 && (
                  <div className="pt-2 space-y-1 text-xs text-gray-300">
                    {cancellations.map((c) => (
                      <div key={c.id} className="flex justify-between">
                        <span>{c.tournament_title}</span>
                        <StatusBadge status={c.status} />
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </div>
          </div>
        )}

        {tab === "registrations" && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black">Registration & Payment Verification</h2>
            {registrations.length === 0 ? (
              <div className="esports-card rounded-2xl p-8 text-center text-gray-400">
                No registrations found for your assigned tournaments.
              </div>
            ) : (
              registrations.map((r) => (
                <div key={r.id} className="esports-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-sky-300 font-bold">
                        {r.tournament_title || r.tournament_id}
                      </p>
                      <h3 className="text-lg font-black text-white">
                        {r.team_name} ({r.format.toUpperCase()})
                      </h3>
                      <p className="text-xs text-gray-400">
                        Player: {r.player_username || r.player_id} • Entry Fee: ₹{r.entry_fee}
                        {r.payment_reference ? ` • Ref: ${r.payment_reference}` : ""}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <StatusBadge status={r.status} />
                      <StatusBadge status={r.payment_status} />
                    </div>
                  </div>

                  {r.members.length > 0 && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {r.members.map((m, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-gray-200"
                        >
                          {m.in_game_name} ({m.game_uid})
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => handleRegistrationDecision(r.id, "approved", true)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold"
                    >
                      Approve & Verify Payment
                    </button>
                    <button
                      onClick={() => handleRegistrationDecision(r.id, "waitlisted", false)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
                    >
                      Waitlist
                    </button>
                    <button
                      onClick={() => handleRegistrationDecision(r.id, "rejected", false)}
                      className="px-4 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-xs font-bold"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "results" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={handleSubmitResult} className="esports-card rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-black">Submit Match Result</h2>
              <select
                value={resTournamentId}
                onChange={(e) => setResTournamentId(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <input
                value={resTeamName}
                onChange={(e) => setResTeamName(e.target.value)}
                placeholder="Team / Player Name"
                required
                className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] text-gray-400">Placement #</label>
                  <input
                    type="number"
                    min={1}
                    value={resPlacement}
                    onChange={(e) => setResPlacement(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400">Kills</label>
                  <input
                    type="number"
                    min={0}
                    value={resKills}
                    onChange={(e) => setResKills(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400">Points</label>
                  <input
                    type="number"
                    min={0}
                    value={resPoints}
                    onChange={(e) => setResPoints(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400">Prize (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={resPrize}
                    onChange={(e) => setResPrize(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-sm"
                  />
                </div>
              </div>
              <input
                value={resScreenshot}
                onChange={(e) => setResScreenshot(e.target.value)}
                placeholder="Result Screenshot URL (optional)"
                className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold text-sm"
              >
                Submit Result to Owner
              </button>
            </form>

            <div className="esports-card rounded-2xl p-6 space-y-3">
              <h2 className="text-xl font-black">Submitted Results</h2>
              {results.length === 0 ? (
                <p className="text-sm text-gray-400">No results submitted yet.</p>
              ) : (
                results.map((r) => (
                  <div
                    key={r.id}
                    className="bg-black/40 border border-white/10 rounded-xl p-4 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-white">
                        #{r.placement} {r.team_name}
                      </p>
                      <p className="text-xs text-gray-400">
                        {r.tournament_title} • {r.kills} kills • {r.points} pts
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-amber-400">₹{r.prize_won}</p>
                      <span className="text-[11px] text-gray-400">
                        {r.verified_by_owner ? "Owner Verified" : "Pending Owner"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "notifications" && (
          <div className="space-y-3">
            <h2 className="text-2xl font-black">Organizer Notifications</h2>
            {notifications.map((n) => (
              <div key={n.id} className="esports-card rounded-2xl p-5">
                <p className="font-bold text-white">{n.title}</p>
                <p className="text-sm text-gray-300 mt-1">{n.message}</p>
                <p className="text-[11px] text-gray-500 mt-2">
                  {formatIstDate(n.created_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
