-- ============================================================================
-- UNWRITTEN BATTLE — Complete Shared PostgreSQL / Supabase Schema & RLS
-- Supports Web (Next.js) & Android (React Native) via one shared database.
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

-- 1. PROFILES (Owner / Organizer / Player separation)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('owner', 'organizer', 'player')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  in_game_name TEXT,
  free_fire_uid TEXT,
  bgmi_uid TEXT,
  phone TEXT,
  referral_code TEXT,
  referred_by TEXT,
  referral_count INTEGER NOT NULL DEFAULT 0,
  matches_played INTEGER NOT NULL DEFAULT 0,
  total_wins INTEGER NOT NULL DEFAULT 0,
  total_kills INTEGER NOT NULL DEFAULT 0,
  total_earnings NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'player';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS in_game_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS free_fire_uid TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bgmi_uid TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS payout_upi TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_code TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS matches_played INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS total_wins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS total_kills INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS total_earnings NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Auto-create profile row whenever a user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, email, role, status, referral_code, referred_by)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    NEW.email,
    'player',
    'active',
    'UB' || UPPER(SUBSTRING(REPLACE(NEW.id::TEXT, '-', '') FROM 1 FOR 6)),
    NULLIF(NEW.raw_user_meta_data->>'referred_by', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. GAMES & GAME CATEGORIES
CREATE TABLE IF NOT EXISTS public.games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.game_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE(game_id, slug)
);

INSERT INTO public.games (name, slug, active)
VALUES
  ('Free Fire', 'free-fire', TRUE),
  ('BGMI', 'bgmi', TRUE)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.game_categories (game_id, name, slug, active)
SELECT g.id, c.name, c.slug, TRUE
FROM public.games g
JOIN (VALUES
  ('free-fire', 'Full Map', 'full-map'),
  ('free-fire', 'Clash Squad Body', 'clash-squad-body'),
  ('free-fire', 'Clash Squad Head', 'clash-squad-head'),
  ('free-fire', 'Lone Wolf Body', 'lone-wolf-body'),
  ('free-fire', 'Lone Wolf Head', 'lone-wolf-head'),
  ('bgmi', 'Livik', 'livik'),
  ('bgmi', 'TDM', 'tdm'),
  ('bgmi', 'Gun Game', 'gun-game')
) AS c(game_slug, name, slug) ON g.slug = c.game_slug
ON CONFLICT (game_id, slug) DO NOTHING;

-- 3. TOURNAMENTS (Extended columns for Room Info & Custom formats)
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS rules TEXT;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS custom_team_size INTEGER;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS room_id TEXT;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS room_password TEXT;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS room_instructions TEXT;
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS room_released_at TIMESTAMPTZ;

-- 4. REGISTRATIONS & MEMBERS (Solo / Duo / Squad / Custom + Manual Payment)
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS player_id UUID REFERENCES public.profiles(id);
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS format TEXT DEFAULT 'squad';
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'free';
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'upi';
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS payer_upi TEXT;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS payment_reference TEXT;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS payment_proof_url TEXT;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS entry_fee NUMERIC(10,2) DEFAULT 0;
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS review_note TEXT;

-- Ensure existing check constraints on registrations support all app formats & payment statuses
ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_payment_status_check;
ALTER TABLE public.registrations ADD CONSTRAINT registrations_payment_status_check
  CHECK (payment_status IN ('free', 'not_required', 'unpaid', 'pending', 'pending_verification', 'paid', 'verified', 'rejected', 'failed'));

ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_status_check;
ALTER TABLE public.registrations ADD CONSTRAINT registrations_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'waitlisted', 'cancelled'));

ALTER TABLE public.registrations DROP CONSTRAINT IF EXISTS registrations_format_check;
ALTER TABLE public.registrations ADD CONSTRAINT registrations_format_check
  CHECK (format IN ('solo', 'duo', 'squad', 'custom'));

