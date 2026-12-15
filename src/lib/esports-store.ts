import { supabase } from "../app/lib/supabase";
import type {
  CancellationRequest,
  LeaderboardEntry,
  MatchResult,
  NotificationItem,
  PaymentMethod,
  PaymentSettings,
  PlayerProfile,
  RegistrationMember,
  RegistrationRecord,
  TeamFormat,
  Tournament,
  TournamentStatus,
  UserRole,
} from "../types/esports";

export type AuthMode = "supabase" | "sandbox";

export interface AuthContext {
  mode: AuthMode;
  userId: string;
  email: string;
  username: string;
  role: UserRole;
  profile: PlayerProfile;
}

export interface SandboxState {
  tournaments: Tournament[];
  profiles: PlayerProfile[];
  registrations: RegistrationRecord[];
  results: MatchResult[];
  notifications: NotificationItem[];
  cancellations: CancellationRequest[];
  paymentSettings?: PaymentSettings;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  mode: "manual_upi",
  upi_id: "",
  payee_name: "UNWRITTEN BATTLE",
  qr_image_url: null,
  instructions:
    "Send the exact entry fee via any UPI app (GPay / PhonePe / Paytm) and enter your 12-digit UTR / Transaction Reference ID below.",
  gateway_provider: "none",
};

const SANDBOX_STORAGE_KEY = "ub_sandbox_state_v2";
const SANDBOX_ROLE_KEY = "ub_sandbox_role_v1";

const INITIAL_SANDBOX_STATE: SandboxState = {
  profiles: [
    {
      id: "owner-1",
      username: "OwnerSandbox",
      email: "owner@unwrittenbattle.gg",
      role: "owner",
      status: "active",
      referral_code: "UBOWNER01",
      referred_by: null,
      referral_count: 0,
      matches_played: 0,
      total_wins: 0,
      total_kills: 0,
      total_earnings: 0,
      created_at: "2026-12-15T00:00:00Z",
    },
    {
      id: "org-1",
      username: "OrganizerSandbox",
      email: "organizer@unwrittenbattle.gg",
      role: "organizer",
      status: "active",
      referral_code: "UBORG01",
      referred_by: null,
      referral_count: 0,
      matches_played: 0,
      total_wins: 0,
      total_kills: 0,
      total_earnings: 0,
      created_at: "2026-12-15T00:00:00Z",
    },
    {
      id: "player-1",
      username: "PlayerSandbox",
      email: "player@unwrittenbattle.gg",
      role: "player",
      status: "active",
      referral_code: "UBPLAYER1",
      referred_by: null,
      referral_count: 0,
      matches_played: 0,
      total_wins: 0,
      total_kills: 0,
      total_earnings: 0,
      created_at: "2026-12-15T00:00:00Z",
    },
  ],
  tournaments: [],
  registrations: [],
  results: [],
  notifications: [],
  cancellations: [],
  paymentSettings: DEFAULT_PAYMENT_SETTINGS,
};

export function getSandboxState(): SandboxState {
  if (typeof window === "undefined") return INITIAL_SANDBOX_STATE;
  try {
    const raw = window.localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        SANDBOX_STORAGE_KEY,
        JSON.stringify(INITIAL_SANDBOX_STATE)
      );
      return INITIAL_SANDBOX_STATE;
    }
    return JSON.parse(raw) as SandboxState;
  } catch {
    return INITIAL_SANDBOX_STATE;
  }
}

export function saveSandboxState(next: SandboxState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(next));
}

export function enableSandboxSession(role: UserRole) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SANDBOX_ROLE_KEY, role);
  getSandboxState();
}

export function clearSandboxSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SANDBOX_ROLE_KEY);
}

