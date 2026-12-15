"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusBadge } from "@/components/StatusBadge";
import { TournamentCard, formatIstDate } from "@/components/TournamentCard";
import {
  BellIcon,
  ChartIcon,
  CrosshairIcon,
  FlameIcon,
  HomeIcon,
  LockIcon,
  LogOutIcon,
  MessageIcon,
  TrophyIcon,
  UsersIcon,
} from "@/components/Icons";
import {
  buildLeaderboardFromData,
  clearSandboxSession,
  fetchAllTournaments,
  fetchPlayerRegistrations,
  getAuthContext,
  getSandboxState,
  getWhatsAppSupportUrl,
  saveSandboxState,
  type AuthContext,
} from "@/lib/esports-store";
import {
  BGMI_CATEGORIES,
  FREE_FIRE_CATEGORIES,
  type MatchResult,
  type NotificationItem,
  type PlayerProfile,
  type RegistrationRecord,
  type Tournament,
} from "@/types/esports";

type PlayerTab =
  | "home"
  | "free-fire"
  | "bgmi"
  | "tournaments"
  | "leaderboard"
  | "profile"
  | "notifications";

export default function PlayerDashboardPage() {
  const router = useRouter();

  const [ctx, setCtx] = useState<AuthContext | null>(null);
  const [activeTab, setActiveTab] = useState<PlayerTab>("home");
  const [loading, setLoading] = useState(true);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [allResults, setAllResults] = useState<MatchResult[]>([]);
  const [leaderboardProfiles, setLeaderboardProfiles] = useState<PlayerProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tournamentError, setTournamentError] = useState("");

  // Filters
  const [ffCategory, setFfCategory] = useState("All");
  const [bgmiCategory, setBgmiCategory] = useState("All");
  const [lbGame, setLbGame] = useState<"All" | "Free Fire" | "BGMI">("All");
  const [lbSeason, setLbSeason] = useState("Season 1 (2026)");

  // Profile Form
  const [inGameName, setInGameName] = useState("");
  const [ffUid, setFfUid] = useState("");
  const [bgmiUid, setBgmiUid] = useState("");
  const [phone, setPhone] = useState("");
  const [payoutUpi, setPayoutUpi] = useState("");
  const [profileNotice, setProfileNotice] = useState("");

  async function refreshAll(authCtx: AuthContext) {
    const [tRes, regs] = await Promise.all([
      fetchAllTournaments(authCtx.mode),
      fetchPlayerRegistrations(authCtx),
    ]);

    if (tRes.error) setTournamentError(tRes.error);
    else setTournamentError("");

    setTournaments(tRes.tournaments);
    setRegistrations(regs);

    if (authCtx.mode === "sandbox") {
      const sb = getSandboxState();
      setResults(sb.results.filter((r) => r.player_id === authCtx.userId));
      setAllResults(sb.results);
      setLeaderboardProfiles(sb.profiles);
      setNotifications(
        sb.notifications.filter(
          (n) =>
            (n.target_role === "player" || n.target_role === "all") &&
            (!n.target_user_id || n.target_user_id === authCtx.userId)
        )
      );
    } else {
      const [{ data: resRows }, { data: notifRows }, { data: profRows }] = await Promise.all([
        supabase
          .from("match_results")
          .select("*")
          .order("submitted_at", { ascending: false }),
        supabase
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("profiles")
          .select("id, username, in_game_name, role, status, referral_code, referral_count, matches_played, total_wins, total_kills, total_earnings, created_at")
          .eq("role", "player"),
      ]);

      const tMap = new Map(tRes.tournaments.map((t) => [t.id, t]));
      const mappedResults: MatchResult[] = (resRows || []).map(
        (res: Record<string, unknown>) => {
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
        }
      );

      setAllResults(mappedResults);
      setResults(mappedResults.filter((r) => r.player_id === authCtx.userId));
      setLeaderboardProfiles(
        (profRows || []).map((p: Record<string, unknown>) => ({
          id: String(p.id),
          username: String(p.username || "Player"),
          email: "",
          role: "player",
          status: p.status === "suspended" ? "suspended" : "active",
          in_game_name: (p.in_game_name as string) || "",
          referral_code: String(p.referral_code || "UB"),
          referral_count: Number(p.referral_count ?? 0),
          matches_played: Number(p.matches_played ?? 0),
          total_wins: Number(p.total_wins ?? 0),
          total_kills: Number(p.total_kills ?? 0),
          total_earnings: Number(p.total_earnings ?? 0),
          created_at: String(p.created_at || new Date().toISOString()),
        }))
      );

      setNotifications(
        notifRows && notifRows.length > 0
          ? notifRows.map((n: Record<string, unknown>) => ({
              id: String(n.id),
              target_role: (n.target_role as NotificationItem["target_role"]) || "player",
              target_user_id: (n.target_user_id as string | null) ?? null,
              title: String(n.title || ""),
              message: String(n.message || ""),
              category: (n.category as NotificationItem["category"]) || "system",
              read: Boolean(n.read),
              created_at: String(n.created_at || new Date().toISOString()),
            }))
          : [
              {
                id: "live-welcome",
                target_role: "player",
                title: "Welcome to UNWRITTEN BATTLE",
                message:
                  "Browse Free Fire and BGMI tournaments, register your squad, and check approved room credentials here.",
                category: "system",
                read: false,
                created_at: new Date().toISOString(),
              },
            ]
      );
    }
  }

  useEffect(() => {
    async function init() {
      const authCtx = await getAuthContext();
      if (!authCtx) {
        router.replace("/login");
        return;
      }

      setCtx(authCtx);
      setInGameName(authCtx.profile.in_game_name || authCtx.username);
      setFfUid(authCtx.profile.free_fire_uid || "");
      setBgmiUid(authCtx.profile.bgmi_uid || "");
      setPhone(authCtx.profile.phone || "");
      setPayoutUpi(authCtx.profile.payout_upi || "");
      setLoading(false);

      await refreshAll(authCtx);
    }
    init();
  }, [router]);

  async function handleLogout() {
    clearSandboxSession();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx) return;
    setProfileNotice("");

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.profiles = sb.profiles.map((p) =>
        p.id === ctx.userId
          ? {
              ...p,
              in_game_name: inGameName.trim(),
              free_fire_uid: ffUid.trim(),
              bgmi_uid: bgmiUid.trim(),
              phone: phone.trim(),
              payout_upi: payoutUpi.trim(),
            }
          : p
      );
      saveSandboxState(sb);
      setProfileNotice("Player profile updated in local sandbox!");
      return;
    }

    const { error } = await supabase.from("profiles").upsert({
      id: ctx.userId,
      username: ctx.username,
      in_game_name: inGameName.trim(),
      free_fire_uid: ffUid.trim(),
      bgmi_uid: bgmiUid.trim(),
      phone: phone.trim(),
      payout_upi: payoutUpi.trim(),
    });

    if (error) {
      setProfileNotice(`Profile save note: ${error.message}`);
    } else {
      setProfileNotice("Profile saved to Supabase!");
    }
  }

  function markNotificationRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    if (ctx?.mode === "sandbox") {
      const sb = getSandboxState();
      sb.notifications = sb.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      );
      saveSandboxState(sb);
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const freeFireTournaments = useMemo(
    () =>
      tournaments.filter(
        (t) =>
          (t.game_slug === "free-fire" ||
            t.game.toLowerCase().includes("free fire")) &&
          (ffCategory === "All" || t.category === ffCategory)
      ),
    [tournaments, ffCategory]
  );

  const bgmiTournaments = useMemo(
    () =>
      tournaments.filter(
        (t) =>
          (t.game_slug === "bgmi" || t.game.toLowerCase().includes("bgmi")) &&
          (bgmiCategory === "All" || t.category === bgmiCategory)
      ),
    [tournaments, bgmiCategory]
  );

  const leaderboard = useMemo(
    () =>
      buildLeaderboardFromData(
        leaderboardProfiles,
        allResults,
        lbGame,
        lbSeason
      ),
    [leaderboardProfiles, allResults, lbGame, lbSeason]
  );

  if (loading || !ctx) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-300">
        Loading UNWRITTEN BATTLE Player Arena...
      </div>
    );
  }

  const navItems: { id: PlayerTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "home", label: "Home", icon: <HomeIcon className="w-5 h-5" /> },
    { id: "free-fire", label: "Free Fire", icon: <FlameIcon className="w-5 h-5 text-amber-400" /> },
    { id: "bgmi", label: "BGMI", icon: <CrosshairIcon className="w-5 h-5 text-purple-400" /> },
    { id: "tournaments", label: "Tournaments", icon: <TrophyIcon className="w-5 h-5" /> },
    { id: "leaderboard", label: "Leaderboard", icon: <ChartIcon className="w-5 h-5" /> },
    { id: "profile", label: "My Profile", icon: <UsersIcon className="w-5 h-5" /> },
    {
      id: "notifications",
      label: "Notifications",
      icon: <BellIcon className="w-5 h-5" />,
      badge: unreadCount,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-64 bg-[#0b0b15] border-r border-purple-500/20 flex-col p-5 z-30">
        <BrandLogo size="sm" subtitle="Player Panel" href="/" />

        <nav className="mt-8 space-y-1.5 flex-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-purple-600/90 to-violet-600/80 text-white shadow-lg shadow-purple-900/30"
                    : "text-gray-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="px-2 py-0.5 text-[11px] font-black rounded-full bg-amber-400 text-black">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 pt-4 border-t border-white/10">
          <a
            href={getWhatsAppSupportUrl("Player Support")}
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-emerald-600/15 text-emerald-300 hover:bg-emerald-600/25 text-xs font-bold transition"
          >
            <MessageIcon className="w-4 h-4" />
            WhatsApp Support
          </a>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-rose-600/15 text-rose-300 hover:bg-rose-600 hover:text-white text-sm font-bold transition"
          >
            <LogOutIcon className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 md:ml-64 p-4 sm:p-6 md:p-8 pb-24 md:pb-10">
        {ctx.mode === "sandbox" && (
          <div className="mb-6 rounded-2xl bg-amber-500/10 border border-amber-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-black text-amber-300 uppercase tracking-wider">
                Sandbox Preview Mode
              </span>{" "}
              <span className="text-gray-300">
                — Testing locally as <strong className="text-white">{ctx.username}</strong>.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-bold"
              >
                Switch / Real Login
              </Link>
            </div>
          </div>
        )}

        {/* HEADER */}
        <header className="flex items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="md:hidden">
              <BrandLogo size="sm" href="/" />
            </div>
            <div className="hidden md:block">
              <p className="text-xs uppercase tracking-widest text-purple-300 font-semibold">
                Player Command Center
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-white mt-0.5">
                Welcome back, {ctx.username}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setActiveTab("notifications")}
              className="relative p-2.5 rounded-xl bg-[#131324] border border-purple-500/30 hover:border-amber-400/50 transition"
              aria-label="Notifications"
            >
              <BellIcon className="w-5 h-5 text-gray-200" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-black text-[10px] font-black flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={() => refreshAll(ctx)}
              className="px-3.5 py-2.5 rounded-xl bg-[#131324] border border-white/10 hover:border-purple-400 text-xs font-bold text-gray-200 transition"
            >
              Refresh
            </button>
          </div>
        </header>

        {/* HOME TAB */}
        {activeTab === "home" && (
          <div className="space-y-8">
            <section className="rounded-3xl p-7 md:p-9 bg-gradient-to-r from-[#240d46] via-[#1a1033] to-[#10101d] border border-purple-500/35 relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <p className="text-amber-400 text-xs font-bold uppercase tracking-widest">
                    UNWRITTEN BATTLE ARENA
                  </p>
                  <h2 className="text-3xl md:text-4xl font-black mt-2 leading-tight">
                    YOUR GAME. <span className="text-amber-400">YOUR GLORY.</span>
                  </h2>
                  <p className="text-gray-300 text-sm mt-3">
                    Pick Free Fire or BGMI, join Solo, Duo, Squad, or Custom rooms,
                    and track every match result and prize payout.
                  </p>
                  <div className="flex flex-wrap gap-3 mt-5">
                    <button
                      onClick={() => setActiveTab("free-fire")}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-sm transition"
                    >
                      🔥 Free Fire Lobbies
                    </button>
                    <button
                      onClick={() => setActiveTab("bgmi")}
                      className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm transition"
                    >
                      🎯 BGMI Lobbies
                    </button>
                  </div>
                </div>
                <Image
                  src="/logo.webp"
                  alt="UNWRITTEN BATTLE"
                  width={160}
                  height={160}
                  className="w-32 h-32 md:w-40 md:h-40 object-contain self-center drop-shadow-[0_0_24px_rgba(245,158,11,0.35)]"
                />
              </div>
            </section>

            {/* STATS */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Registered Entries", value: String(registrations.length), color: "text-white" },
                { label: "Matches Played", value: String(ctx.profile.matches_played), color: "text-purple-300" },
                { label: "Total Wins", value: String(ctx.profile.total_wins), color: "text-emerald-400" },
                { label: "Total Earnings", value: `₹${ctx.profile.total_earnings}`, color: "text-amber-400" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="esports-card rounded-2xl p-5"
                >
                  <p className="text-xs uppercase tracking-wider text-gray-400">
                    {stat.label}
                  </p>
                  <p className={`text-2xl sm:text-3xl font-black mt-2 ${stat.color}`}>
                    {stat.value}
                  </p>
                </div>
              ))}
            </section>

            {/* REGISTERED MATCHES & ROOM INFO */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-black">
                  My Registered Matches & Private Room Info
                </h2>
                <button
                  onClick={() => setActiveTab("tournaments")}
                  className="text-xs font-bold text-purple-300 hover:text-amber-300"
                >
                  Browse All Tournaments →
                </button>
              </div>

              {registrations.length === 0 ? (
                <div className="esports-card rounded-2xl p-8 text-center">
                  <p className="text-gray-300 font-semibold">
                    You have not registered for any tournaments yet.
                  </p>
                  <button
                    onClick={() => setActiveTab("tournaments")}
                    className="mt-4 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-sm font-bold"
                  >
                    Explore Open Tournaments
                  </button>
                </div>
              ) : (
                <div className="grid lg:grid-cols-2 gap-4">
                  {registrations.map((reg) => {
                    const t = tournaments.find((item) => item.id === reg.tournament_id);
                    const canSeeRoom =
                      reg.status === "approved" &&
                      t?.room_id &&
                      t?.room_password;

                    return (
                      <div
                        key={reg.id}
                        className="esports-card rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-purple-300 font-bold">
                              {t?.game || reg.game || "Esports"} • {t?.category || reg.format.toUpperCase()}
                            </p>
                            <h3 className="text-lg font-black text-white mt-0.5">
                              {t?.title || reg.tournament_title || "Tournament"}
                            </h3>
                            <p className="text-xs text-gray-400 mt-1">
                              Team: <span className="text-white font-semibold">{reg.team_name}</span>
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1.5">
                            <StatusBadge status={reg.status} />
                            <StatusBadge status={reg.payment_status} />
                          </div>
                        </div>

                        {canSeeRoom ? (
                          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-4 space-y-2">
                            <p className="text-xs font-black uppercase tracking-wider text-emerald-300">
                              Private Room Credentials Released
                            </p>
                            <div className="grid grid-cols-2 gap-3 text-sm">
                              <div>
                                <span className="text-gray-400 text-xs">Room ID</span>
                                <p className="font-mono font-bold text-white">{t.room_id}</p>
                              </div>
                              <div>
                                <span className="text-gray-400 text-xs">Password</span>
                                <p className="font-mono font-bold text-amber-300">{t.room_password}</p>
                              </div>
                            </div>
                            {t.room_instructions && (
                              <p className="text-xs text-gray-300 pt-1">
                                Note: {t.room_instructions}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 flex items-center gap-3 text-xs text-gray-400">
                            <LockIcon className="w-4 h-4 text-purple-400 shrink-0" />
                            <span>
                              {reg.status !== "approved"
                                ? "Room details unlock once your registration is approved by an Organizer."
                                : "Approved! Room ID & Password will appear here when released by the Organizer."}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-xs text-gray-400">
                          <span>Starts: {formatIstDate(t?.starts_at || null)}</span>
                          <Link
                            href={`/tournament/${reg.tournament_id}`}
                            className="text-amber-400 font-bold hover:underline"
                          >
                            Open Match Page →
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* FEATURED TOURNAMENTS PREVIEW */}
            <section>
              <h2 className="text-xl font-black mb-4">Featured Lobbies</h2>
              {tournamentError ? (
                <div className="bg-rose-900/20 border border-rose-500/40 rounded-xl p-5 text-sm text-rose-300">
                  {tournamentError}
                </div>
              ) : (
                <div className="grid lg:grid-cols-2 gap-5">
                  {tournaments.slice(0, 4).map((t) => (
                    <TournamentCard key={t.id} tournament={t} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* FREE FIRE TAB */}
        {activeTab === "free-fire" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-black flex items-center gap-2">
                <FlameIcon className="w-6 h-6 text-amber-400" />
                Free Fire Tournaments
              </h2>
              <p className="text-sm text-gray-400 mt-1">
                Filter across Full Map, Clash Squad, and Lone Wolf categories.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {["All", ...FREE_FIRE_CATEGORIES.map((c) => c.name)].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFfCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                    ffCategory === cat
                      ? "bg-amber-500 text-black border-amber-400"
                      : "bg-[#121220] text-gray-300 border-white/10 hover:border-amber-400/50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {freeFireTournaments.length > 0 ? (
              <div className="grid lg:grid-cols-2 gap-5">
                {freeFireTournaments.map((t) => (
                  <TournamentCard key={t.id} tournament={t} />
                ))}
              </div>
            ) : (
              <div className="esports-card rounded-2xl p-8 text-center text-gray-400">
                No Free Fire tournaments in this category yet.
              </div>
            )}
          </div>
        )}

        {/* BGMI TAB */}
        {activeTab === "bgmi" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-black flex items-center gap-2">
                <CrosshairIcon className="w-6 h-6 text-purple-400" />
                BGMI Tournaments
              </h2>
              <p className="text-sm text-gray-400 mt-1">
                Filter across Livik, TDM, and Gun Game competitive formats.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {["All", ...BGMI_CATEGORIES.map((c) => c.name)].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setBgmiCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                    bgmiCategory === cat
                      ? "bg-purple-600 text-white border-purple-400"
                      : "bg-[#121220] text-gray-300 border-white/10 hover:border-purple-400/50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {bgmiTournaments.length > 0 ? (
              <div className="grid lg:grid-cols-2 gap-5">
                {bgmiTournaments.map((t) => (
                  <TournamentCard key={t.id} tournament={t} />
                ))}
              </div>
            ) : (
              <div className="esports-card rounded-2xl p-8 text-center text-gray-400">
                No BGMI tournaments in this category yet.
              </div>
            )}
          </div>
        )}

        {/* ALL TOURNAMENTS TAB */}
        {activeTab === "tournaments" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-black">All Tournaments</h2>
            {tournaments.length > 0 ? (
              <div className="grid lg:grid-cols-2 gap-5">
                {tournaments.map((t) => (
                  <TournamentCard key={t.id} tournament={t} />
                ))}
              </div>
            ) : (
              <div className="esports-card rounded-2xl p-8 text-center text-gray-400">
                No tournaments published yet.
              </div>
            )}
          </div>
        )}

        {/* LEADERBOARD TAB */}
        {activeTab === "leaderboard" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black">Rankings & Leaderboard</h2>
                <p className="text-sm text-gray-400">
                  Global, seasonal, and game-wise competitive standings.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(["All", "Free Fire", "BGMI"] as const).map((g) => (
                  <button
                    key={g}
                    onClick={() => setLbGame(g)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      lbGame === g
                        ? "bg-purple-600 text-white border-purple-400"
                        : "bg-[#121220] text-gray-300 border-white/10"
                    }`}
                  >
                    {g}
                  </button>
                ))}
                <select
                  value={lbSeason}
                  onChange={(e) => setLbSeason(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#121220] border border-white/10 text-white"
                >
                  <option>Season 1 (2026)</option>
                  <option>All-Time Global</option>
                </select>
              </div>
            </div>

            <div className="esports-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-purple-950/50 text-xs uppercase text-gray-300">
                  <tr>
                    <th className="p-4">Rank</th>
                    <th className="p-4">Player</th>
                    <th className="p-4">Wins</th>
                    <th className="p-4">Kills</th>
                    <th className="p-4">Points</th>
                    <th className="p-4">Earnings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {leaderboard.map((row) => (
                    <tr key={row.player_id} className="hover:bg-white/5">
                      <td className="p-4 font-black text-amber-400">#{row.rank}</td>
                      <td className="p-4">
                        <p className="font-bold text-white">{row.username}</p>
                        {row.team_name && (
                          <p className="text-xs text-gray-400">{row.team_name}</p>
                        )}
                      </td>
                      <td className="p-4">{row.wins}</td>
                      <td className="p-4">{row.kills}</td>
                      <td className="p-4 font-bold text-purple-300">{row.points}</td>
                      <td className="p-4 font-bold text-emerald-400">₹{row.earnings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {results.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-black">Your Match Results & Prize Payouts</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  {results.map((r) => (
                    <div key={r.id} className="esports-card rounded-2xl p-5 flex items-center justify-between">
                      <div>
                        <p className="text-xs text-purple-300 font-bold">
                          {r.game} • {r.category}
                        </p>
                        <p className="font-black text-white mt-0.5">{r.tournament_title}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          Placement #{r.placement} • {r.kills} Kills • {r.points} Pts
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="text-lg font-black text-amber-400">₹{r.prize_won}</p>
                        <StatusBadge status={r.payout_status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === "profile" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveProfile} className="esports-card rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-black">Player Profile & Game IDs</h2>
              <div>
                <label className="text-xs uppercase text-gray-400 font-semibold">
                  Username
                </label>
                <input
                  value={ctx.username}
                  disabled
                  className="w-full mt-1 p-3 rounded-xl bg-black/50 border border-white/10 text-gray-400"
                />
              </div>
              <div>
                <label className="text-xs uppercase text-gray-400 font-semibold">
                  Default In-Game Name (IGN)
                </label>
                <input
                  value={inGameName}
                  onChange={(e) => setInGameName(e.target.value)}
                  className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-white"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    Free Fire UID
                  </label>
                  <input
                    value={ffUid}
                    onChange={(e) => setFfUid(e.target.value)}
                    placeholder="e.g. 8844129901"
                    className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    BGMI Character ID
                  </label>
                  <input
                    value={bgmiUid}
                    onChange={(e) => setBgmiUid(e.target.value)}
                    placeholder="e.g. 5599881122"
                    className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs uppercase text-gray-400 font-semibold">
                  WhatsApp / Contact Number
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="text-xs uppercase text-gray-400 font-semibold">
                  Prize Payout UPI ID
                </label>
                <input
                  value={payoutUpi}
                  onChange={(e) => setPayoutUpi(e.target.value)}
                  placeholder="yourname@okaxis (for prize winnings)"
                  className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-amber-400/25 text-white"
                />
              </div>
              {profileNotice && (
                <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-xl">
                  {profileNotice}
                </p>
              )}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 font-bold text-sm"
              >
                Save Player Profile
              </button>
            </form>

            <div className="space-y-6">
              <div className="esports-card rounded-2xl p-6 space-y-3">
                <h2 className="text-xl font-black">Referral Program</h2>
                <p className="text-sm text-gray-400">
                  Share your UNWRITTEN BATTLE referral code with squadmates.
                  Reward rules are finalized by the Owner.
                </p>
                <div className="flex items-center justify-between bg-black/40 border border-amber-400/30 rounded-xl p-4">
                  <span className="font-mono text-lg font-black text-amber-400">
                    {ctx.profile.referral_code}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigator.clipboard?.writeText(ctx.profile.referral_code)
                    }
                    className="px-3 py-1.5 rounded-lg bg-amber-400 text-black text-xs font-black"
                  >
                    Copy Code
                  </button>
                </div>
                <p className="text-xs text-gray-400">
                  Total Referrals Tracked:{" "}
                  <strong className="text-white">{ctx.profile.referral_count}</strong>
                </p>
              </div>

              <div className="esports-card rounded-2xl p-6 space-y-3">
                <h2 className="text-xl font-black">Need Help?</h2>
                <p className="text-sm text-gray-400">
                  Reach the UNWRITTEN BATTLE support desk directly via WhatsApp for
                  registration, payment verification, or room queries.
                </p>
                <a
                  href={getWhatsAppSupportUrl(`Player Help (${ctx.username})`)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold"
                >
                  <MessageIcon className="w-4 h-4" />
                  Chat on WhatsApp Support
                </a>
              </div>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === "notifications" && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black">Notifications</h2>
            {notifications.length === 0 ? (
              <div className="esports-card rounded-2xl p-8 text-center text-gray-400">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markNotificationRead(n.id)}
                  className={`esports-card rounded-2xl p-5 cursor-pointer transition ${
                    n.read ? "opacity-70" : "border-amber-400/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-white">{n.title}</h3>
                    {!n.read && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-black text-[10px] font-black">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-300 mt-1">{n.message}</p>
                  <p className="text-[11px] text-gray-500 mt-2">
                    {formatIstDate(n.created_at)}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[#0b0b15]/95 backdrop-blur-lg border-t border-purple-500/30 flex justify-around py-2 px-1 z-40">
        {navItems.slice(0, 5).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-semibold ${
                active ? "text-amber-400" : "text-gray-400"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