CREATE TABLE IF NOT EXISTS public.registration_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  in_game_name TEXT NOT NULL,
  game_uid TEXT NOT NULL,
  is_leader BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.organizer_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  organizer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(tournament_id, organizer_id)
);

-- 5. MATCH RESULTS & PRIZE PAYOUT TRACKING
CREATE TABLE IF NOT EXISTS public.match_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  registration_id UUID REFERENCES public.registrations(id) ON DELETE SET NULL,
  player_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  team_name TEXT NOT NULL,
  placement INTEGER NOT NULL,
  kills INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  prize_won NUMERIC(10,2) NOT NULL DEFAULT 0,
  payout_status TEXT NOT NULL DEFAULT 'pending' CHECK (payout_status IN ('pending', 'processing', 'paid')),
  screenshot_url TEXT,
  verified_by_owner BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_by UUID REFERENCES public.profiles(id),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. NOTIFICATIONS & CANCELLATION REQUESTS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_role TEXT NOT NULL CHECK (target_role IN ('owner', 'organizer', 'player', 'all')),
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cancellation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  organizer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6B. PAYMENT SETTINGS & PAYMENT RECORDS (Manual UPI Active + Gateway Ready)
CREATE TABLE IF NOT EXISTS public.payment_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  mode TEXT NOT NULL DEFAULT 'manual_upi' CHECK (mode IN ('manual_upi', 'gateway_pending')),
  upi_id TEXT NOT NULL DEFAULT '',
  payee_name TEXT NOT NULL DEFAULT 'UNWRITTEN BATTLE',
  qr_image_url TEXT,
  instructions TEXT NOT NULL DEFAULT 'Pay the exact entry fee via UPI and submit your 12-digit UTR / Transaction ID below.',
  gateway_provider TEXT NOT NULL DEFAULT 'none' CHECK (gateway_provider IN ('none', 'razorpay', 'cashfree', 'phonepe')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.payment_settings (id, mode, upi_id, payee_name)
VALUES (1, 'manual_upi', '', 'UNWRITTEN BATTLE')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID REFERENCES public.registrations(id) ON DELETE CASCADE,
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_mode TEXT NOT NULL DEFAULT 'manual_upi',
  payment_method TEXT NOT NULL DEFAULT 'upi',
  payer_upi TEXT,
  transaction_ref TEXT,
  proof_url TEXT,
  gateway_provider TEXT NOT NULL DEFAULT 'none',
  gateway_order_id TEXT,
  gateway_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (status IN ('free', 'pending_verification', 'verified', 'rejected')),
  verified_by UUID REFERENCES public.profiles(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. TABLE GRANTS + ROW LEVEL SECURITY (Strict Owner / Organizer / Player Separation)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.games, public.game_categories TO anon, authenticated;
GRANT ALL ON public.games, public.game_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.tournaments,
  public.organizer_assignments,
  public.registrations,
  public.registration_members,
  public.match_results,
  public.notifications,
  public.cancellation_requests,
  public.payment_settings,
  public.payment_records
TO authenticated;

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cancellation_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

-- Games & Categories
DROP POLICY IF EXISTS "Anyone reads active games" ON public.games;
CREATE POLICY "Anyone reads active games" ON public.games
  FOR SELECT USING (active = TRUE OR public.current_user_role() = 'owner');

DROP POLICY IF EXISTS "Owner manages games" ON public.games;
CREATE POLICY "Owner manages games" ON public.games
  FOR ALL USING (public.current_user_role() = 'owner');

DROP POLICY IF EXISTS "Anyone reads active categories" ON public.game_categories;
CREATE POLICY "Anyone reads active categories" ON public.game_categories
  FOR SELECT USING (active = TRUE OR public.current_user_role() = 'owner');

DROP POLICY IF EXISTS "Owner manages categories" ON public.game_categories;
CREATE POLICY "Owner manages categories" ON public.game_categories
  FOR ALL USING (public.current_user_role() = 'owner');

-- Profiles
DROP POLICY IF EXISTS "Read own or owner all profiles" ON public.profiles;
CREATE POLICY "Read own or owner all profiles" ON public.profiles
  FOR SELECT USING (
    auth.uid() = id
    OR public.current_user_role() IN ('owner', 'organizer')
  );

DROP POLICY IF EXISTS "Insert own profile" ON public.profiles;
CREATE POLICY "Insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id AND role = 'player');

DROP POLICY IF EXISTS "Users update own non-role fields" ON public.profiles;
CREATE POLICY "Users update own non-role fields" ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = public.current_user_role());

DROP POLICY IF EXISTS "Owner updates any profile" ON public.profiles;
CREATE POLICY "Owner updates any profile" ON public.profiles
  FOR ALL USING (public.current_user_role() = 'owner');

-- Tournaments
DROP POLICY IF EXISTS "Authenticated users read tournaments" ON public.tournaments;
CREATE POLICY "Authenticated users read tournaments" ON public.tournaments
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "Organizers update assigned tournaments" ON public.tournaments;
CREATE POLICY "Organizers update assigned tournaments" ON public.tournaments
  FOR UPDATE USING (
    public.current_user_role() = 'organizer'
    AND EXISTS (
      SELECT 1 FROM public.organizer_assignments oa
      WHERE oa.tournament_id = tournaments.id AND oa.organizer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Owner manages tournaments" ON public.tournaments;
CREATE POLICY "Owner manages tournaments" ON public.tournaments
  FOR ALL USING (public.current_user_role() = 'owner');

-- Organizer Assignments
DROP POLICY IF EXISTS "Read own assignments or owner all" ON public.organizer_assignments;
CREATE POLICY "Read own assignments or owner all" ON public.organizer_assignments
  FOR SELECT USING (
    organizer_id = auth.uid()
    OR public.current_user_role() = 'owner'
  );

DROP POLICY IF EXISTS "Owner manages assignments" ON public.organizer_assignments;
CREATE POLICY "Owner manages assignments" ON public.organizer_assignments
  FOR ALL USING (public.current_user_role() = 'owner');

-- Registrations & Members
DROP POLICY IF EXISTS "Players read own registrations" ON public.registrations;
CREATE POLICY "Players read own registrations" ON public.registrations
  FOR SELECT USING (
    player_id = auth.uid()
    OR public.current_user_role() = 'owner'
    OR (
      public.current_user_role() = 'organizer'
      AND EXISTS (
        SELECT 1 FROM public.organizer_assignments oa
        WHERE oa.tournament_id = registrations.tournament_id AND oa.organizer_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Players create own registration" ON public.registrations;
CREATE POLICY "Players create own registration" ON public.registrations
  FOR INSERT WITH CHECK (player_id = auth.uid());

DROP POLICY IF EXISTS "Organizer or Owner updates registrations" ON public.registrations;
CREATE POLICY "Organizer or Owner updates registrations" ON public.registrations
  FOR UPDATE USING (
    public.current_user_role() = 'owner'
    OR (
      public.current_user_role() = 'organizer'
      AND EXISTS (
        SELECT 1 FROM public.organizer_assignments oa
        WHERE oa.tournament_id = registrations.tournament_id AND oa.organizer_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Owner deletes registrations" ON public.registrations;
CREATE POLICY "Owner deletes registrations" ON public.registrations
  FOR DELETE USING (public.current_user_role() = 'owner');

DROP POLICY IF EXISTS "Read registration members" ON public.registration_members;
CREATE POLICY "Read registration members" ON public.registration_members
  FOR SELECT USING (
    public.current_user_role() IN ('owner', 'organizer')
    OR EXISTS (
      SELECT 1 FROM public.registrations r
      WHERE r.id = registration_id AND r.player_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Players insert own registration members" ON public.registration_members;
CREATE POLICY "Players insert own registration members" ON public.registration_members
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.registrations r
      WHERE r.id = registration_id AND r.player_id = auth.uid()
    )
  );

-- Match Results
DROP POLICY IF EXISTS "Authenticated read results" ON public.match_results;
CREATE POLICY "Authenticated read results" ON public.match_results
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "Organizer submits results for assigned tournaments" ON public.match_results;
CREATE POLICY "Organizer submits results for assigned tournaments" ON public.match_results
  FOR INSERT WITH CHECK (
    public.current_user_role() = 'owner'
    OR (
      public.current_user_role() = 'organizer'
      AND EXISTS (
        SELECT 1 FROM public.organizer_assignments oa
        WHERE oa.tournament_id = match_results.tournament_id AND oa.organizer_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Owner manages all results" ON public.match_results;
CREATE POLICY "Owner manages all results" ON public.match_results
  FOR ALL USING (public.current_user_role() = 'owner');

-- Notifications
DROP POLICY IF EXISTS "Users read matching notifications" ON public.notifications;
CREATE POLICY "Users read matching notifications" ON public.notifications
  FOR SELECT USING (
    target_user_id = auth.uid()
    OR target_role = 'all'
    OR target_role = public.current_user_role()
    OR public.current_user_role() = 'owner'
  );

DROP POLICY IF EXISTS "Authorized create notifications" ON public.notifications;
CREATE POLICY "Authorized create notifications" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read" ON public.notifications
  FOR UPDATE USING (
    target_user_id = auth.uid()
    OR target_role = public.current_user_role()
    OR public.current_user_role() = 'owner'
  );

-- Cancellation Requests
DROP POLICY IF EXISTS "Organizers read own and Owner reads all cancellations" ON public.cancellation_requests;
CREATE POLICY "Organizers read own and Owner reads all cancellations" ON public.cancellation_requests
  FOR SELECT USING (
    organizer_id = auth.uid()
    OR public.current_user_role() = 'owner'
  );

DROP POLICY IF EXISTS "Organizers create cancellation requests" ON public.cancellation_requests;
CREATE POLICY "Organizers create cancellation requests" ON public.cancellation_requests
  FOR INSERT WITH CHECK (
    organizer_id = auth.uid()
    AND public.current_user_role() IN ('organizer', 'owner')
  );

DROP POLICY IF EXISTS "Owner resolves cancellation requests" ON public.cancellation_requests;
CREATE POLICY "Owner resolves cancellation requests" ON public.cancellation_requests
  FOR UPDATE USING (public.current_user_role() = 'owner');

-- Payment Settings & Payment Records
DROP POLICY IF EXISTS "Authenticated read payment settings" ON public.payment_settings;
CREATE POLICY "Authenticated read payment settings" ON public.payment_settings
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "Owner manages payment settings" ON public.payment_settings;
CREATE POLICY "Owner manages payment settings" ON public.payment_settings
  FOR ALL USING (public.current_user_role() = 'owner');

DROP POLICY IF EXISTS "Read own or staff payment records" ON public.payment_records;
CREATE POLICY "Read own or staff payment records" ON public.payment_records
  FOR SELECT USING (
    player_id = auth.uid()
    OR public.current_user_role() = 'owner'
    OR (
      public.current_user_role() = 'organizer'
      AND EXISTS (
        SELECT 1 FROM public.organizer_assignments oa
        WHERE oa.tournament_id = payment_records.tournament_id AND oa.organizer_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Players insert own payment record" ON public.payment_records;
CREATE POLICY "Players insert own payment record" ON public.payment_records
  FOR INSERT WITH CHECK (player_id = auth.uid());

DROP POLICY IF EXISTS "Organizer or Owner updates payment records" ON public.payment_records;
CREATE POLICY "Organizer or Owner updates payment records" ON public.payment_records
  FOR UPDATE USING (
    public.current_user_role() = 'owner'
    OR (
      public.current_user_role() = 'organizer'
      AND EXISTS (
        SELECT 1 FROM public.organizer_assignments oa
        WHERE oa.tournament_id = payment_records.tournament_id AND oa.organizer_id = auth.uid()
      )
    )
  );
