"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, Phone, Shield, LogOut, Sparkles, Lock } from "lucide-react";
import { PhoneInput, validateLocalNumber, COUNTRIES } from "@/components/ui/phone-input";

export default function VendorPhoneVerificationPage() {
  const router = useRouter();
  const { userProfile, refreshUserProfile, signOut } = useAuth();

  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false); // Prevent redirect during verification

  // Redirect if not vendor
  useEffect(() => {
    if (userProfile && userProfile.userType !== "vendor") {
      router.push("/dashboard" as Route);
    }
  }, [userProfile, router]);

  // Redirect if phone already verified (but not during active verification)
  // Route to the appropriate next step based on KYC status
  useEffect(() => {
    if (userProfile?.phoneVerified === true && !isVerifying) {
      const kycStatus = userProfile?.kycStatus || "not_started";
      console.warn(
        "[VerifyPhone] Phone already verified, KYC status:", kycStatus,
      );
      
      if (kycStatus === "not_started" || kycStatus === "rejected") {
        router.push("/vendor/kyc-upload" as Route);
      } else if (kycStatus === "submitted" || kycStatus === "pending") {
        router.push("/vendor/kyc-status" as Route);
      } else if (kycStatus === "approved") {
        router.push("/vendor-dashboard" as Route);
      } else {
        router.push("/vendor/kyc-upload" as Route);
      }
    }
  }, [userProfile?.phoneVerified, userProfile?.kycStatus, router, isVerifying]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const requestOTP = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/vendor/verify-phone/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ phone }),
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || error.message || "Failed to send OTP");
      }

      setOtpSent(true);
      setCountdown(60); // 60 second cooldown
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    setLoading(true);
    setError("");
    setIsVerifying(true); // Prevent useEffect redirect during verification

    try {
      const response = await fetch("/api/vendor/verify-phone/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ phone, otp }),
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || error.message || "Invalid OTP");
      }

      console.warn(
        "[VerifyPhone] OTP verification successful, refreshing auth state...",
      );

      // CRITICAL: Refresh user profile to get updated phoneVerified status from database
      await refreshUserProfile();

      // Add delay to ensure state propagates through React context
      await new Promise((resolve) => setTimeout(resolve, 500));

      console.warn(
        "[VerifyPhone] Auth state refreshed, redirecting to KYC upload...",
      );

      // Redirect to KYC upload - the useEffect will now see fresh phoneVerified status
      router.push("/vendor/kyc-upload" as Route);
    } catch (err: any) {
      console.error("🔴 [VERIFY-PHONE] Verification error:", err);
      setError(err.message);
      setIsVerifying(false); // Re-enable redirect check on error
    } finally {
      setLoading(false);
    }
  };

  /** True when the current phone value is a valid, complete number */
  const isPhoneValid = (() => {
    if (!phone || !phone.startsWith("+")) return false;
    // Find matching country and validate local portion
    const sorted = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);
    for (const c of sorted) {
      if (phone.startsWith(c.dialCode)) {
        const local = phone.slice(c.dialCode.length);
        return validateLocalNumber(c, local);
      }
    }
    // Unknown country code — require at least 7 digits after the +countrycode prefix
    return phone.length >= 8;
  })();

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push("/signin" as Route);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        {/* Left Side — Illustration & Trust Messaging */}
        <div className="hidden lg:flex flex-col justify-center space-y-8 pr-8">
          {/* Hero illustration area */}
          <div className="relative bg-primary/5 rounded-2xl p-8 border border-primary/10">
            <div className="flex items-center justify-center mb-6">
              <div className="relative">
                <div className="w-32 h-32 rounded-full bg-primary/10 flex items-center justify-center">
                  <Shield className="h-16 w-16 text-primary" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-10 h-10 rounded-full bg-green-500 flex items-center justify-center shadow-lg">
                  <CheckCircle className="h-6 w-6 text-white" />
                </div>
              </div>
            </div>
            <h2 className="text-2xl font-bold text-center text-foreground mb-2">
              Secure Verification
            </h2>
            <p className="text-center text-muted-foreground text-sm">
              We use industry-standard OTP verification to protect your business
              account and customer data.
            </p>
          </div>

          {/* Trust points */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">
              Why verify your phone?
            </h3>
            {[
              {
                icon: Shield,
                title: "Account Security",
                desc: "Two-factor protection for your business account",
              },
              {
                icon: Phone,
                title: "Booking Notifications",
                desc: "Get real-time alerts when customers book your services",
              },
              {
                icon: Sparkles,
                title: "Business Verification",
                desc: "Required step to activate your vendor profile",
              },
              {
                icon: Lock,
                title: "Data Protection",
                desc: "Your number is never shared with customers directly",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex gap-3">
                <div className="p-2 rounded-lg bg-primary/10 h-fit">
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-foreground text-sm">{title}</p>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Progress indicator */}
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wider">
              Onboarding Progress
            </p>
            <div className="flex items-center gap-2">
              {["Phone", "KYC", "Store", "Services", "Approval"].map(
                (step, i) => (
                  <div key={step} className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        i === 0
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted-foreground/20 text-muted-foreground"
                      }`}
                    >
                      {i + 1}
                    </div>
                    <span
                      className={`text-xs ${
                        i === 0
                          ? "font-semibold text-primary"
                          : "text-muted-foreground"
                      }`}
                    >
                      {step}
                    </span>
                    {i < 4 && (
                      <div className="w-4 h-px bg-muted-foreground/30" />
                    )}
                  </div>
                ),
              )}
            </div>
          </div>
        </div>

        {/* Right Side — Phone Verification Form */}
        <Card className="w-full max-w-md mx-auto lg:mx-0">
          <CardHeader>
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-6 w-6 text-primary" />
              <CardTitle>Verify Phone Number</CardTitle>
            </div>
            <CardDescription>
              Verify your phone number to continue business verification and
              ensure secure communication.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {!otpSent ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <PhoneInput
                    id="phone"
                    value={phone}
                    onChange={setPhone}
                    disabled={loading}
                  />
                  {phone && !isPhoneValid && (
                    <p className="text-xs text-destructive">
                      Enter a valid phone number for the selected country.
                    </p>
                  )}
                </div>

                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                {/* Mobile-only trust info (hidden on lg where the left side shows it) */}
                <div className="lg:hidden bg-blue-50 dark:bg-blue-950 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="flex gap-2">
                    <Phone className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <div className="text-sm text-blue-900 dark:text-blue-100">
                      <p className="font-medium mb-1">Why verify your phone?</p>
                      <ul className="list-disc list-inside space-y-1 text-xs">
                        <li>Secure account authentication</li>
                        <li>Receive booking notifications</li>
                        <li>Required for business verification</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={requestOTP}
                  disabled={loading || !isPhoneValid}
                  className="w-full"
                  size="lg"
                >
                  {loading ? "Sending..." : "Send Verification Code"}
                </Button>
              </>
            ) : (
              <>
                <div className="text-center p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
                  <CheckCircle className="h-12 w-12 text-green-600 dark:text-green-400 mx-auto mb-2" />
                  <p className="text-sm text-green-900 dark:text-green-100">
                    Verification code sent to
                  </p>
                  <p className="font-mono font-medium text-green-900 dark:text-green-100">
                    {phone}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="otp">Enter 6-digit code</Label>
                  <Input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    disabled={loading}
                    className="text-center text-2xl tracking-widest font-mono"
                  />
                </div>

                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button
                  onClick={verifyOTP}
                  disabled={loading || otp.length !== 6}
                  className="w-full"
                  size="lg"
                >
                  {loading ? "Verifying..." : "Verify Code"}
                </Button>

                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      setOtpSent(false);
                      setOtp("");
                      setError("");
                    }}
                    variant="outline"
                    className="flex-1"
                    disabled={loading}
                  >
                    Change Number
                  </Button>

                  <Button
                    onClick={requestOTP}
                    variant="ghost"
                    className="flex-1"
                    disabled={loading || countdown > 0}
                  >
                    {countdown > 0 ? `Resend (${countdown}s)` : "Resend Code"}
                  </Button>
                </div>
              </>
            )}
          </CardContent>

          <CardFooter className="flex justify-center border-t pt-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="text-muted-foreground"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
