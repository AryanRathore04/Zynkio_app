"use client";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Route } from "next";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/client-error-helpers";

function PasswordStrengthBar({ password }: { password: string }) {
  const checks = [
    password.length >= 12,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /\d/.test(password),
    /[@$!%*?&]/.test(password),
  ];
  const score = checks.filter(Boolean).length;
  const labels = ["", "Weak", "Fair", "Good", "Strong", "Very strong"];
  const colors = ["", "#ef4444", "#f97316", "#eab308", "#22c55e", "#16a34a"];

  if (!password) return null;
  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full transition-all duration-300"
            style={{ backgroundColor: i <= score ? colors[score] : "#e5e7eb" }}
          />
        ))}
      </div>
      <p className="text-xs font-medium" style={{ color: colors[score] }}>
        {labels[score]}
      </p>
    </div>
  );
}

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const tokenParam = searchParams.get("token");
    if (!tokenParam) {
      toast({
        title: "Invalid link",
        description: "Password reset link is missing or invalid",
        variant: "destructive",
      });
      router.push("/forgot-password" as Route);
      return;
    }
    setToken(tokenParam);
  }, [searchParams, router, toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast({ title: "Passwords don't match", description: "Please ensure both passwords are the same", variant: "destructive" });
      return;
    }
    if (password.length < 12) {
      toast({ title: "Password too short", description: "Password must be at least 12 characters", variant: "destructive" });
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/.test(password)) {
      toast({ title: "Password too weak", description: "Must contain uppercase, lowercase, number, and special character (@$!%*?&)", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to reset password");
      setDone(true);
    } catch (e) {
      toast({ title: "Reset failed", description: getErrorMessage(e), variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) return null;

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  return (
    <div className="min-h-screen flex">
      {/* ── Left panel: Brand ── */}
      <div className="hidden lg:flex flex-1 flex-col items-center justify-center bg-[#2d4a3e] px-12 py-16 relative overflow-hidden">

        {/* Decorative shapes */}
        <div className="absolute top-[-60px] left-[-60px] w-72 h-72 rounded-full bg-white/5" />
        <div className="absolute bottom-[-80px] right-[-80px] w-56 h-56 rounded-full bg-white/5" />
        <div className="absolute top-1/3 left-[-20px] w-20 h-20 rounded-full bg-white/5" />

        {/* Shield / key illustration */}
        <div className="relative z-10 mb-10">
          <svg width="240" height="240" viewBox="0 0 240 240" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Outer glow ring */}
            <circle cx="120" cy="120" r="100" fill="white" fillOpacity="0.04"/>
            <circle cx="120" cy="120" r="80" fill="white" fillOpacity="0.06"/>

            {/* Shield body */}
            <path d="M120 30 L170 55 L170 115 C170 148 148 172 120 185 C92 172 70 148 70 115 L70 55 Z" fill="white" fillOpacity="0.12" stroke="white" strokeOpacity="0.25" strokeWidth="1.5"/>
            <path d="M120 45 L158 65 L158 113 C158 140 140 160 120 171 C100 160 82 140 82 113 L82 65 Z" fill="white" fillOpacity="0.08"/>

            {/* Lock icon inside shield */}
            <rect x="104" y="108" width="32" height="24" rx="5" fill="white" fillOpacity="0.85"/>
            <path d="M111 108v-8a9 9 0 0118 0v8" stroke="white" strokeWidth="3" strokeLinecap="round" fill="none" strokeOpacity="0.85"/>
            <circle cx="120" cy="120" r="3.5" fill="#2d4a3e"/>

            {/* Tick / check at bottom */}
            <circle cx="120" cy="195" r="16" fill="#4a7c67"/>
            <path d="M112 195l6 6 10-12" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>

            {/* Orbiting dots */}
            <circle cx="52" cy="95" r="5" fill="white" fillOpacity="0.3"/>
            <circle cx="188" cy="95" r="5" fill="white" fillOpacity="0.3"/>
            <circle cx="68" cy="160" r="4" fill="white" fillOpacity="0.2"/>
            <circle cx="172" cy="160" r="4" fill="white" fillOpacity="0.2"/>
          </svg>
        </div>

        {/* Brand text */}
        <div className="relative z-10 text-center max-w-xs">
          <h2 className="text-3xl font-bold text-white mb-3 tracking-tight">Zynkio</h2>
          <p className="text-white/65 text-base leading-relaxed mb-10">
            Your account security is our top priority.
          </p>

          {/* Tips */}
          <div className="space-y-3 text-left">
            {[
              { icon: "🔑", text: "Use a unique password you don't use elsewhere" },
              { icon: "🔢", text: "Mix letters, numbers & special characters" },
              { icon: "📵", text: "Never share your password with anyone" },
            ].map((item) => (
              <div
                key={item.text}
                className="flex items-start gap-3 bg-white/10 rounded-xl px-4 py-3 text-sm text-white/85"
              >
                <span className="mt-0.5">{item.icon}</span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right panel: Form ── */}
      <div className="flex flex-1 items-center justify-center px-8 py-12 lg:px-16 bg-background">
        <div className="w-full max-w-md">

          {!done ? (
            <>
              {/* Icon + heading */}
              <div className="mb-8">
                <div className="w-12 h-12 rounded-2xl bg-[#2d4a3e]/10 flex items-center justify-center mb-5">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <rect x="5" y="11" width="14" height="10" rx="2" stroke="#2d4a3e" strokeWidth="1.8"/>
                    <path d="M8 11V7a4 4 0 018 0v4" stroke="#2d4a3e" strokeWidth="1.8" strokeLinecap="round"/>
                    <circle cx="12" cy="16" r="1.5" fill="#2d4a3e"/>
                  </svg>
                </div>
                <h1 className="text-3xl font-bold text-[#1a1a1a] mb-2">Create new password</h1>
                <p className="text-[#6b7280] text-base leading-relaxed">
                  Choose a strong password to protect your account. You won&apos;t be able to reuse your old one.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* New password */}
                <div className="space-y-1.5">
                  <label htmlFor="password" className="block text-sm font-medium text-[#374151]">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 12 chars: Aa1@…"
                      required
                      minLength={12}
                      className="w-full px-4 py-3 pr-11 rounded-xl border border-[#d1d5db] bg-white text-[#111827] placeholder-[#9ca3af] text-sm focus:outline-none focus:ring-2 focus:ring-[#2d4a3e] focus:border-transparent transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-[#6b7280] transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8"/></svg>
                      )}
                    </button>
                  </div>
                  <PasswordStrengthBar password={password} />
                  <p className="text-xs text-[#9ca3af]">
                    12+ chars · uppercase · lowercase · number · special (@$!%*?&)
                  </p>
                </div>

                {/* Confirm password */}
                <div className="space-y-1.5">
                  <label htmlFor="confirmPassword" className="block text-sm font-medium text-[#374151]">
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      type={showConfirm ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      required
                      minLength={12}
                      className={`w-full px-4 py-3 pr-11 rounded-xl border text-sm bg-white text-[#111827] placeholder-[#9ca3af] focus:outline-none focus:ring-2 focus:border-transparent transition-all ${
                        passwordsMismatch
                          ? "border-red-400 focus:ring-red-300"
                          : passwordsMatch
                          ? "border-green-400 focus:ring-green-300"
                          : "border-[#d1d5db] focus:ring-[#2d4a3e]"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-[#6b7280] transition-colors"
                      tabIndex={-1}
                    >
                      {showConfirm ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8"/></svg>
                      )}
                    </button>
                    {passwordsMatch && (
                      <div className="absolute right-10 top-1/2 -translate-y-1/2">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8l4 4 6-7" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    )}
                  </div>
                  {passwordsMismatch && (
                    <p className="text-xs text-red-500">Passwords do not match</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-[#2d4a3e] hover:bg-[#1e3329] text-white font-semibold text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed mt-2"
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="31.4" strokeDashoffset="10"/>
                      </svg>
                      Updating password…
                    </span>
                  ) : (
                    "Set new password"
                  )}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-[#9ca3af]">
                Remembered it?{" "}
                <button
                  onClick={() => router.push("/signin" as Route)}
                  className="text-[#2d4a3e] font-medium hover:underline"
                >
                  Sign in instead
                </button>
              </p>
            </>
          ) : (
            /* ── Success state ── */
            <div className="text-center">
              <div className="w-20 h-20 rounded-full bg-[#2d4a3e]/10 flex items-center justify-center mx-auto mb-6">
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                  <circle cx="20" cy="20" r="19" stroke="#2d4a3e" strokeWidth="2"/>
                  <path d="M12 20l6 6 10-12" stroke="#2d4a3e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-[#1a1a1a] mb-3">Password updated!</h2>
              <p className="text-[#6b7280] text-sm leading-relaxed mb-8">
                Your password has been changed successfully. You can now sign in with your new credentials.
              </p>
              <button
                onClick={() => router.push("/signin" as Route)}
                className="w-full py-3 rounded-xl bg-[#2d4a3e] hover:bg-[#1e3329] text-white font-semibold text-sm transition-colors"
              >
                Go to sign in
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#2d4a3e] border-t-transparent animate-spin" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
