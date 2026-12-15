# UNWRITTEN BATTLE

Esports Tournament Management Platform for **Free Fire** and **BGMI**, built with **Next.js**, **React**, **TypeScript**, **Tailwind CSS**, and **Supabase** (shared backend ready for Web and planned React Native Android app).

## Control Panels & Routes

| Route | Experience | Access |
| --- | --- | --- |
| `/` | Public Landing Page, Game & Category Showcase, Panel Links | Public |
| `/login` | Role-aware Sign In + Local Interactive Sandbox | Public |
| `/register` | Player Sign Up (Password + Optional Email OTP + Referral Code) | Public |
| `/dashboard` | Player Panel (Free Fire, BGMI, Matches, Room Info, Leaderboard, Profile, Notifications) | Authenticated (`player` / `organizer` / `owner`) |
| `/tournament/[id]` | Tournament Details, Rules, Room Credentials (approved players), Results | Authenticated |
| `/tournament/[id]/register` | Solo, Duo, Squad & Custom Registration + Manual Payment Ref | Authenticated |
| `/organizer` | Organizer Panel (Assigned Tournaments, Registrations, Room Release, Results, Cancellations) | `organizer` / `owner` |
| `/owner` | Owner Panel (Platform Overview, Tournament CRUD, Organizers, Players, Payments, Prizes, CSV Reports) | `owner` only |

## Run Locally

```powershell
cd C:\Users\ganga\unwritten-battle
npm.cmd run dev
```

Open **http://localhost:3000**.

## Database Setup (Supabase)

1. Run [001_unwritten_battle_schema.sql](supabase/migrations/001_unwritten_battle_schema.sql) in **Supabase Dashboard → SQL Editor**.
2. Promote your Owner user in `public.profiles` (`role = 'owner'`).
3. Sign in at `/login` to access `/owner`.

## Scripts

- `npm.cmd run dev` — Start development server
- `npm.cmd run build` — Production build
- `npm.cmd run lint` — Run ESLint
