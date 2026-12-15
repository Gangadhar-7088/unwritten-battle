"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { BrandLogo } from "@/components/BrandLogo";
import { clearSandboxSession } from "@/lib/esports-store";

export default function RegisterPage() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [otp, setOtp] = useState("");

  const [step, setStep] = useState<"register" | "verify">("register");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setIsError(false);

    if (password.length < 6) {
      setIsError(true);
      setMessage("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    clearSandboxSession();

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            username: username.trim(),
            referred_by: referralCode.trim() || null,
          },
        },
      });

      if (error) throw error;

      // If email confirmation is disabled in Supabase, session is returned immediately
      if (data.session) {
        setMessage("Account created successfully! Redirecting to dashboard...");
        setTimeout(() => {
          router.push("/dashboard");
        }, 900);
        return;
      }

      // Otherwise proceed to 6-digit OTP verification step
      setStep("verify");
      setMessage("Account created! Enter the 6-digit OTP sent to your email (if enabled).");
    } catch (error: unknown) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: "signup",
      });

      if (error) throw error;

      setMessage("Email verified successfully! Redirecting...");
      setTimeout(() => {
        router.push("/dashboard");
      }, 900);
    } catch (error: unknown) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "OTP verification failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function resendOTP() {
    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });
      if (error) throw error;
      setMessage("New OTP sent to your email.");
    } catch (error: unknown) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Failed to resend OTP."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md esports-card p-8 rounded-3xl border border-purple-500/40">
        <div className="flex justify-center mb-4">
          <BrandLogo size="lg" subtitle="Player Sign Up" />
        </div>

        <p className="text-gray-400 text-center text-sm mb-7">
          {step === "register"
            ? "Create your player account to compete in Free Fire & BGMI"
            : "Verify your email address"}
        </p>

        {step === "register" ? (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Player Username
              </label>
              <input
                type="text"
                placeholder="e.g. ShadowStrike"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full mt-1.5 p-3.5 rounded-xl bg-[#080810] border border-white/15 text-white focus:border-purple-500 outline-none"
              />
            </div>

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
                Password (min 6 characters)
              </label>
              <input
                type="password"
                placeholder="Minimum 6 characters"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full mt-1.5 p-3.5 rounded-xl bg-[#080810] border border-white/15 text-white focus:border-purple-500 outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Referral Code (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. UBORG01"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                className="w-full mt-1.5 p-3.5 rounded-xl bg-[#080810] border border-white/15 text-white focus:border-amber-400 outline-none"
              />
            </div>

            {message && (
              <p
                className={`text-center text-sm p-3 rounded-xl border ${
                  isError
                    ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                    : "bg-purple-500/15 border-purple-500/30 text-purple-200"
                }`}
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full p-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-amber-500 hover:brightness-110 text-white font-bold disabled:opacity-50 transition"
            >
              {loading ? "CREATING ACCOUNT..." : "CREATE PLAYER ACCOUNT"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <p className="text-gray-300 text-sm text-center">
              Enter the 6-digit verification code sent to{" "}
              <span className="text-amber-300 font-semibold">{email}</span>
            </p>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              required
              className="w-full p-4 text-center tracking-[10px] text-2xl font-bold rounded-xl bg-[#080810] border border-white/15 text-white focus:border-purple-500 outline-none"
            />

            {message && (
              <p
                className={`text-center text-sm p-3 rounded-xl border ${
                  isError
                    ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                    : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                }`}
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full p-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold disabled:opacity-50 transition"
            >
              {loading ? "VERIFYING..." : "VERIFY EMAIL"}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={resendOTP}
                disabled={loading}
                className="text-purple-300 hover:text-purple-200 underline"
              >
                Resend OTP
              </button>
              <Link href="/login" className="text-amber-400 hover:underline">
                Already verified? Login →
              </Link>
            </div>
          </form>
        )}

        <p className="text-center text-gray-400 text-sm mt-6">
          Already registered?{" "}
          <Link href="/login" className="text-purple-400 font-semibold hover:underline">
            Login
          </Link>
        </p>
      </div>
    </main>
  );
}
