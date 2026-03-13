"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/client-error-helpers";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { resetPassword } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await resetPassword(email);
      setEmailSent(true);
    } catch (e) {
      toast({
        title: "Reset failed",
        description: getErrorMessage(e),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Left panel: Form ── */}
      <div className="flex flex-1 items-center justify-center px-8 py-12 lg:px-16 bg-background">
        <div className="w-full max-w-md">

          {/* Back link */}
          <button
            onClick={() => router.push("/signin" as Route)}
            className="flex items-center gap-2 text-sm text-[#536D50] hover:text-[#3d5239] mb-10 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Back to sign in
          </button>

          {!emailSent ? (
            <>
              {/* Heading */}
              <div className="mb-8">
                <div className="w-12 h-12 rounded-2xl bg-[#536D50]/10 flex items-center justify-center mb-5">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="8" width="18" height="13" rx="2" stroke="#536D50" strokeWidth="1.8"/>
                    <path d="M3 10l9 6 9-6" stroke="#536D50" strokeWidth="1.8" strokeLinecap="round"/>
                    <path d="M8 8V6a4 4 0 118 0v2" stroke="#536D50" strokeWidth="1.8" strokeLinecap="round"/>
                  </svg>
                </div>
                <h1 className="text-3xl font-bold text-[#1a1a1a] mb-2">Forgot your password?</h1>
                <p className="text-[#6b7280] text-base leading-relaxed">
                  No worries! Enter your email address and we&apos;ll send you a secure link to reset your password.
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="email" className="block text-sm font-medium text-[#374151]">
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-[#d1d5db] bg-white text-[#111827] placeholder-[#9ca3af] text-sm focus:outline-none focus:ring-2 focus:ring-[#536D50] focus:border-transparent transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-[#536D50] hover:bg-[#3d5239] text-white font-semibold text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="31.4" strokeDashoffset="10"/>
                      </svg>
                      Sending link…
                    </span>
                  ) : (
                    "Send reset link"
                  )}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-[#9ca3af]">
                Remembered it?{" "}
                <button
                  onClick={() => router.push("/signin" as Route)}
                  className="text-[#536D50] font-medium hover:underline"
                >
                  Sign in instead
                </button>
              </p>
            </>
          ) : (
            /* ── Email sent state ── */
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-[#536D50]/10 flex items-center justify-center mx-auto mb-6">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                  <path d="M5 16l8 8L27 8" stroke="#536D50" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-[#1a1a1a] mb-3">Check your inbox</h2>
              <p className="text-[#6b7280] text-sm leading-relaxed mb-2">
                We&apos;ve sent a password reset link to
              </p>
              <p className="font-semibold text-[#1a1a1a] mb-6">{email}</p>
              <p className="text-xs text-[#9ca3af] mb-8">
                The link expires in <span className="font-medium text-[#6b7280]">30 minutes</span>. Check your spam folder if you don&apos;t see it.
              </p>
              <div className="space-y-3">
                <button
                  onClick={() => setEmailSent(false)}
                  className="w-full py-3 rounded-xl border border-[#536D50] text-[#536D50] font-semibold text-sm hover:bg-[#536D50]/5 transition-colors"
                >
                  Try a different email
                </button>
                <button
                  onClick={() => router.push("/signin" as Route)}
                  className="w-full py-3 rounded-xl text-[#6b7280] text-sm hover:text-[#374151] transition-colors"
                >
                  Back to sign in
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Right panel: Brand ── */}
      <div className="hidden lg:flex flex-1 flex-col items-center justify-center bg-[#536D50] px-12 py-16 relative overflow-hidden">

        {/* Decorative circles */}
        <div className="absolute top-[-80px] right-[-80px] w-64 h-64 rounded-full bg-white/5" />
        <div className="absolute bottom-[-60px] left-[-60px] w-48 h-48 rounded-full bg-white/5" />
        <div className="absolute top-1/2 right-[-30px] w-24 h-24 rounded-full bg-white/5" />

        {/* City / lock illustration */}
        <div className="relative z-10 mb-10">
          <svg width="260" height="220" viewBox="0 0 260 220" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Sky backdrop */}
            <rect x="10" y="30" width="240" height="160" rx="16" fill="white" fillOpacity="0.07"/>

            {/* Buildings */}
            <rect x="30" y="100" width="30" height="80" rx="3" fill="white" fillOpacity="0.18"/>
            <rect x="35" y="85" width="20" height="15" rx="2" fill="white" fillOpacity="0.12"/>
            <rect x="38" y="110" width="6" height="8" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="48" y="110" width="6" height="8" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="38" y="125" width="6" height="8" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="48" y="125" width="6" height="8" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="38" y="140" width="6" height="8" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="48" y="140" width="6" height="8" rx="1" fill="white" fillOpacity="0.5"/>

            <rect x="70" y="70" width="40" height="110" rx="3" fill="white" fillOpacity="0.22"/>
            <rect x="77" y="55" width="26" height="15" rx="2" fill="white" fillOpacity="0.15"/>
            <rect x="76" y="82" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="90" y="82" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="76" y="100" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="90" y="100" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="76" y="118" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="90" y="118" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="76" y="136" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="90" y="136" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="80" y="150" width="20" height="30" rx="2" fill="white" fillOpacity="0.35"/>

            <rect x="120" y="88" width="35" height="92" rx="3" fill="white" fillOpacity="0.18"/>
            <rect x="126" y="98" width="7" height="9" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="139" y="98" width="7" height="9" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="126" y="114" width="7" height="9" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="139" y="114" width="7" height="9" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="126" y="130" width="7" height="9" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="139" y="130" width="7" height="9" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="129" y="152" width="17" height="28" rx="2" fill="white" fillOpacity="0.35"/>

            <rect x="165" y="60" width="45" height="120" rx="3" fill="white" fillOpacity="0.22"/>
            <rect x="170" y="44" width="35" height="16" rx="2" fill="white" fillOpacity="0.15"/>
            <path d="M187 44 L187 30" stroke="white" strokeWidth="2" strokeOpacity="0.4"/>
            <rect x="171" y="72" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="184" y="72" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="197" y="72" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="171" y="90" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="184" y="90" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="197" y="90" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="171" y="108" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="184" y="108" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="197" y="108" width="8" height="10" rx="1" fill="white" fillOpacity="0.5"/>
            <rect x="178" y="140" width="20" height="40" rx="2" fill="white" fillOpacity="0.35"/>

            {/* Ground */}
            <rect x="20" y="178" width="220" height="6" rx="3" fill="white" fillOpacity="0.15"/>

            {/* Lock badge */}
            <circle cx="130" cy="155" r="28" fill="#3d5239"/>
            <circle cx="130" cy="155" r="24" fill="#4a6347" fillOpacity="0.6"/>
            <rect x="120" y="153" width="20" height="14" rx="3" fill="white" fillOpacity="0.9"/>
            <path d="M124 153v-4a6 6 0 0112 0v4" stroke="white" strokeWidth="2.5" strokeLinecap="round" fillOpacity="0"/>
            <circle cx="130" cy="160" r="2.5" fill="#3d5239"/>
          </svg>
        </div>

        {/* Brand name */}
        <div className="relative z-10 text-center max-w-xs">
          <h2 className="text-3xl font-bold text-white mb-3 tracking-tight">Zynkio</h2>
          <p className="text-white/70 text-base leading-relaxed mb-10">
            Discover and book trusted local services — all in one place.
          </p>

          {/* Feature pills */}
          <div className="space-y-3">
            {[
              { icon: "🔒", text: "Secure account recovery" },
              { icon: "⚡", text: "Reset link delivered in seconds" },
              { icon: "🛡️", text: "Link expires in 30 minutes for safety" },
            ].map((item) => (
              <div
                key={item.text}
                className="flex items-center gap-3 bg-white/10 rounded-xl px-4 py-3 text-sm text-white/90"
              >
                <span className="text-base">{item.icon}</span>
                {item.text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
