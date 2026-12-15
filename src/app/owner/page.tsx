"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusBadge } from "@/components/StatusBadge";
import { formatIstDate } from "@/components/TournamentCard";
import { UpiQrCard } from "@/components/UpiQrCard";
import {
  BellIcon,
  CrownIcon,
  LogOutIcon,
  ShieldIcon,
  TrophyIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/Icons";
import {
  DEFAULT_PAYMENT_SETTINGS,
  clearSandboxSession,
  fetchAllTournaments,
  fetchPaymentSettings,
  getAuthContext,
  getSandboxState,
  savePaymentSettings,
  saveSandboxState,
  type AuthContext,
} from "@/lib/esports-store";
import {
  BGMI_CATEGORIES,
  FREE_FIRE_CATEGORIES,
  type CancellationRequest,
  type MatchResult,
  type NotificationItem,
  type PaymentMethod,
  type PaymentSettings,
  type PayoutStatus,
  type PlayerProfile,
  type RegistrationRecord,
  type TeamFormat,
  type Tournament,
} from "@/types/esports";

type OwnerTab =
  | "overview"
  | "tournaments"
  | "organizers"
  | "players"
  | "finance"
  | "notifications";

export default function OwnerPanelPage() {
  const router = useRouter();
  const [ctx, setCtx] = useState<AuthContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<OwnerTab>("overview");
  const [feedback, setFeedback] = useState("");

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [cancellations, setCancellations] = useState<CancellationRequest[]>([]);

  // Player Search
  const [playerSearch, setPlayerSearch] = useState("");

  // Create Tournament Form
  const [title, setTitle] = useState("");
  const [gameSlug, setGameSlug] = useState<"free-fire" | "bgmi">("free-fire");
  const [category, setCategory] = useState(FREE_FIRE_CATEGORIES[0].name);
  const [format, setFormat] = useState<TeamFormat>("squad");
  const [customTeamSize, setCustomTeamSize] = useState("");
  const [entryFee, setEntryFee] = useState("");
  const [prizePool, setPrizePool] = useState("");
  const [maxSlots, setMaxSlots] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [assignedOrgId, setAssignedOrgId] = useState("");
  const [rules, setRules] = useState("");

  // Create Organizer Form
  const [orgUsername, setOrgUsername] = useState("");
  const [orgEmail, setOrgEmail] = useState("");

  // Payment Settings Form
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );

  async function loadAll(authCtx: AuthContext) {
    if (authCtx.mode === "sandbox") {
      const sb = getSandboxState();
      setTournaments(sb.tournaments);
      setProfiles(sb.profiles);
      setRegistrations(sb.registrations);
      setResults(sb.results);
      setNotifications(
        sb.notifications.filter(
          (n) => n.target_role === "owner" || n.target_role === "all"
        )
      );
      setCancellations(sb.cancellations);
      setPaymentSettings(sb.paymentSettings || DEFAULT_PAYMENT_SETTINGS);
      const firstOrg = sb.profiles.find((p) => p.role === "organizer");
      if (firstOrg) setAssignedOrgId((prev) => prev || firstOrg.id);
      return;
    }

    const [
      { tournaments: allT },
      profRes,
      regRes,
      assignRes,
      resRes,
      notifRes,
      cancelRes,
      pSettings,
    ] = await Promise.all([
      fetchAllTournaments("supabase"),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("registrations").select("*").order("created_at", { ascending: false }),
      supabase.from("organizer_assignments").select("*"),
      supabase.from("match_results").select("*").order("submitted_at", { ascending: false }),
      supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50),
      supabase.from("cancellation_requests").select("*").order("created_at", { ascending: false }),
      fetchPaymentSettings("supabase"),
    ]);
    setPaymentSettings(pSettings);

    const assignMap = new Map<string, string>();
    for (const row of assignRes.data || []) {
      assignMap.set(String(row.tournament_id), String(row.organizer_id));
    }

    const mappedProfiles: PlayerProfile[] = (profRes.data || []).map(
      (p: Record<string, unknown>) => ({
        id: String(p.id),
        username: String(p.username || "User"),
        email: String(p.email || ""),
        role: (p.role as PlayerProfile["role"]) || "player",
        status: p.status === "suspended" ? "suspended" : "active",
        free_fire_uid: (p.free_fire_uid as string) || "",
        bgmi_uid: (p.bgmi_uid as string) || "",
        in_game_name: (p.in_game_name as string) || "",
        phone: (p.phone as string) || "",
        payout_upi: (p.payout_upi as string) || "",
        referral_code: String(p.referral_code || "UB"),
        referred_by: (p.referred_by as string | null) ?? null,
        referral_count: Number(p.referral_count ?? 0),
        matches_played: Number(p.matches_played ?? 0),
        total_wins: Number(p.total_wins ?? 0),
        total_kills: Number(p.total_kills ?? 0),
        total_earnings: Number(p.total_earnings ?? 0),
        created_at: String(p.created_at || new Date().toISOString()),
      })
    );

    const tournamentsWithOrg = allT.map((t) => {
      const orgId = assignMap.get(t.id) || null;
      const orgProfile = mappedProfiles.find((p) => p.id === orgId);
      return {
        ...t,
        assigned_organizer_id: orgId,
        assigned_organizer_name: orgProfile?.username || null,
      };
    });

    setTournaments(tournamentsWithOrg);
    setProfiles(mappedProfiles);

    const tMap = new Map(tournamentsWithOrg.map((t) => [t.id, t]));
    setRegistrations(
      (regRes.data || []).map((r: Record<string, unknown>) => {
        const t = tMap.get(String(r.tournament_id));
        const player = mappedProfiles.find((p) => p.id === String(r.player_id));
        return {
          id: String(r.id),
          tournament_id: String(r.tournament_id),
          tournament_title: t?.title,
          game: t?.game,
          player_id: String(r.player_id || ""),
          player_username: player?.username,
          team_name: String(r.team_name || "Team"),
          format: (r.format as TeamFormat) || "squad",
          members: [],
          status: (r.status as RegistrationRecord["status"]) || "pending",
          payment_status:
            (r.payment_status as RegistrationRecord["payment_status"]) || "free",
          payment_method: (r.payment_method as PaymentMethod | undefined) || undefined,
          payer_upi: (r.payer_upi as string | undefined) || undefined,
          payment_reference: (r.payment_reference as string) || undefined,
          payment_proof_url: (r.payment_proof_url as string | undefined) || undefined,
          entry_fee: Number(r.entry_fee ?? 0),
          created_at: String(r.created_at || new Date().toISOString()),
        };
      })
    );

    setResults(
      (resRes.data || []).map((res: Record<string, unknown>) => {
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
          payout_status: (res.payout_status as PayoutStatus) || "pending",
          screenshot_url: (res.screenshot_url as string | null) ?? null,
          verified_by_owner: Boolean(res.verified_by_owner),
          submitted_at: String(res.submitted_at || new Date().toISOString()),
        };
      })
    );

    setNotifications(
      (notifRes.data || []).map((n: Record<string, unknown>) => ({
        id: String(n.id),
        target_role: (n.target_role as NotificationItem["target_role"]) || "owner",
        target_user_id: (n.target_user_id as string | null) ?? null,
        title: String(n.title || ""),
        message: String(n.message || ""),
        category: (n.category as NotificationItem["category"]) || "system",
        read: Boolean(n.read),
        created_at: String(n.created_at || new Date().toISOString()),
      }))
    );

    setCancellations(
      (cancelRes.data || []).map((c: Record<string, unknown>) => {
        const t = tMap.get(String(c.tournament_id));
        const org = mappedProfiles.find((p) => p.id === String(c.organizer_id));
        return {
          id: String(c.id),
          tournament_id: String(c.tournament_id),
          tournament_title: t?.title || "Tournament",
          organizer_id: String(c.organizer_id),
          organizer_name: org?.username || "Organizer",
          reason: String(c.reason || ""),
          status: (c.status as CancellationRequest["status"]) || "pending",
          created_at: String(c.created_at || new Date().toISOString()),
        };
      })
    );
  }

  useEffect(() => {
    async function init() {
      const authCtx = await getAuthContext();
      if (!authCtx) {
        router.replace("/owner/login");
        return;
      }
      setCtx(authCtx);
      if (authCtx.role === "owner") {
        await loadAll(authCtx);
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

  async function handleCreateTournament(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx || !title.trim()) return;
    setFeedback("");

    const gameName = gameSlug === "free-fire" ? "Free Fire" : "BGMI";
    const orgProfile = profiles.find((p) => p.id === assignedOrgId);

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      const newT: Tournament = {
        id: `t-${Date.now()}`,
        title: title.trim(),
        description: `${gameName} ${category} official tournament on UNWRITTEN BATTLE.`,
        rules: rules.trim() || "Standard UNWRITTEN BATTLE fair-play rules apply.",
        format,
        custom_team_size: format === "custom" ? Number(customTeamSize) || 5 : null,
        entry_fee: Number(entryFee) || 0,
        prize_pool: Number(prizePool) || 0,
        max_slots: Number(maxSlots) || 12,
        registered_count: 0,
        starts_at: startsAt ? new Date(startsAt).toISOString() : new Date(Date.now() + 86400000).toISOString(),
        registration_closes_at: closesAt ? new Date(closesAt).toISOString() : new Date(Date.now() + 72000000).toISOString(),
        status: "registration_open",
        game: gameName,
        game_slug: gameSlug,
        category,
        assigned_organizer_id: assignedOrgId || null,
        assigned_organizer_name: orgProfile?.username || null,
        is_giveaway: Number(entryFee) === 0,
      };
      sb.tournaments = [newT, ...sb.tournaments];
      if (assignedOrgId) {
        sb.notifications = [
          {
            id: `notif-${Date.now()}`,
            target_role: "organizer",
            title: "New Tournament Assignment",
            message: `Owner assigned "${newT.title}" to ${orgProfile?.username || "you"}.`,
            category: "assignment",
            read: false,
            created_at: new Date().toISOString(),
          },
          ...sb.notifications,
        ];
      }
      saveSandboxState(sb);
      setTitle("");
      setRules("");
      await loadAll(ctx);
      setFeedback(`Tournament "${newT.title}" created and published!`);
      return;
    }

    const [{ data: gameRow }, { data: catRow }] = await Promise.all([
      supabase.from("games").select("id").eq("slug", gameSlug).maybeSingle(),
      supabase.from("game_categories").select("id").eq("name", category).maybeSingle(),
    ]);

    const { data: created, error } = await supabase
      .from("tournaments")
      .insert({
        title: title.trim(),
        description: `${gameName} ${category} tournament`,
        format,
        entry_fee: Number(entryFee) || 0,
        prize_pool: Number(prizePool) || 0,
        max_slots: Number(maxSlots) || 12,
        starts_at: startsAt ? new Date(startsAt).toISOString() : null,
        registration_closes_at: closesAt ? new Date(closesAt).toISOString() : null,
        status: "upcoming",
        game_id: gameRow?.id,
        category_id: catRow?.id || null,
      })
      .select("id")
      .single();

    if (error) {
      setFeedback(error.message);
      return;
    }

    if (created && assignedOrgId) {
      await supabase.from("organizer_assignments").insert({
        tournament_id: created.id,
        organizer_id: assignedOrgId,
      });
    }

    setTitle("");
    await loadAll(ctx);
    setFeedback("Tournament created in Supabase!");
  }

  async function handleAssignOrganizer(tournamentId: string, organizerId: string) {
    if (!ctx) return;
    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      const org = sb.profiles.find((p) => p.id === organizerId);
      sb.tournaments = sb.tournaments.map((t) =>
        t.id === tournamentId
          ? {
              ...t,
              assigned_organizer_id: organizerId || null,
              assigned_organizer_name: org?.username || null,
            }
          : t
      );
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback("Organizer assignment updated.");
      return;
    }

    await supabase
      .from("organizer_assignments")
      .delete()
      .eq("tournament_id", tournamentId);
    if (organizerId) {
      await supabase.from("organizer_assignments").insert({
        tournament_id: tournamentId,
        organizer_id: organizerId,
      });
    }
    await loadAll(ctx);
    setFeedback("Organizer assignment updated in Supabase.");
  }

  async function handleCancelOrDeleteTournament(tournamentId: string) {
    if (!ctx) return;
    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.tournaments = sb.tournaments.map((t) =>
        t.id === tournamentId ? { ...t, status: "cancelled" } : t
      );
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback("Tournament marked as cancelled.");
      return;
    }

    const { error } = await supabase
      .from("tournaments")
      .update({ status: "cancelled" })
      .eq("id", tournamentId);
    if (error) setFeedback(error.message);
    else {
      await loadAll(ctx);
      setFeedback("Tournament cancelled in Supabase.");
    }
  }

  async function handleDeleteTournament(
    tournamentId: string,
    tournamentTitle: string
  ) {
    if (!ctx) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Delete "${tournamentTitle}"? This removes the match from all panels.`
      )
    ) {
      return;
    }

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.tournaments = sb.tournaments.filter((t) => t.id !== tournamentId);
      sb.registrations = sb.registrations.filter(
        (r) => r.tournament_id !== tournamentId
      );
      sb.results = sb.results.filter((r) => r.tournament_id !== tournamentId);
      sb.cancellations = sb.cancellations.filter(
        (c) => c.tournament_id !== tournamentId
      );
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback(`Deleted "${tournamentTitle}".`);
      return;
    }

    await Promise.all([
      supabase.from("match_results").delete().eq("tournament_id", tournamentId),
      supabase
        .from("cancellation_requests")
        .delete()
        .eq("tournament_id", tournamentId),
      supabase
        .from("organizer_assignments")
        .delete()
        .eq("tournament_id", tournamentId),
      supabase.from("registrations").delete().eq("tournament_id", tournamentId),
    ]);

    const { error } = await supabase
      .from("tournaments")
      .delete()
      .eq("id", tournamentId);

    if (error) {
      // Fallback to soft-archive if another table (e.g. audit_logs) references it
      const { error: archiveErr } = await supabase
        .from("tournaments")
        .update({ archived_at: new Date().toISOString(), status: "cancelled" })
        .eq("id", tournamentId);
      if (archiveErr) {
        setFeedback(archiveErr.message);
        return;
      }
    }

    await loadAll(ctx);
    setFeedback(`Deleted "${tournamentTitle}" from Supabase.`);
  }

  async function handleClearAllTournaments() {
    if (!ctx || tournaments.length === 0) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Clear ALL ${tournaments.length} matches, registrations, and results?`
      )
    ) {
      return;
    }

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      saveSandboxState({
        ...sb,
        tournaments: [],
        registrations: [],
        results: [],
        cancellations: [],
        notifications: [],
      });
      await loadAll(ctx);
      setFeedback("All sandbox matches and test records cleared.");
      return;
    }

    const ids = tournaments.map((t) => t.id);
    await Promise.all([
      supabase.from("match_results").delete().in("tournament_id", ids),
      supabase.from("cancellation_requests").delete().in("tournament_id", ids),
      supabase.from("organizer_assignments").delete().in("tournament_id", ids),
      supabase.from("registrations").delete().in("tournament_id", ids),
    ]);

    const { error } = await supabase.from("tournaments").delete().in("id", ids);
    if (error) {
      await supabase
        .from("tournaments")
        .update({ archived_at: new Date().toISOString(), status: "cancelled" })
        .in("id", ids);
    }

    await loadAll(ctx);
    setFeedback("All matches cleared from Supabase.");
  }

  async function handleResolveCancellation(req: CancellationRequest, approve: boolean) {
    if (!ctx) return;
    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.cancellations = sb.cancellations.map((c) =>
        c.id === req.id ? { ...c, status: approve ? "approved" : "rejected" } : c
      );
      if (approve) {
        sb.tournaments = sb.tournaments.map((t) =>
          t.id === req.tournament_id ? { ...t, status: "cancelled" } : t
        );
      }
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback(
        approve ? "Cancellation approved and tournament cancelled." : "Cancellation request rejected."
      );
      return;
    }

    await supabase
      .from("cancellation_requests")
      .update({
        status: approve ? "approved" : "rejected",
        reviewed_by: ctx.userId,
      })
      .eq("id", req.id);

    if (approve) {
      await supabase
        .from("tournaments")
        .update({ status: "cancelled" })
        .eq("id", req.tournament_id);
    }

    await loadAll(ctx);
    setFeedback(
      approve ? "Cancellation approved in Supabase." : "Cancellation request rejected."
    );
  }

  async function handleCreateOrganizer(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx || !orgEmail.trim()) return;
    const cleanEmail = orgEmail.trim().toLowerCase();

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      const newOrg: PlayerProfile = {
        id: `org-${Date.now()}`,
        username: orgUsername.trim() || cleanEmail.split("@")[0],
        email: cleanEmail,
        role: "organizer",
        status: "active",
        referral_code: `UBORG${Math.floor(10 + Math.random() * 89)}`,
        referral_count: 0,
        matches_played: 0,
        total_wins: 0,
        total_kills: 0,
        total_earnings: 0,
        created_at: new Date().toISOString(),
      };
      sb.profiles = [newOrg, ...sb.profiles];
      saveSandboxState(sb);
      setOrgUsername("");
      setOrgEmail("");
      await loadAll(ctx);
      setFeedback(`Organizer account "${newOrg.username}" created.`);
      return;
    }

    const { data: targetUser, error: findErr } = await supabase
      .from("profiles")
      .select("id, username, email, role")
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (findErr) {
      setFeedback(findErr.message);
      return;
    }
    if (!targetUser) {
      setFeedback(
        `No account found for "${cleanEmail}". Ask them to register once at /register first, then promote them here.`
      );
      return;
    }

    const { error: updErr } = await supabase
      .from("profiles")
      .update({
        role: "organizer",
        status: "active",
        ...(orgUsername.trim() ? { username: orgUsername.trim() } : {}),
      })
      .eq("id", targetUser.id);

    if (updErr) {
      setFeedback(updErr.message);
      return;
    }

    await supabase.from("notifications").insert({
      target_role: "organizer",
      target_user_id: targetUser.id,
      title: "Organizer Access Granted",
      message:
        "You have been promoted to Organizer. Sign in via /organizer/login to manage tournaments assigned to you.",
      category: "assignment",
    });

    setOrgUsername("");
    setOrgEmail("");
    await loadAll(ctx);
    setFeedback(
      `${targetUser.email} is now an Organizer! Share /organizer/login with them and assign tournaments under the Tournaments tab.`
    );
  }

  async function handleChangeRole(
    profile: PlayerProfile,
    nextRole: "organizer" | "player"
  ) {
    if (!ctx) return;
    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.profiles = sb.profiles.map((p) =>
        p.id === profile.id ? { ...p, role: nextRole } : p
      );
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback(`${profile.username} role set to ${nextRole.toUpperCase()}.`);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", profile.id);

    if (error) {
      setFeedback(error.message);
      return;
    }

    if (nextRole === "player") {
      await supabase
        .from("organizer_assignments")
        .delete()
        .eq("organizer_id", profile.id);
    }

    await loadAll(ctx);
    setFeedback(
      `${profile.username} (${profile.email}) is now ${nextRole.toUpperCase()}.`
    );
  }

  async function toggleAccountStatus(profile: PlayerProfile) {
    if (!ctx) return;
    const nextStatus = profile.status === "active" ? "suspended" : "active";

    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.profiles = sb.profiles.map((p) =>
        p.id === profile.id ? { ...p, status: nextStatus } : p
      );
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback(`${profile.username} is now ${nextStatus.toUpperCase()}.`);
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ status: nextStatus })
      .eq("id", profile.id);
    if (error) setFeedback(error.message);
    else {
      await loadAll(ctx);
      setFeedback(`Updated ${profile.username} status to ${nextStatus}.`);
    }
  }

  async function verifyPayment(regId: string, verified: boolean) {
    if (!ctx) return;
    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.registrations = sb.registrations.map((r) =>
        r.id === regId
          ? {
              ...r,
              payment_status: verified ? "verified" : "rejected",
              status: verified ? "approved" : "rejected",
            }
          : r
      );
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback(`Payment ${verified ? "verified" : "rejected"}.`);
      return;
    }

    await Promise.all([
      supabase
        .from("registrations")
        .update({
          payment_status: verified ? "verified" : "rejected",
          status: verified ? "approved" : "rejected",
        })
        .eq("id", regId),
      supabase
        .from("payment_records")
        .update({
          status: verified ? "verified" : "rejected",
          verified_by: ctx.userId,
          verified_at: new Date().toISOString(),
        })
        .eq("registration_id", regId),
    ]);
    await loadAll(ctx);
    setFeedback(`Payment ${verified ? "verified" : "rejected"} in Supabase.`);
  }

  async function handleSavePaymentSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!ctx) return;
    const res = await savePaymentSettings(ctx.mode, paymentSettings);
    setFeedback(res.message);
  }

  function handleQrFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      setFeedback("Please upload a QR image smaller than 500 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPaymentSettings((prev) => ({
          ...prev,
          qr_image_url: reader.result as string,
        }));
        setFeedback("QR image loaded. Click Save Payment Settings to publish it.");
      }
    };
    reader.readAsDataURL(file);
  }

  async function updatePayoutStatus(resultId: string, payoutStatus: PayoutStatus) {
    if (!ctx) return;
    if (ctx.mode === "sandbox") {
      const sb = getSandboxState();
      sb.results = sb.results.map((r) =>
        r.id === resultId
          ? { ...r, payout_status: payoutStatus, verified_by_owner: true }
          : r
      );
      saveSandboxState(sb);
      await loadAll(ctx);
      setFeedback(`Prize payout marked ${payoutStatus.toUpperCase()}.`);
      return;
    }

    const { error } = await supabase
      .from("match_results")
      .update({
        payout_status: payoutStatus,
        verified_by_owner: true,
      })
      .eq("id", resultId);

    if (error) setFeedback(error.message);
    else {
      await loadAll(ctx);
      setFeedback(`Prize payout marked ${payoutStatus.toUpperCase()} in Supabase.`);
    }
  }

  function exportFinancialCsv() {
    const headers = [
      "Type",
      "Tournament",
      "Team/Player",
      "Amount_INR",
      "Reference",
      "Status",
    ];
    const regRows = registrations.map((r) => [
      "Entry Fee",
      r.tournament_title || r.tournament_id,
      r.team_name,
      String(r.entry_fee),
      r.payment_reference || "FREE",
      r.payment_status,
    ]);
    const prizeRows = results.map((res) => [
      "Prize Payout",
      res.tournament_title,
      res.team_name,
      String(res.prize_won),
      `Place #${res.placement}`,
      res.payout_status,
    ]);
    const csv = [headers, ...regRows, ...prizeRows]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `unwritten-battle-financial-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const organizers = profiles.filter((p) => p.role === "organizer");
  const players = profiles.filter(
    (p) =>
      p.role === "player" &&
      (p.username.toLowerCase().includes(playerSearch.toLowerCase()) ||
        p.email.toLowerCase().includes(playerSearch.toLowerCase()))
  );

  const overviewStats = useMemo(() => {
    const totalEntryFees = registrations
      .filter((r) => r.payment_status === "verified")
      .reduce((sum, r) => sum + r.entry_fee, 0);
    const totalPrizesPaid = results
      .filter((r) => r.payout_status === "paid")
      .reduce((sum, r) => sum + r.prize_won, 0);
    return {
      players: profiles.filter((p) => p.role === "player").length,
      organizers: organizers.length,
      tournaments: tournaments.length,
      upcoming: tournaments.filter(
        (t) => t.status === "upcoming" || t.status === "registration_open"
      ).length,
      active: tournaments.filter((t) => t.status === "live" || t.status === "ready")
        .length,
      completed: tournaments.filter((t) => t.status === "completed").length,
      totalEntryFees,
      totalPrizesPaid,
    };
  }, [profiles, organizers.length, tournaments, registrations, results]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-300">
        Loading Owner Administrative Panel...
      </div>
    );
  }

  if (!ctx || ctx.role !== "owner") {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="esports-card rounded-3xl p-8 max-w-md text-center space-y-4 border-amber-500/40">
          <CrownIcon className="w-12 h-12 text-amber-400 mx-auto" />
          <h1 className="text-2xl font-black">Owner Access Restricted</h1>
          <p className="text-sm text-gray-400">
            Your current role is{" "}
            <strong className="text-white uppercase">{ctx?.role || "guest"}</strong>.
            The Owner Panel is reserved for the platform owner only.
          </p>
          <div className="flex flex-col gap-2">
            <Link
              href={ctx?.role === "organizer" ? "/organizer" : "/dashboard"}
              className="py-3 rounded-xl bg-purple-600 font-bold text-sm"
            >
              Go to Your Authorized Panel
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

  const activeCategories =
    gameSlug === "free-fire" ? FREE_FIRE_CATEGORIES : BGMI_CATEGORIES;

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-64 bg-[#0b0812] border-r border-amber-500/25 flex-col p-5 z-30">
        <BrandLogo size="sm" subtitle="Owner Authority" href="/" />

        <nav className="mt-8 space-y-1.5 flex-1">
          {(
            [
              ["overview", "Dashboard Overview", <CrownIcon key="ov" className="w-5 h-5 text-amber-400" />],
              ["tournaments", "Tournaments", <TrophyIcon key="t" className="w-5 h-5" />],
              ["organizers", "Organizers", <ShieldIcon key="o" className="w-5 h-5" />],
              ["players", "Players", <UsersIcon key="p" className="w-5 h-5" />],
              ["finance", "Payments & Prizes", <WalletIcon key="f" className="w-5 h-5" />],
              ["notifications", "Notifications", <BellIcon key="n" className="w-5 h-5" />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                tab === id
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 text-black font-black shadow-lg"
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
          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              <strong className="text-amber-300 uppercase">Owner Sandbox</strong> —
              Full platform simulation for <strong>{ctx.username}</strong>.
            </span>
            <Link href="/login" className="px-3 py-1 rounded-lg bg-amber-400 text-black font-bold">
              Switch Role / Real Login
            </Link>
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              Highest Administrative Control
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              UNWRITTEN BATTLE — Owner Panel
            </h1>
          </div>
          <div className="flex gap-2 md:hidden flex-wrap">
            {(["overview", "tournaments", "organizers", "players", "finance"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase ${
                  tab === t ? "bg-amber-500 text-black" : "bg-[#121222] text-gray-300"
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
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ["Registered Players", overviewStats.players, "text-white"],
                ["Organizers", overviewStats.organizers, "text-sky-400"],
                ["Total Tournaments", overviewStats.tournaments, "text-purple-300"],
                ["Active Matches", overviewStats.active, "text-emerald-400"],
                ["Upcoming Lobbies", overviewStats.upcoming, "text-purple-200"],
                ["Completed Lobbies", overviewStats.completed, "text-gray-300"],
                ["Verified Entry Fees", `₹${overviewStats.totalEntryFees}`, "text-amber-400"],
                ["Prizes Paid Out", `₹${overviewStats.totalPrizesPaid}`, "text-emerald-300"],
              ].map(([label, val, color]) => (
                <div key={String(label)} className="esports-card rounded-2xl p-5">
                  <p className="text-xs uppercase text-gray-400">{label}</p>
                  <p className={`text-2xl sm:text-3xl font-black mt-2 ${color}`}>
                    {val}
                  </p>
                </div>
              ))}
            </div>

            {cancellations.filter((c) => c.status === "pending").length > 0 && (
              <div className="esports-card rounded-2xl p-6 border-rose-500/40 space-y-3">
                <h2 className="text-lg font-black text-rose-300">
                  Pending Organizer Cancellation Requests
                </h2>
                {cancellations
                  .filter((c) => c.status === "pending")
                  .map((c) => (
                    <div
                      key={c.id}
                      className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-white">{c.tournament_title}</p>
                        <p className="text-xs text-gray-400">
                          By {c.organizer_name} — Reason: {c.reason}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleResolveCancellation(c, true)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-xs font-bold"
                        >
                          Approve Cancel
                        </button>
                        <button
                          onClick={() => handleResolveCancellation(c, false)}
                          className="px-3 py-1.5 rounded-lg bg-zinc-700 text-xs font-bold"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {tab === "tournaments" && (
          <div className="grid lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateTournament}
              className="lg:col-span-5 esports-card rounded-2xl p-6 space-y-3.5 h-fit"
            >
              <h2 className="text-xl font-black text-amber-400">
                Create New Tournament
              </h2>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tournament Title"
                required
                className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
              />

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={gameSlug}
                  onChange={(e) => {
                    const next = e.target.value as "free-fire" | "bgmi";
                    setGameSlug(next);
                    setCategory(
                      next === "free-fire"
                        ? FREE_FIRE_CATEGORIES[0].name
                        : BGMI_CATEGORIES[0].name
                    );
                  }}
                  className="p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                >
                  <option value="free-fire">Free Fire</option>
                  <option value="bgmi">BGMI</option>
                </select>

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                >
                  {activeCategories.map((c) => (
                    <option key={c.slug} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as TeamFormat)}
                  className="p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                >
                  <option value="solo">Solo (1P)</option>
                  <option value="duo">Duo (2P)</option>
                  <option value="squad">Squad (4P)</option>
                  <option value="custom">Custom Team Size</option>
                </select>
                {format === "custom" ? (
                  <input
                    type="number"
                    min={1}
                    value={customTeamSize}
                    onChange={(e) => setCustomTeamSize(e.target.value)}
                    placeholder="Team Size"
                    className="p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                  />
                ) : (
                  <input
                    type="number"
                    min={2}
                    value={maxSlots}
                    onChange={(e) => setMaxSlots(e.target.value)}
                    placeholder="Max Slots"
                    className="p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-gray-400">Entry Fee (0 = Giveaway)</label>
                  <input
                    type="number"
                    min={0}
                    value={entryFee}
                    onChange={(e) => setEntryFee(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400">Prize Pool (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={prizePool}
                    onChange={(e) => setPrizePool(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-gray-400">Match Start</label>
                  <input
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400">Reg. Deadline</label>
                  <input
                    type="datetime-local"
                    value={closesAt}
                    onChange={(e) => setClosesAt(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl bg-[#080810] border border-white/15 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-gray-400">Assign Organizer</label>
                <select
                  value={assignedOrgId}
                  onChange={(e) => setAssignedOrgId(e.target.value)}
                  className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                >
                  <option value="">Unassigned</option>
                  {organizers.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.username} ({org.email})
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                placeholder="Tournament rules & map guidelines..."
                rows={2}
                className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
              />

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-black font-black text-sm"
              >
                Create & Publish Tournament
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-black">All Platform Tournaments</h2>
                {tournaments.length > 0 && (
                  <button
                    onClick={handleClearAllTournaments}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/35 text-xs font-bold transition"
                  >
                    Clear All Matches
                  </button>
                )}
              </div>
              {tournaments.map((t) => (
                <div key={t.id} className="esports-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-purple-300 font-bold">
                        {t.game} • {t.category} • {t.format.toUpperCase()}
                      </p>
                      <h3 className="text-lg font-black text-white">{t.title}</h3>
                      <p className="text-xs text-gray-400">
                        Fee: ₹{t.entry_fee} • Prize: ₹{t.prize_pool} • Start:{" "}
                        {formatIstDate(t.starts_at)}
                      </p>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-gray-400">Organizer:</span>
                      <select
                        value={t.assigned_organizer_id || ""}
                        onChange={(e) => handleAssignOrganizer(t.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#080810] border border-white/15 text-xs text-white"
                      >
                        <option value="">Unassigned</option>
                        {organizers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.username}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex gap-2">
                      <Link
                        href={`/tournament/${t.id}`}
                        className="px-3 py-1.5 rounded-lg bg-purple-600/25 text-purple-200 text-xs font-bold"
                      >
                        Inspect
                      </Link>
                      {t.status !== "cancelled" && (
                        <button
                          onClick={() => handleCancelOrDeleteTournament(t.id)}
                          className="px-3 py-1.5 rounded-lg bg-amber-600/25 text-amber-300 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteTournament(t.id, t.title)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600 hover:text-white text-rose-300 text-xs font-bold transition"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "organizers" && (
          <div className="grid lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateOrganizer}
              className="lg:col-span-5 esports-card rounded-2xl p-6 space-y-4 h-fit"
            >
              <h2 className="text-xl font-black text-sky-400">
                Grant Organizer Panel Access
              </h2>
              <p className="text-xs text-gray-400 leading-relaxed">
                Ask the person to register once at <strong>/register</strong>, then enter their email below. Organizers only see tournaments assigned to them and use{" "}
                <span className="text-sky-300 font-mono">/organizer/login</span>.
              </p>
              <input
                type="email"
                value={orgEmail}
                onChange={(e) => setOrgEmail(e.target.value)}
                placeholder="Registered User Email *"
                required
                className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm"
              />
              <input
                value={orgUsername}
                onChange={(e) => setOrgUsername(e.target.value)}
                placeholder="Display Name (Optional)"
                className="w-full p-3 rounded-xl bg-[#080810] border border-white/15 text-sm"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold text-sm"
              >
                Approve & Grant Organizer Access
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/organizer/login`;
                  navigator.clipboard?.writeText(url);
                  setFeedback(`Copied Organizer Login link: ${url}`);
                }}
                className="w-full py-2.5 rounded-xl border border-sky-500/35 text-sky-300 hover:bg-sky-600/15 text-xs font-bold"
              >
                Copy Organizer Login Link (/organizer/login)
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-xl font-black">Registered Organizers</h2>
              {organizers.length === 0 ? (
                <div className="esports-card rounded-2xl p-6 text-sm text-gray-400">
                  No Organizers yet. Promote an existing user by email on the left or from the Players tab.
                </div>
              ) : (
                organizers.map((org) => {
                  const assignedCount = tournaments.filter(
                    (t) => t.assigned_organizer_id === org.id
                  ).length;
                  return (
                    <div
                      key={org.id}
                      className="esports-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-black text-white">{org.username}</p>
                        <p className="text-xs text-gray-400">
                          {org.email} • Assigned Tournaments:{" "}
                          <strong className="text-sky-300">{assignedCount}</strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={org.status === "active" ? "approved" : "rejected"}
                        />
                        <button
                          onClick={() => toggleAccountStatus(org)}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
                        >
                          {org.status === "active" ? "Suspend" : "Activate"}
                        </button>
                        <button
                          onClick={() => handleChangeRole(org, "player")}
                          className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold transition"
                        >
                          Remove Organizer
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === "players" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-black">Player Management</h2>
              <input
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                placeholder="Search username or email..."
                className="px-4 py-2.5 rounded-xl bg-[#10101c] border border-white/15 text-sm text-white w-full sm:w-72"
              />
            </div>

            <div className="esports-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-purple-950/50 text-xs uppercase text-gray-300">
                  <tr>
                    <th className="p-4">Player</th>
                    <th className="p-4">Free Fire / BGMI UID</th>
                    <th className="p-4">Wins / Matches</th>
                    <th className="p-4">Referrals</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {players.map((p) => (
                    <tr key={p.id}>
                      <td className="p-4">
                        <p className="font-bold text-white">{p.username}</p>
                        <p className="text-xs text-gray-400">{p.email}</p>
                      </td>
                      <td className="p-4 text-xs text-gray-300">
                        FF: {p.free_fire_uid || "-"}
                        <br />
                        BGMI: {p.bgmi_uid || "-"}
                      </td>
                      <td className="p-4">
                        {p.total_wins} / {p.matches_played}
                      </td>
                      <td className="p-4">{p.referral_count}</td>
                      <td className="p-4">
                        <StatusBadge
                          status={p.status === "active" ? "approved" : "rejected"}
                        />
                      </td>
                      <td className="p-4 flex flex-wrap gap-2">
                        <button
                          onClick={() => handleChangeRole(p, "organizer")}
                          className="px-3 py-1.5 rounded-lg bg-sky-600/25 hover:bg-sky-600 text-sky-200 hover:text-white text-xs font-bold transition"
                        >
                          Make Organizer
                        </button>
                        <button
                          onClick={() => toggleAccountStatus(p)}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
                        >
                          {p.status === "active" ? "Suspend" : "Restore"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "finance" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">
                  Financial Records, Payments & Prize Payouts
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Manual entry-fee verification and prize payout tracking.
                </p>
              </div>
              <button
                onClick={exportFinancialCsv}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs"
              >
                Download Financial Report (CSV)
              </button>
            </div>

            <form
              onSubmit={handleSavePaymentSettings}
              className="esports-card rounded-2xl p-6 border-amber-500/30 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-amber-400">
                    Payment Configuration (UPI / QR + Gateway Adapter)
                  </h3>
                  <p className="text-xs text-gray-400">
                    Players see your UPI ID and Pay Now link during paid tournament registration.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                  Manual UPI Active (₹0 Fee)
                </span>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    Owner UPI ID
                  </label>
                  <input
                    value={paymentSettings.upi_id}
                    onChange={(e) =>
                      setPaymentSettings((prev) => ({
                        ...prev,
                        upi_id: e.target.value,
                      }))
                    }
                    placeholder="e.g. unwrittenbattle@okaxis"
                    className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    Payee / Brand Name
                  </label>
                  <input
                    value={paymentSettings.payee_name}
                    onChange={(e) =>
                      setPaymentSettings((prev) => ({
                        ...prev,
                        payee_name: e.target.value,
                      }))
                    }
                    placeholder="UNWRITTEN BATTLE"
                    className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase text-gray-400 font-semibold">
                    Custom QR Code Image (Optional)
                  </label>
                  <input
                    value={
                      paymentSettings.qr_image_url?.startsWith("data:")
                        ? ""
                        : paymentSettings.qr_image_url || ""
                    }
                    onChange={(e) =>
                      setPaymentSettings((prev) => ({
                        ...prev,
                        qr_image_url: e.target.value || null,
                      }))
                    }
                    placeholder="Paste QR URL or upload below"
                    className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-gray-200">
                      Upload QR File
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleQrFileUpload}
                        className="hidden"
                      />
                    </label>
                    {paymentSettings.qr_image_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setPaymentSettings((prev) => ({
                            ...prev,
                            qr_image_url: null,
                          }))
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-600/20 text-rose-300 text-xs font-bold"
                      >
                        Remove QR
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {(paymentSettings.upi_id.trim() || paymentSettings.qr_image_url) && (
                <div className="pt-2">
                  <p className="text-xs uppercase text-gray-400 font-semibold mb-2">
                    Live Player QR Preview
                  </p>
                  <div className="max-w-xs">
                    <UpiQrCard
                      upiId={paymentSettings.upi_id}
                      payeeName={paymentSettings.payee_name}
                      note="UNWRITTEN BATTLE Entry"
                      customQrUrl={paymentSettings.qr_image_url}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs uppercase text-gray-400 font-semibold">
                  Checkout Instructions for Players
                </label>
                <input
                  value={paymentSettings.instructions}
                  onChange={(e) =>
                    setPaymentSettings((prev) => ({
                      ...prev,
                      instructions: e.target.value,
                    }))
                  }
                  className="w-full mt-1 p-3 rounded-xl bg-[#080810] border border-white/15 text-sm text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-gray-400">
                  Automated payment gateways (Razorpay / Cashfree / PhonePe ~2% fee) are deferred until legal & merchant eligibility is confirmed.
                </p>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-black font-black text-xs"
                >
                  Save Payment Settings
                </button>
              </div>
            </form>

            <div className="esports-card rounded-2xl p-6 space-y-3">
              <h3 className="text-lg font-black">Entry Fee & Payment Submissions</h3>
              {registrations.map((r) => (
                <div
                  key={r.id}
                  className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-white">
                      {r.team_name} — ₹{r.entry_fee}
                    </p>
                    <p className="text-xs text-gray-400">
                      {r.tournament_title || r.tournament_id} • Ref:{" "}
                      <span className="text-amber-300 font-mono">
                        {r.payment_reference || "FREE GIVEAWAY"}
                      </span>
                      {r.payment_method ? ` • ${r.payment_method.toUpperCase()}` : ""}
                      {r.payer_upi ? ` • From: ${r.payer_upi}` : ""}
                    </p>
                    {r.payment_proof_url && (
                      <a
                        href={r.payment_proof_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-purple-300 underline mt-1 inline-block"
                      >
                        View Payment Proof →
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.payment_status} />
                    {r.payment_status === "pending_verification" && (
                      <>
                        <button
                          onClick={() => verifyPayment(r.id, true)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold"
                        >
                          Verify
                        </button>
                        <button
                          onClick={() => verifyPayment(r.id, false)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-xs font-bold"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="esports-card rounded-2xl p-6 space-y-3">
              <h3 className="text-lg font-black">
                Match Results Verification & Prize Payouts
              </h3>
              {results.map((res) => {
                const winnerProfile = profiles.find(
                  (p) => p.id === res.player_id
                );
                return (
                <div
                  key={res.id}
                  className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-white">
                      #{res.placement} {res.team_name} —{" "}
                      <span className="text-amber-400">₹{res.prize_won}</span>
                    </p>
                    <p className="text-xs text-gray-400">
                      {res.tournament_title} • {res.kills} Kills • {res.points} Pts
                      {winnerProfile?.payout_upi
                        ? ` • Payout UPI: ${winnerProfile.payout_upi}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={res.payout_status} />
                    <select
                      value={res.payout_status}
                      onChange={(e) =>
                        updatePayoutStatus(res.id, e.target.value as PayoutStatus)
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[#080810] border border-white/15 text-xs"
                    >
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="paid">Paid</option>
                    </select>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "notifications" && (
          <div className="space-y-3">
            <h2 className="text-2xl font-black">Owner Activity & Alerts</h2>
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