export function getSandboxRole(): UserRole | null {
  if (typeof window === "undefined") return null;
  const val = window.localStorage.getItem(SANDBOX_ROLE_KEY);
  if (val === "owner" || val === "organizer" || val === "player") return val;
  return null;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const { data, error } = await supabase.auth.getSession();
  if (!error && data.session) {
    const user = data.session.user;
    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const roleFromDb: UserRole =
      profileRow?.role === "owner" ||
      profileRow?.role === "organizer" ||
      profileRow?.role === "player"
        ? profileRow.role
        : "player";

    const username =
      profileRow?.username ||
      user.user_metadata?.username ||
      user.email?.split("@")[0] ||
      "Player";

    const profile: PlayerProfile = {
      id: user.id,
      username,
      email: user.email || "",
      role: roleFromDb,
      status: profileRow?.status === "suspended" ? "suspended" : "active",
      free_fire_uid: profileRow?.free_fire_uid || "",
      bgmi_uid: profileRow?.bgmi_uid || "",
      in_game_name: profileRow?.in_game_name || username,
      phone: profileRow?.phone || "",
      payout_upi: profileRow?.payout_upi || "",
      referral_code:
        profileRow?.referral_code ||
        `UB${user.id.slice(0, 6).toUpperCase()}`,
      referred_by: profileRow?.referred_by || null,
      referral_count: Number(profileRow?.referral_count || 0),
      matches_played: Number(profileRow?.matches_played || 0),
      total_wins: Number(profileRow?.total_wins || 0),
      total_kills: Number(profileRow?.total_kills || 0),
      total_earnings: Number(profileRow?.total_earnings || 0),
      created_at: profileRow?.created_at || user.created_at,
    };

    return {
      mode: "supabase",
      userId: user.id,
      email: user.email || "",
      username,
      role: roleFromDb,
      profile,
    };
  }

  clearSandboxSession();
  return null;
}

export async function fetchShowcaseTournaments(): Promise<{
  tournaments: Tournament[];
  fromDatabase: boolean;
}> {
  try {
    const [tRes, gRes, cRes] = await Promise.all([
      supabase
        .from("tournaments")
        .select(
          "id, title, description, rules, format, custom_team_size, entry_fee, prize_pool, max_slots, starts_at, registration_closes_at, status, game_id, category_id"
        )
        .is("archived_at", null)
        .order("starts_at", { ascending: true })
        .limit(6),
      supabase.from("games").select("id, name, slug").eq("active", true),
      supabase.from("game_categories").select("id, name").eq("active", true),
    ]);

    if (!tRes.error && tRes.data && tRes.data.length > 0) {
      const games = gRes.data || [];
      const cats = cRes.data || [];
      const mapped: Tournament[] = tRes.data.map((t: Record<string, unknown>) => {
        const g = games.find((item) => item.id === t.game_id);
        const c = cats.find((item) => item.id === t.category_id);
        return {
          id: String(t.id),
          title: String(t.title),
          description: (t.description as string | null) ?? null,
          rules: (t.rules as string | null) ?? null,
          format: (t.format as TeamFormat) || "squad",
          custom_team_size: (t.custom_team_size as number | null) ?? null,
          entry_fee: Number(t.entry_fee ?? 0),
          prize_pool: Number(t.prize_pool ?? 0),
          max_slots: (t.max_slots as number | null) ?? null,
          starts_at: (t.starts_at as string | null) ?? null,
          registration_closes_at:
            (t.registration_closes_at as string | null) ?? null,
          status: (t.status as TournamentStatus) || "upcoming",
          game_id: (t.game_id as string) || undefined,
          category_id: (t.category_id as string | null) ?? null,
          game: g?.name || "Esports",
          game_slug: g?.slug || "free-fire",
          category: c?.name || "General",
        };
      });
      return { tournaments: mapped, fromDatabase: true };
    }
  } catch {
    // Fallback cleanly to preview showcase when unauthenticated RLS blocks anon reads
  }

  return {
    tournaments: [],
    fromDatabase: false,
  };
}

export async function fetchAllTournaments(
  mode: AuthMode
): Promise<{ tournaments: Tournament[]; error?: string }> {
  if (mode === "sandbox") {
    return { tournaments: getSandboxState().tournaments };
  }

  const [tournamentResult, gamesResult, categoriesResult] = await Promise.all([
    supabase
      .from("tournaments")
      .select("*")
      .is("archived_at", null)
      .order("starts_at", { ascending: true }),
    supabase.from("games").select("id, name, slug").eq("active", true),
    supabase.from("game_categories").select("id, name").eq("active", true),
  ]);

  if (
    tournamentResult.error ||
    gamesResult.error ||
    categoriesResult.error
  ) {
    return {
      tournaments: [],
      error:
        tournamentResult.error?.message ||
        gamesResult.error?.message ||
        categoriesResult.error?.message ||
        "Unable to load tournaments from Supabase.",
    };
  }

  const games = gamesResult.data || [];
  const categories = categoriesResult.data || [];

  const tournaments: Tournament[] = (tournamentResult.data || []).map(
    (t: Record<string, unknown>) => {
      const game = games.find((g) => g.id === t.game_id);
      const category = categories.find((c) => c.id === t.category_id);
      return {
        id: String(t.id),
        title: String(t.title),
        description: (t.description as string | null) ?? null,
        rules: (t.rules as string | null) ?? null,
        format: (t.format as TeamFormat) || "squad",
        custom_team_size: (t.custom_team_size as number | null) ?? null,
        entry_fee: Number(t.entry_fee ?? 0),
        prize_pool: Number(t.prize_pool ?? 0),
        max_slots: (t.max_slots as number | null) ?? null,
        starts_at: (t.starts_at as string | null) ?? null,
        registration_closes_at:
          (t.registration_closes_at as string | null) ?? null,
        status: (t.status as TournamentStatus) || "upcoming",
        game_id: (t.game_id as string) || undefined,
        category_id: (t.category_id as string | null) ?? null,
        game: game?.name || "Unknown Game",
        game_slug: game?.slug || "",
        category: category?.name || "General",
        room_id: (t.room_id as string | null) ?? null,
        room_password: (t.room_password as string | null) ?? null,
        room_instructions: (t.room_instructions as string | null) ?? null,
        room_released_at: (t.room_released_at as string | null) ?? null,
        is_giveaway: Number(t.entry_fee ?? 0) === 0,
      };
    }
  );

  return { tournaments };
}

