"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { TournamentCard } from "@/components/TournamentCard";
import {
  CrosshairIcon,
  CrownIcon,
  FlameIcon,
  MessageIcon,
  ShieldIcon,
  TrophyIcon,
  UsersIcon,
} from "@/components/Icons";
import {
  fetchShowcaseTournaments,
  getWhatsAppSupportUrl,
} from "@/lib/esports-store";
import {
  BGMI_CATEGORIES,
  FREE_FIRE_CATEGORIES,
  type Tournament,
} from "@/types/esports";

export default function HomePage() {
  const [selectedGame, setSelectedGame] = useState<"all" | "free-fire" | "bgmi">("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [fromDb, setFromDb] = useState(false);

  useEffect(() => {
    fetchShowcaseTournaments().then((res) => {
      setTournaments(res.tournaments);
      setFromDb(res.fromDatabase);
    });
  }, []);

  const visibleTournaments = tournaments.filter((t) => {
    if (selectedGame !== "all" && t.game_slug !== selectedGame) return false;
    if (selectedCategory !== "all" && t.category !== selectedCategory) return false;
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col">
      {/* TOP NAVIGATION */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#06060b]/85 border-b border-purple-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <BrandLogo size="md" subtitle="Esports Arena" />

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-gray-300">
            <a href="#games" className="hover:text-amber-400 transition">
              Games & Modes
            </a>
            <a href="#tournaments" className="hover:text-amber-400 transition">
              Tournaments
            </a>
            <a href="#panels" className="hover:text-amber-400 transition">
              Control Panels
            </a>
            <a href="#architecture" className="hover:text-amber-400 transition">
              Web & Android
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl border border-purple-500/40 text-purple-200 hover:bg-purple-600/20 text-sm font-bold transition"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-amber-500 hover:brightness-110 text-white text-sm font-bold shadow-lg shadow-purple-900/40 transition"
            >
              Join Battle
            </Link>
          </div>
        </div>
      </header>

      {/* HERO BANNER */}
      <section className="relative overflow-hidden border-b border-purple-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 md:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-600/20 border border-purple-500/40 text-purple-200 text-xs font-bold tracking-widest uppercase">
              <TrophyIcon className="w-4 h-4 text-amber-400" />
              Free Fire & BGMI Tournament Ecosystem
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05]">
              <span className="text-white">UNWRITTEN</span>{" "}
              <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-400 bg-clip-text text-transparent">
                BATTLE
              </span>
            </h1>

            <p className="text-gray-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              Enter competitive Free Fire and BGMI lobbies built for serious squads,
              solo grinders, organizers, and tournament owners. Register squads, verify
              entries, unlock private room credentials, climb seasonal leaderboards, and
              track prizes in one unified platform.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/register"
                className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-amber-500 text-white font-bold shadow-xl shadow-purple-900/40 transition"
              >
                Create Player Account
              </Link>
              <Link
                href="/login"
                className="px-6 py-3.5 rounded-xl bg-[#141425] hover:bg-[#1c1c34] border border-purple-400/40 text-purple-200 font-bold transition"
              >
                Sign In →
              </Link>
              <a
                href={getWhatsAppSupportUrl("Tournament Inquiry")}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-300 font-bold transition"
              >
                <MessageIcon className="w-4 h-4" />
                WhatsApp Support
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg">
              <div className="bg-[#10101b] border border-purple-500/20 rounded-xl p-3.5">
                <p className="text-2xl font-black text-amber-400">2</p>
                <p className="text-xs text-gray-400 mt-0.5">Esports Titles</p>
              </div>
              <div className="bg-[#10101b] border border-purple-500/20 rounded-xl p-3.5">
                <p className="text-2xl font-black text-purple-400">8</p>
                <p className="text-xs text-gray-400 mt-0.5">Match Modes</p>
              </div>
              <div className="bg-[#10101b] border border-purple-500/20 rounded-xl p-3.5">
                <p className="text-2xl font-black text-white">3</p>
                <p className="text-xs text-gray-400 mt-0.5">Control Panels</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="relative w-full max-w-md">
              <div className="absolute -inset-4 bg-gradient-to-tr from-purple-600/35 via-fuchsia-600/20 to-amber-500/30 rounded-full blur-3xl opacity-80" />
              <div className="relative esports-card rounded-3xl p-6 text-center border border-purple-500/40">
                <Image
                  src="/logo.webp"
                  alt="UNWRITTEN BATTLE Emblem"
                  width={288}
                  height={288}
                  priority
                  className="w-64 h-64 sm:w-72 sm:h-72 mx-auto object-contain drop-shadow-[0_0_32px_rgba(168,85,247,0.45)]"
                />
                <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="text-gray-400 uppercase tracking-widest">
                    Platform Sync
                  </span>
                  <span className="text-emerald-400 font-bold">
                    {fromDb ? "Live Supabase Connected" : "Web + Android Ready"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* GAME SELECTION SYSTEM */}
      <section id="games" className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-amber-400 text-xs font-bold uppercase tracking-widest">
              Game Selection System
            </p>
            <h2 className="text-2xl sm:text-3xl font-black mt-1">
              Choose Your Battleground
            </h2>
          </div>
          <p className="text-sm text-gray-400">
            Click a game or category to filter tournament listings below.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* FREE FIRE */}
          <div
            className={`esports-card rounded-2xl p-6 transition cursor-pointer ${
              selectedGame === "free-fire"
                ? "border-amber-400 esports-glow-gold"
                : "hover:border-purple-400/60"
            }`}
            onClick={() => {
              setSelectedGame("free-fire");
              setSelectedCategory("all");
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
                  <FlameIcon className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white">Free Fire</h3>
                  <p className="text-xs text-gray-400">5 Competitive Categories</p>
                </div>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Select Game
              </span>
            </div>

            <div className="flex flex-wrap gap-2 mt-5">
              {FREE_FIRE_CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedGame("free-fire");
                    setSelectedCategory(cat.name);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                    selectedCategory === cat.name
                      ? "bg-amber-500 text-black border-amber-400"
                      : "bg-black/40 text-gray-200 border-white/10 hover:border-amber-400/50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* BGMI */}
          <div
            className={`esports-card rounded-2xl p-6 transition cursor-pointer ${
              selectedGame === "bgmi"
                ? "border-purple-400 esports-glow-purple"
                : "hover:border-purple-400/60"
            }`}
            onClick={() => {
              setSelectedGame("bgmi");
              setSelectedCategory("all");
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-center">
                  <CrosshairIcon className="w-6 h-6 text-purple-400" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white">BGMI</h3>
                  <p className="text-xs text-gray-400">3 Competitive Categories</p>
                </div>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                Select Game
              </span>
            </div>

            <div className="flex flex-wrap gap-2 mt-5">
              {BGMI_CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedGame("bgmi");
                    setSelectedCategory(cat.name);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                    selectedCategory === cat.name
                      ? "bg-purple-600 text-white border-purple-400"
                      : "bg-black/40 text-gray-200 border-white/10 hover:border-purple-400/50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TOURNAMENT LISTINGS */}
      <section id="tournaments" className="max-w-7xl mx-auto w-full px-4 sm:px-6 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-purple-400 text-xs font-bold uppercase tracking-widest">
              Active & Upcoming Lobbies
            </p>
            <h2 className="text-2xl sm:text-3xl font-black mt-1">
              Featured Tournaments
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "free-fire", "bgmi"] as const).map((g) => (
              <button
                key={g}
                onClick={() => {
                  setSelectedGame(g);
                  setSelectedCategory("all");
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase border transition ${
                  selectedGame === g
                    ? "bg-purple-600 text-white border-purple-400"
                    : "bg-[#11111e] text-gray-300 border-white/10 hover:border-purple-500/40"
                }`}
              >
                {g === "all" ? "All Games" : g === "free-fire" ? "Free Fire" : "BGMI"}
              </button>
            ))}
          </div>
        </div>

        {visibleTournaments.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-6">
            {visibleTournaments.map((t) => (
              <TournamentCard
                key={t.id}
                tournament={t}
                actionHref={`/tournament/${t.id}`}
                actionLabel="Inspect & Register"
              />
            ))}
          </div>
        ) : (
          <div className="esports-card rounded-2xl p-10 text-center text-gray-400">
            {tournaments.length === 0 ? (
              <span>
                No tournaments published yet. Sign in to the{" "}
                <Link href="/owner" className="text-amber-400 underline font-semibold">
                  Owner Panel
                </Link>{" "}
                to publish your first Free Fire or BGMI tournament.
              </span>
            ) : (
              <>
                No tournaments match this category filter yet.{" "}
                <button
                  onClick={() => {
                    setSelectedGame("all");
                    setSelectedCategory("all");
                  }}
                  className="text-amber-400 underline font-semibold ml-1"
                >
                  Reset filters
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* THREE SEPARATE CONTROL PANELS */}
      <section id="panels" className="bg-[#0b0b14] border-y border-purple-500/20 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-amber-400 text-xs font-bold uppercase tracking-widest">
              Role-Separated Architecture
            </p>
            <h2 className="text-3xl font-black mt-2">
              Three Dedicated Control Panels
            </h2>
            <p className="text-gray-400 text-sm mt-3">
              Strict permission separation between Players, Organizers, and the Platform
              Owner—all synchronized over one shared Supabase backend.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="esports-card rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center mb-4">
                  <UsersIcon className="w-6 h-6 text-purple-400" />
                </div>
                <h3 className="text-xl font-black text-white">Player Panel</h3>
                <p className="text-xs text-purple-300 font-semibold mt-1">
                  Tournament Participation
                </p>
                <ul className="mt-4 space-y-2 text-sm text-gray-300">
                  <li>• Browse Free Fire & BGMI lobbies</li>
                  <li>• Solo, Duo, Squad & Custom team registration</li>
                  <li>• Unlock Room ID & Password when approved</li>
                  <li>• Leaderboards, prize status & referral code</li>
                </ul>
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <Link
                  href="/login"
                  className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-center text-sm font-bold transition"
                >
                  Player Login (/login)
                </Link>
                <Link
                  href="/dashboard"
                  className="w-full py-2 rounded-xl border border-purple-500/30 text-purple-300 hover:bg-purple-600/15 text-center text-xs font-bold transition"
                >
                  Open Player Dashboard
                </Link>
              </div>
            </div>

            <div className="esports-card rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center mb-4">
                  <ShieldIcon className="w-6 h-6 text-sky-400" />
                </div>
                <h3 className="text-xl font-black text-white">Organizer Panel</h3>
                <p className="text-xs text-sky-300 font-semibold mt-1">
                  Assigned Match Operations
                </p>
                <ul className="mt-4 space-y-2 text-sm text-gray-300">
                  <li>• Access assigned tournaments only</li>
                  <li>• Verify registrations & manual payments</li>
                  <li>• Publish Room ID & Password to eligible teams</li>
                  <li>• Submit results & request cancellations</li>
                </ul>
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <Link
                  href="/organizer/login"
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-center text-sm font-bold transition"
                >
                  Organizer Login (/organizer/login)
                </Link>
                <Link
                  href="/organizer"
                  className="w-full py-2 rounded-xl border border-sky-500/30 text-sky-300 hover:bg-sky-600/15 text-center text-xs font-bold transition"
                >
                  Open Organizer Panel
                </Link>
              </div>
            </div>

            <div className="esports-card rounded-2xl p-6 flex flex-col justify-between border-amber-500/35">
              <div>
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mb-4">
                  <CrownIcon className="w-6 h-6 text-amber-400" />
                </div>
                <h3 className="text-xl font-black text-white">Owner Panel</h3>
                <p className="text-xs text-amber-300 font-semibold mt-1">
                  Complete Platform Authority
                </p>
                <ul className="mt-4 space-y-2 text-sm text-gray-300">
                  <li>• Create, edit, cancel & assign tournaments</li>
                  <li>• Approve or suspend Organizers & Players</li>
                  <li>• Verify payments, prize payouts & CSV reports</li>
                  <li>• Oversee & finalize match results</li>
                </ul>
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <Link
                  href="/owner/login"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-black text-center text-sm font-black transition"
                >
                  Owner Login (/owner/login)
                </Link>
                <Link
                  href="/owner"
                  className="w-full py-2 rounded-xl border border-amber-500/30 text-amber-300 hover:bg-amber-500/15 text-center text-xs font-bold transition"
                >
                  Open Owner Panel
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SHARED BACKEND & ANDROID ARCHITECTURE */}
      <section id="architecture" className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-14">
        <div className="esports-card rounded-3xl p-8 md:p-10 grid md:grid-cols-2 gap-8 items-center">
          <div>
            <p className="text-purple-400 text-xs font-bold uppercase tracking-widest">
              Shared Backend Ecosystem
            </p>
            <h2 className="text-2xl sm:text-3xl font-black mt-2">
              One Database for Web & Android
            </h2>
            <p className="text-gray-300 text-sm leading-relaxed mt-3">
              Built on Next.js, TypeScript, Tailwind CSS, and Supabase PostgreSQL so
              tournaments created by the Owner on the web appear instantly for Players,
              and registrations submitted from mobile or desktop flow directly into
              Organizer and Owner verification queues.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["Frontend", "Next.js 16 + React 19"],
              ["Database & Auth", "Supabase PostgreSQL"],
              ["Mobile Roadmap", "React Native (Shared API)"],
              ["Payment Mode", "Manual Verification Ready"],
            ].map(([label, val]) => (
              <div
                key={label}
                className="bg-black/40 border border-white/10 rounded-xl p-4"
              >
                <p className="text-[11px] uppercase text-gray-400">{label}</p>
                <p className="font-bold text-white mt-1">{val}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="mt-auto border-t border-purple-500/20 bg-[#050509] py-8 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <Image src="/logo.webp" alt="UNWRITTEN BATTLE" width={32} height={32} className="w-8 h-8 rounded-lg object-contain" />
            <span>© 2026 UNWRITTEN BATTLE. All Rights Reserved.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-white">
              Login
            </Link>
            <Link href="/register" className="hover:text-white">
              Register
            </Link>
            <a
              href={getWhatsAppSupportUrl("Platform Help")}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 hover:text-emerald-300"
            >
              WhatsApp Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
