"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { BrandLogo } from "@/components/BrandLogo";
import { clearSandboxSession } from "@/lib/esports-store";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      clearSandboxSession();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      const userId = data.user?.id;
      if (userId) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, status")
          .eq("id", userId)
          .maybeSingle();

        if (profile?.status === "suspended") {
          await supabase.auth.signOut();
          throw new Error(
            "Your account has been suspended. Please contact UNWRITTEN BATTLE support."
          );
        }

        if (profile?.role === "owner") {
          await supabase.auth.signOut();
          throw new Error(
            "Owner accounts must sign in on the Owner Login page (/owner/login)."
          );
        }
        if (profile?.role === "organizer") {
          await supabase.auth.signOut();
          throw new Error(
            "Organizer accounts must sign in on the Organizer Login page (/organizer/login)."
          );
        }
      }

      router.replace("/dashboard");
    } catch (error: unknown) {
      setMessage(
        error instanceof Error ? error.message : "Login failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md esports-card p-8 rounded-3xl border border-purple-500/40">
        <div className="flex justify-center mb-4">
          <BrandLogo size="lg" subtitle="Player Login" />
        </div>

        <p className="text-gray-400 text-center text-sm mb-7">
          Player Portal — Sign in to join Free Fire & BGMI tournaments
        </p>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Email Address
            </label>
            <input
              type="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mt-1.5 p-3.5 rounded-xl bg-[#080810] border border-white/15 text-white focus:border-purple-500 outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Password
            </label>
            <input
              type="password"
              placeholder="Enter password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1.5 p-3.5 rounded-xl bg-[#080810] border border-white/15 text-white focus:border-purple-500 outline-none"
            />
          </div>

          {message && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-center text-sm text-rose-300">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full p-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-amber-500 text-white font-bold disabled:opacity-50 transition shadow-lg shadow-purple-900/30"
          >
            {loading ? "Signing In..." : "PLAYER LOGIN →"}
          </button>
        </form>

        <p className="text-center text-gray-400 text-sm mt-5">
          New player?{" "}
          <Link href="/register" className="text-amber-400 font-semibold hover:underline">
            Create Account
          </Link>
        </p>

        <p className="text-center text-xs mt-2 flex items-center justify-center gap-3">
          <Link href="/organizer/login" className="text-sky-300/90 hover:text-sky-300 underline">
            Organizer Login
          </Link>
          <span className="text-gray-600">•</span>
          <Link href="/owner/login" className="text-amber-300/90 hover:text-amber-300 underline">
            Direct Owner Login →
          </Link>
        </p>
      </div>
    </main>
  );
}