export async function fetchTournamentById(
  id: string,
  mode: AuthMode
): Promise<{ tournament: Tournament | null; error?: string }> {
  if (mode === "sandbox") {
    const found =
      getSandboxState().tournaments.find((t) => t.id === id) || null;
    return {
      tournament: found,
      error: found ? undefined : "Tournament not found.",
    };
  }

  const { data, error } = await supabase
    .from("tournaments")
    .select("*")
    .eq("id", id)
    .is("archived_at", null)
    .single();

  if (error || !data) {
    return { tournament: null, error: "Tournament not found." };
  }

  const [gameRes, catRes] = await Promise.all([
    supabase.from("games").select("*").eq("id", data.game_id).maybeSingle(),
    data.category_id
      ? supabase
          .from("game_categories")
          .select("*")
          .eq("id", data.category_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    tournament: {
      id: data.id,
      title: data.title,
      description: data.description ?? null,
      rules: data.rules ?? null,
      format: data.format || "squad",
      custom_team_size: data.custom_team_size ?? null,
      entry_fee: Number(data.entry_fee ?? 0),
      prize_pool: Number(data.prize_pool ?? 0),
      max_slots: data.max_slots ?? null,
      starts_at: data.starts_at ?? null,
      registration_closes_at: data.registration_closes_at ?? null,
      status: data.status || "upcoming",
      game_id: data.game_id,
      category_id: data.category_id ?? null,
      game: gameRes.data?.name || "Game",
      game_slug: gameRes.data?.slug || "",
      category: catRes.data?.name || "General",
      room_id: data.room_id ?? null,
      room_password: data.room_password ?? null,
      room_instructions: data.room_instructions ?? null,
      room_released_at: data.room_released_at ?? null,
      is_giveaway: Number(data.entry_fee ?? 0) === 0,
    },
  };
}

export async function fetchPlayerRegistrations(
  ctx: AuthContext
): Promise<RegistrationRecord[]> {
  if (ctx.mode === "sandbox") {
    return getSandboxState().registrations.filter(
      (r) => r.player_id === ctx.userId
    );
  }

  const { data, error } = await supabase
    .from("registrations")
    .select("*")
    .eq("player_id", ctx.userId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    tournament_id: String(row.tournament_id),
    player_id: String(row.player_id || ctx.userId),
    team_name: String(row.team_name || "Solo Entry"),
    format: (row.format as TeamFormat) || "squad",
    members: [],
    status: (row.status as RegistrationRecord["status"]) || "pending",
    payment_status:
      (row.payment_status as RegistrationRecord["payment_status"]) ||
      "free",
    payment_method: (row.payment_method as PaymentMethod | undefined) || undefined,
    payer_upi: (row.payer_upi as string | undefined) || undefined,
    payment_reference: (row.payment_reference as string | undefined) || undefined,
    payment_proof_url: (row.payment_proof_url as string | undefined) || undefined,
    entry_fee: Number(row.entry_fee ?? 0),
    created_at: String(row.created_at || new Date().toISOString()),
  }));
}

