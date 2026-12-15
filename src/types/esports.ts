export type UserRole = "owner" | "organizer" | "player";

export type GameSlug = "free-fire" | "bgmi";

export type TournamentStatus =
  | "upcoming"
  | "registration_open"
  | "registration_closed"
  | "ready"
  | "live"
  | "completed"
  | "cancelled";

export type TeamFormat = "solo" | "duo" | "squad" | "custom";

export type RegistrationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "waitlisted";

export type PaymentStatus =
  | "free"
  | "pending_verification"
  | "verified"
  | "rejected";

export type PayoutStatus = "pending" | "processing" | "paid";

export type PaymentMethod = "upi" | "qr" | "manual";

export interface PaymentSettings {
  mode: "manual_upi" | "gateway_pending";
  upi_id: string;
  payee_name: string;
  qr_image_url: string | null;
  instructions: string;
  gateway_provider: "none" | "razorpay" | "cashfree" | "phonepe";
}

export interface GameCategorySpec {
  name: string;
  slug: string;
  description: string;
}

export const FREE_FIRE_CATEGORIES: GameCategorySpec[] = [
  { name: "Full Map", slug: "full-map", description: "48-player classic Bermuda / Purgatory battle royale." },
  { name: "Clash Squad Body", slug: "clash-squad-body", description: "4v4 Clash Squad with standard body & tactical gunplay." },
  { name: "Clash Squad Head", slug: "clash-squad-head", description: "4v4 Clash Squad headshot-only competitive format." },
  { name: "Lone Wolf Body", slug: "lone-wolf-body", description: "1v1 / 2v2 fast-paced Iron Cage body duel." },
  { name: "Lone Wolf Head", slug: "lone-wolf-head", description: "1v1 / 2v2 headshot precision Iron Cage showdown." },
];

export const BGMI_CATEGORIES: GameCategorySpec[] = [
  { name: "Livik", slug: "livik", description: "Fast 15-minute 52-player tactical battle royale." },
  { name: "TDM", slug: "tdm", description: "4v4 Warehouse Team Deathmatch elimination race." },
  { name: "Gun Game", slug: "gun-game", description: "Weapon progression arena match to final pan kill." },
];

export interface Tournament {
  id: string;
  title: string;
  description: string | null;
  rules: string | null;
  format: TeamFormat;
  custom_team_size?: number | null;
  entry_fee: number;
  prize_pool: number;
  max_slots: number | null;
  registered_count?: number;
  starts_at: string | null;
  registration_closes_at: string | null;
  status: TournamentStatus;
  game_id?: string;
  category_id?: string | null;
  game: string;
  game_slug: GameSlug | string;
  category: string;
  room_id?: string | null;
  room_password?: string | null;
  room_instructions?: string | null;
  room_released_at?: string | null;
  assigned_organizer_id?: string | null;
  assigned_organizer_name?: string | null;
  is_giveaway?: boolean;
}

export interface PlayerProfile {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: "active" | "suspended";
  free_fire_uid?: string;
  bgmi_uid?: string;
  in_game_name?: string;
  phone?: string;
  payout_upi?: string;
  referral_code: string;
  referred_by?: string | null;
  referral_count: number;
  matches_played: number;
  total_wins: number;
  total_kills: number;
  total_earnings: number;
  created_at: string;
}

export interface RegistrationMember {
  in_game_name: string;
  game_uid: string;
  is_leader?: boolean;
}

export interface RegistrationRecord {
  id: string;
  tournament_id: string;
  tournament_title?: string;
  game?: string;
  player_id: string;
  player_username?: string;
  team_name: string;
  format: TeamFormat;
  members: RegistrationMember[];
  status: RegistrationStatus;
  payment_status: PaymentStatus;
  payment_method?: PaymentMethod;
  payer_upi?: string;
  payment_reference?: string;
  payment_proof_url?: string;
  entry_fee: number;
  created_at: string;
  reviewed_by?: string | null;
  review_note?: string | null;
}

export interface MatchResult {
  id: string;
  tournament_id: string;
  tournament_title: string;
  game: string;
  category: string;
  team_name: string;
  player_id?: string;
  placement: number;
  kills: number;
  points: number;
  prize_won: number;
  payout_status: PayoutStatus;
  screenshot_url?: string | null;
  verified_by_owner: boolean;
  submitted_at: string;
}

export interface NotificationItem {
  id: string;
  target_role: UserRole | "all";
  target_user_id?: string | null;
  title: string;
  message: string;
  category: "registration" | "room" | "result" | "cancellation" | "assignment" | "payment" | "system";
  read: boolean;
  created_at: string;
}

export interface CancellationRequest {
  id: string;
  tournament_id: string;
  tournament_title: string;
  organizer_id: string;
  organizer_name: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface LeaderboardEntry {
  rank: number;
  player_id: string;
  username: string;
  team_name?: string;
  game: "Free Fire" | "BGMI" | "All";
  season: string;
  points: number;
  wins: number;
  kills: number;
  earnings: number;
}
