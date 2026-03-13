"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageLoading } from "@/components/ui/loading";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  ToastNotification,
  useToasts,
} from "@/components/ui/toast-notification";
import { WelcomeAnimation } from "@/components/ui/welcome-animation";
import { Suspense } from "react";
import {
  Leaf,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Phone,
} from "lucide-react";

function SignInContent() {
  const router = useRouter();
  const { signIn, signInWithGoogle, signInWithFacebook, user, userProfile } =
    useAuth();
  const { toasts, removeToast, showSuccess, showError } = useToasts();
  const { settings } = useSiteSettings();
  const searchParams = useSearchParams();

  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });
  const [showWelcome, setShowWelcome] = useState(false);
  const [welcomeData, setWelcomeData] = useState<{
    name: string;
    userType: "customer" | "vendor" | "admin";
  } | null>(null);
  // COMMENTED OUT: Phone authentication - Currently only using email authentication
  // const [authMode, setAuthMode] = useState<"email" | "phone">("email");
  // const [phoneData, setPhoneData] = useState({
  //   phone: "",
  //   otp: "",
  // });
  // const [otpSent, setOtpSent] = useState(false);
  // const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    // If already signed in and profile present, redirect
    if (user && userProfile) {
      const redirectPath =
        userProfile.userType === "admin"
          ? "/admin"
          : userProfile.userType === "vendor"
          ? "/vendor-dashboard"
          : "/";
      router.push(redirectPath as Route);
      return;
    }
    const t = setTimeout(() => setIsPageLoading(false), 600);
    return () => clearTimeout(t);
  }, [user, userProfile, router]);

  // Show OAuth error messages from redirect query params
  useEffect(() => {
    const error = searchParams.get("error");
    if (error) {
      const errorMessages: Record<string, string> = {
        csrf_validation_failed: "Security validation failed. Please try again.",
        oauth_error: "Authentication was cancelled or failed. Please try again.",
        missing_code: "Authentication failed. Please try again.",
        server_configuration: "Server error. Please contact support.",
        token_exchange_failed: "Authentication failed. Please try again.",
        user_info_failed: "Could not retrieve your profile. Please try again.",
        server_error: "An unexpected error occurred. Please try again.",
      };
      showError(errorMessages[error] || "Authentication failed. Please try again.");
      // Clean up URL
      const url = new URL(window.location.href);
      url.searchParams.delete("error");
      window.history.replaceState({}, "", url.toString());
    }
  }, [searchParams, showError]);

  // COMMENTED OUT: Phone authentication cooldown
  // useEffect(() => {
  //   if (otpCooldown > 0) {
  //     const timer = setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
  //     return () => clearTimeout(timer);
  //   }
  // }, [otpCooldown]);

  if (isPageLoading) return <PageLoading />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      showError("Please fill in all required fields");
      return;
    }
    setIsSubmitting(true);
    try {
      const profile = await signIn(formData.email, formData.password);
      showSuccess(`Welcome back, ${profile.firstName}!`);

      // Show welcome animation
      setWelcomeData({ name: profile.firstName, userType: profile.userType });
      setShowWelcome(true);

      setTimeout(() => {
        const redirectPath =
          profile.userType === "admin"
            ? "/admin"
            : profile.userType === "vendor"
            ? "/vendor-dashboard"
            : "/";
        router.push(redirectPath as Route);
      }, 2000);
    } catch (error: any) {
      showError(error?.message || "Failed to sign in");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    // Google OAuth uses a full-page redirect, so no need for try/catch here.
    // The flow: redirect to /api/auth/google → Google auth → callback → /auth/google-callback
    // The google-callback page handles success/error display.
    window.location.href = "/api/auth/google";
  };

  const handleFacebookSignIn = async () => {
    try {
      const profile = await signInWithFacebook();
      showSuccess(`Welcome back, ${profile.firstName}!`);

      // Show welcome animation
      setWelcomeData({ name: profile.firstName, userType: profile.userType });
      setShowWelcome(true);

      setTimeout(() => router.push("/" as Route), 2000);
    } catch (error: any) {
      showError(error?.message || "Failed to sign in with Facebook");
    }
  };

  // COMMENTED OUT: Phone authentication OTP handlers
  // const handleRequestOTP = async () => {
  //   if (!phoneData.phone) {
  //     showError("Please enter your phone number");
  //     return;
  //   }
  //   setIsSubmitting(true);
  //   try {
  //     const response = await fetch("/api/auth/phone/request-otp", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({ phone: phoneData.phone }),
  //     });
  //     const data = await response.json();
  //     if (!response.ok) {
  //       throw new Error(data.error || "Failed to send OTP");
  //     }
  //     showSuccess("OTP sent to your phone!");
  //     setOtpSent(true);
  //     setOtpCooldown(60);
  //   } catch (error: any) {
  //     showError(error.message || "Failed to send OTP");
  //   } finally {
  //     setIsSubmitting(false);
  //   }
  // };

  // const handleVerifyOTP = async (e: React.FormEvent) => {
  //   e.preventDefault();
  //   if (!phoneData.phone || !phoneData.otp) {
  //     showError("Please enter phone number and OTP");
  //     return;
  //   }
  //   setIsSubmitting(true);
  //   try {
  //     const response = await fetch("/api/auth/phone/verify-otp", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({
  //         phone: phoneData.phone,
  //         otp: phoneData.otp,
  //       }),
  //     });
  //     const data = await response.json();
  //     if (!response.ok) {
  //       throw new Error(data.error || "Invalid OTP");
  //     }

  //     showSuccess(`Welcome back!`);
  //     setWelcomeData({
  //       name: data.user.firstName || "User",
  //       userType: data.user.userType,
  //     });
  //     setShowWelcome(true);

  //     setTimeout(() => {
  //       const redirectPath =
  //         data.user.userType === "admin"
  //           ? "/admin"
  //           : data.user.userType === "vendor"
  //           ? "/vendor-dashboard"
  //           : "/";
  //       router.push(redirectPath as Route);
  //     }, 2000);
  //   } catch (error: any) {
  //     showError(error.message || "Failed to verify OTP");
  //   } finally {
  //     setIsSubmitting(false);
  //   }
  // };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <ToastNotification toasts={toasts} removeToast={removeToast} />

      {/* Welcome Animation */}
      {showWelcome && welcomeData && (
        <WelcomeAnimation
          userName={welcomeData.name}
          userType={welcomeData.userType}
          show={showWelcome}
          onComplete={() => setShowWelcome(false)}
        />
      )}

      <div className="max-w-md w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <div
            className="flex items-center justify-center gap-3 mb-8 cursor-pointer group"
            onClick={() => router.push("/" as Route)}
          >
            <div className="h-10 w-10 bg-primary rounded-full flex items-center justify-center group-hover:scale-105 transition-transform">
              <Leaf className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-2xl font-heading text-foreground tracking-wide">
              {settings.platformName}
            </span>
          </div>
          <h1 className="text-3xl font-heading text-foreground mb-2">
            Welcome Back
          </h1>
          <p className="text-muted-foreground font-body">
            Sign in to your wellness account
          </p>
        </div>

        {/* Sign In Form */}
        <div className="bg-card/90 backdrop-blur-sm rounded-2xl sophisticated-shadow border border-border p-8">
          {/* COMMENTED OUT: Auth Mode Tabs - Phone authentication disabled */}
          {/* <div className="flex gap-2 mb-6 bg-muted/50 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setAuthMode("email");
                setOtpSent(false);
                setPhoneData({ phone: "", otp: "" });
              }}
              className={`flex-1 py-2 px-4 rounded-md font-body text-sm transition-all ${
                authMode === "email"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Mail className="h-4 w-4 inline mr-2" />
              Email
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("phone");
                setFormData({ email: "", password: "", rememberMe: false });
              }}
              className={`flex-1 py-2 px-4 rounded-md font-body text-sm transition-all ${
                authMode === "phone"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Phone className="h-4 w-4 inline mr-2" />
              Phone
            </button>
          </div> */}

          {/* {authMode === "email" ? ( */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
              <Label className="text-sm font-body text-foreground mb-3 block">
                Email Address
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="pl-10 h-12 font-body"
                  placeholder="your@email.com"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <Label className="text-sm font-body text-foreground mb-3 block">
                Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  className="pl-10 pr-10 h-12 font-body"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember / Forgot */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.rememberMe}
                  onChange={(e) =>
                    setFormData({ ...formData, rememberMe: e.target.checked })
                  }
                  className="rounded border-border text-primary focus:ring-primary focus:ring-offset-0"
                />
                <span className="text-sm font-body text-muted-foreground">
                  Remember me
                </span>
              </label>
              <button
                type="button"
                onClick={() => router.push("/forgot-password" as Route)}
                className="text-sm font-body text-primary hover:text-cta transition-colors"
              >
                Forgot password?
              </button>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-cta hover:bg-cta/90 text-cta-foreground rounded-lg py-3 h-12 font-heading"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing In...
                </div>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4 ml-2" />
                </>
              )}
            </Button>
          </form>
          {/* ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-6">
              {/* Phone Number */}
          {/* <div>
                <Label className="text-sm font-body text-foreground mb-3 block">
                  Phone Number
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="tel"
                    value={phoneData.phone}
                    onChange={(e) =>
                      setPhoneData({ ...phoneData, phone: e.target.value })
                    }
                    className="pl-10 h-12 font-body"
                    placeholder="+919876543210"
                    disabled={otpSent}
                    required
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Enter number with country code (e.g., +91 for India)
                </p>
              </div> */}

          {/* OTP Field (shown after OTP sent) */}
          {/* {otpSent && (
                <div>
                  <Label className="text-sm font-body text-foreground mb-3 block">
                    Enter OTP
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      value={phoneData.otp}
                      onChange={(e) =>
                        setPhoneData({ ...phoneData, otp: e.target.value })
                      }
                      className="pl-10 h-12 font-body tracking-widest"
                      placeholder="000000"
                      maxLength={6}
                      required
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Enter the 6-digit code sent to your phone
                  </p>
                </div>
              )} */}

          {/* Action Buttons */}
          {/* {!otpSent ? (
                <Button
                  type="button"
                  onClick={handleRequestOTP}
                  disabled={isSubmitting || otpCooldown > 0}
                  className="w-full bg-cta hover:bg-cta/90 text-cta-foreground rounded-lg py-3 h-12 font-heading"
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending OTP...
                    </div>
                  ) : otpCooldown > 0 ? (
                    `Resend in ${otpCooldown}s`
                  ) : (
                    <>
                      Send OTP
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              ) : (
                <div className="space-y-3">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-cta hover:bg-cta/90 text-cta-foreground rounded-lg py-3 h-12 font-heading"
                  >
                    {isSubmitting ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Verifying...
                      </div>
                    ) : (
                      <>
                        Verify & Sign In
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setOtpSent(false);
                      setPhoneData({ ...phoneData, otp: "" });
                    }}
                    disabled={isSubmitting}
                    className="w-full"
                  >
                    Change Phone Number
                  </Button>
                  {otpCooldown === 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={handleRequestOTP}
                      disabled={isSubmitting}
                      className="w-full text-sm"
                    >
                      Resend OTP
                    </Button>
                  )}
                </div>
              )} */}
          {/* </form> */}
          {/* )} */}

          {/* Divider */}
          <div className="my-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-card text-muted-foreground font-body">
                  Or continue with
                </span>
              </div>
            </div>
          </div>

          {/* Social Login */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              className="font-body hover:bg-accent"
              onClick={handleGoogleSignIn}
            >
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Google
            </Button>
            <Button
              type="button"
              variant="outline"
              className="font-body hover:bg-accent"
              onClick={handleFacebookSignIn}
            >
              <svg
                className="h-4 w-4 mr-2"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              Facebook
            </Button>
          </div>
        </div>

        {/* Back Button */}
        <div className="flex justify-center">
          <Button
            variant="ghost"
            onClick={() => router.push("/" as Route)}
            className="flex items-center gap-2 font-body text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
        </div>

        {/* Sign Up Link */}
        <div className="text-center">
          <p className="text-muted-foreground font-body">
            Don't have an account?{" "}
            <button
              onClick={() => router.push("/signup" as Route)}
              className="text-primary hover:text-cta font-heading transition-colors"
            >
              Create one here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <SignInContent />
    </Suspense>
  );
}