export async function fetchPaymentSettings(
  mode: AuthMode
): Promise<PaymentSettings> {
  if (mode === "sandbox") {
    return getSandboxState().paymentSettings || DEFAULT_PAYMENT_SETTINGS;
  }

  const { data, error } = await supabase
    .from("payment_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return DEFAULT_PAYMENT_SETTINGS;

  return {
    mode:
      data.mode === "gateway_pending" ? "gateway_pending" : "manual_upi",
    upi_id: String(data.upi_id || ""),
    payee_name: String(data.payee_name || "UNWRITTEN BATTLE"),
    qr_image_url: (data.qr_image_url as string | null) ?? null,
    instructions: String(
      data.instructions || DEFAULT_PAYMENT_SETTINGS.instructions
    ),
    gateway_provider:
      (data.gateway_provider as PaymentSettings["gateway_provider"]) || "none",
  };
}

export async function savePaymentSettings(
  mode: AuthMode,
  settings: PaymentSettings
): Promise<{ ok: boolean; message: string }> {
  if (mode === "sandbox") {
    const sb = getSandboxState();
    saveSandboxState({ ...sb, paymentSettings: settings });
    return { ok: true, message: "Payment settings updated in sandbox." };
  }

  const { error } = await supabase.from("payment_settings").upsert({
    id: 1,
    mode: settings.mode,
    upi_id: settings.upi_id.trim(),
    payee_name: settings.payee_name.trim() || "UNWRITTEN BATTLE",
    qr_image_url: settings.qr_image_url?.trim() || null,
    instructions: settings.instructions.trim(),
    gateway_provider: settings.gateway_provider,
    updated_at: new Date().toISOString(),
  });

  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "Payment settings saved to Supabase!" };
}

export async function submitTournamentRegistration(
  ctx: AuthContext,
  payload: {
    tournament: Tournament;
    teamName: string;
    members: RegistrationMember[];
    paymentMethod?: PaymentMethod;
    payerUpi?: string;
    paymentReference?: string;
    paymentProofUrl?: string;
  }
): Promise<{ ok: boolean; status?: string; message: string }> {
  const {
    tournament,
    teamName,
    members,
    paymentMethod = "upi",
    payerUpi,
    paymentReference,
    paymentProofUrl,
  } = payload;

  if (ctx.mode === "sandbox") {
    const state = getSandboxState();
    const alreadyRegistered = state.registrations.some(
      (r) =>
        r.tournament_id === tournament.id &&
        r.player_id === ctx.userId &&
        r.status !== "rejected"
    );
    if (alreadyRegistered) {
      return {
        ok: false,
        message: "You already have an active registration for this tournament.",
      };
    }

    const isPaid = Number(tournament.entry_fee) > 0;
    const isFull =
      tournament.max_slots !== null &&
      (tournament.registered_count ?? 0) >= tournament.max_slots;

    const regStatus: RegistrationRecord["status"] = isFull
      ? "waitlisted"
      : "pending";

    const newReg: RegistrationRecord = {
      id: `reg-${Date.now()}`,
      tournament_id: tournament.id,
      tournament_title: tournament.title,
      game: tournament.game,
      player_id: ctx.userId,
      player_username: ctx.username,
      team_name: teamName,
      format: tournament.format,
      members,
      status: regStatus,
      payment_status: isPaid ? "pending_verification" : "free",
      payment_method: isPaid ? paymentMethod : undefined,
      payer_upi: payerUpi,
      payment_reference: paymentReference,
      payment_proof_url: paymentProofUrl,
      entry_fee: Number(tournament.entry_fee),
      created_at: new Date().toISOString(),
    };

    const nextTournaments = state.tournaments.map((t) =>
      t.id === tournament.id
        ? { ...t, registered_count: (t.registered_count ?? 0) + 1 }
        : t
    );

    const nextNotifications: NotificationItem[] = [
      {
        id: `notif-${Date.now()}-p`,
        target_role: "player",
        target_user_id: ctx.userId,
        title: "Registration Submitted",
        message: `Your entry for ${tournament.title} is ${regStatus.toUpperCase()}.`,
        category: "registration",
        read: false,
        created_at: new Date().toISOString(),
      },
      {
        id: `notif-${Date.now()}-o`,
        target_role: "organizer",
        title: "New Registration Review",
        message: `${teamName} registered for ${tournament.title}.`,
        category: "registration",
        read: false,
        created_at: new Date().toISOString(),
      },
      ...state.notifications,
    ];

    saveSandboxState({
      ...state,
      tournaments: nextTournaments,
      registrations: [newReg, ...state.registrations],
      notifications: nextNotifications,
    });

    return {
      ok: true,
      status: regStatus,
      message:
        regStatus === "waitlisted"
          ? "Tournament slots are full — added to the waiting list."
          : isPaid
            ? "Registration & payment reference submitted for Organizer verification!"
            : "Registration submitted! Pending Organizer approval.",
    };
  }

  // Real Supabase flow: preserve existing `register_squad` RPC when squad + free
  if (tournament.format === "squad" && Number(tournament.entry_fee) === 0) {
    const { data, error } = await supabase.rpc("register_squad", {
      p_tournament_id: tournament.id,
      p_team_name: teamName,
      p_members: members.map((m) => ({
        in_game_name: m.in_game_name,
        game_uid: m.game_uid,
      })),
    });

    if (!error) {
      const status = data?.status || "pending";
      return {
        ok: true,
        status,
        message:
          status === "waitlisted"
            ? "Your squad has been added to the waiting list."
            : "Your squad has been registered successfully!",
      };
    }

    // If RPC fails because it's missing or custom format, fall through to direct insert attempt
    if (!error.message.includes("register_squad")) {
      return { ok: false, message: error.message };
    }
  }

  const { data: regInsert, error: regErr } = await supabase
    .from("registrations")
    .insert({
      tournament_id: tournament.id,
      player_id: ctx.userId,
      team_name: teamName,
      format: tournament.format,
      status: "pending",
      payment_status:
        Number(tournament.entry_fee) > 0 ? "pending_verification" : "free",
      payment_method: Number(tournament.entry_fee) > 0 ? paymentMethod : null,
      payer_upi: payerUpi || null,
      payment_reference: paymentReference || null,
      payment_proof_url: paymentProofUrl || null,
      entry_fee: Number(tournament.entry_fee),
    })
    .select("id")
    .single();

  if (regErr || !regInsert) {
    return {
      ok: false,
      message:
        regErr?.message ||
        "Registration failed. Run the SQL migration in supabase/migrations/001_unwritten_battle_schema.sql if extended columns are missing.",
    };
  }

  if (members.length > 0) {
    await supabase.from("registration_members").insert(
      members.map((m, idx) => ({
        registration_id: regInsert.id,
        in_game_name: m.in_game_name,
        game_uid: m.game_uid,
        is_leader: idx === 0,
      }))
    );
  }

  if (Number(tournament.entry_fee) > 0) {
    await supabase.from("payment_records").insert({
      registration_id: regInsert.id,
      tournament_id: tournament.id,
      player_id: ctx.userId,
      amount: Number(tournament.entry_fee),
      payment_mode: "manual_upi",
      payment_method: paymentMethod,
      payer_upi: payerUpi || null,
      transaction_ref: paymentReference || null,
      proof_url: paymentProofUrl || null,
      status: "pending_verification",
    });
  }

  return {
    ok: true,
    status: "pending",
    message: "Registration submitted! Pending Organizer verification.",
  };
}

