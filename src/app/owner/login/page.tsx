"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { BrandLogo } from "@/components/BrandLogo";
import { CrownIcon } from "@/components/Icons";
import { clearSandboxSession } from "@/lib/esports-store";

export default function OwnerDirectLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleOwnerLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      clearSandboxSession();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      const userId = data.user?.id;
      if (!userId) throw new Error("Unable to verify user session.");

      const { data: profile, error: profErr } = await supabase
        .from("profiles")
        .select("role, status")
        .eq("id", userId)
        .maybeSingle();

      if (profErr) {
        throw new Error(`Profile check failed: ${profErr.message}`);
      }

      if (profile?.status === "suspended") {
        await supabase.auth.signOut();
        throw new Error("This account is suspended.");
      }

      if (profile?.role !== "owner") {
        await supabase.auth.signOut();
        throw new Error(
          `Access denied: "${email.trim()}" has role "${profile?.role || "player"}", not "owner".`
        );
      }

      router.replace("/owner");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Owner login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md esports-card p-8 rounded-3xl border border-amber-500/40">
        <div className="flex justify-center mb-4">
          <BrandLogo size="lg" subtitle="Owner Direct Access" />
        </div>

        <div className="flex items-center justify-center gap-2 text-amber-400 text-xs font-black uppercase tracking-widest mb-2">
          <CrownIcon className="w-4 h-4" />
          Owner Panel Sign In
        </div>
        <p className="text-gray-400 text-center text-sm mb-7">
          Enter your Owner email ID and password to open the Owner Control Panel directly.
        </p>

        <form onSubmit={handleOwnerLogin} className="space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Owner Email ID
            </label>
            <input
              type="email"
              placeholder="owner@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mt-1.5 p-3.5 rounded-xl bg-[#080810] border border-amber-500/30 text-white focus:border-amber-400 outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Password
            </label>
            <input
              type="password"
              placeholder="Enter Owner password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1.5 p-3.5 rounded-xl bg-[#080810] border border-amber-500/30 text-white focus:border-amber-400 outline-none"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-center text-sm text-rose-300">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full p-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-black font-black disabled:opacity-50 transition shadow-lg"
          >
            {loading ? "VERIFYING OWNER..." : "OPEN OWNER PANEL →"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
          <Link href="/login" className="hover:text-white">
            ← Player / Organizer Login
          </Link>
          <Link href="/" className="text-amber-400 hover:underline">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