export function buildLeaderboardFromData(
  profiles: PlayerProfile[],
  results: MatchResult[],
  gameFilter: "All" | "Free Fire" | "BGMI",
  seasonFilter: string
): LeaderboardEntry[] {
  const playerMap = new Map<string, LeaderboardEntry>();

  for (const p of profiles.filter((pr) => pr.role === "player")) {
    playerMap.set(p.id, {
      rank: 0,
      player_id: p.id,
      username: p.username,
      team_name: p.in_game_name,
      game: "All",
      season: seasonFilter,
      points: p.total_wins * 50 + p.total_kills * 2,
      wins: p.total_wins,
      kills: p.total_kills,
      earnings: p.total_earnings,
    });
  }

  for (const r of results) {
    if (gameFilter !== "All" && r.game !== gameFilter) continue;
    const key = r.player_id || `team:${r.team_name.toLowerCase()}`;
    const existing = playerMap.get(key) || {
      rank: 0,
      player_id: key,
      username: r.team_name,
      team_name: r.team_name,
      game: r.game as "Free Fire" | "BGMI",
      season: seasonFilter,
      points: 0,
      wins: 0,
      kills: 0,
      earnings: 0,
    };
    existing.points += r.points;
    existing.kills += r.kills;
    if (r.placement === 1) existing.wins += 1;
    existing.earnings += r.prize_won;
    existing.game = r.game as "Free Fire" | "BGMI";
    playerMap.set(key, existing);
  }

  return Array.from(playerMap.values())
    .filter((entry) => gameFilter === "All" || entry.game === gameFilter || entry.points > 0)
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.kills - a.kills)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

export function createUniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getWhatsAppSupportUrl(topic = "General Support") {
  const text = encodeURIComponent(
    `Hello UNWRITTEN BATTLE Support, I need assistance regarding: ${topic}`
  );
  return `https://wa.me/917853086068?text=${text}`;
}
