"use client";
import React, { createContext, useContext, useEffect, useRef, useMemo, useState } from "react";

interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  userType: "customer" | "vendor" | "admin";
  createdAt: string;
  updatedAt: string;
  businessName?: string;
  businessType?: string;
  businessAddress?: string;
  city?: string;
  description?: string;
  verified?: boolean;
  status?: string;
  rating?: number;
  totalBookings?: number;
  profileImage?: string;
  onboardingCompleted?: boolean;
  // New vendor gating fields
  phoneVerified?: boolean;
  authProvider?: "google" | "facebook" | "email" | "phone";
  vendorStatus?: "inactive" | "active" | "suspended";
  kycStatus?: "not_started" | "submitted" | "pending" | "approved" | "rejected";
  phoneVerifiedAt?: string;
  kycSubmittedAt?: string;
  approvedAt?: string;
  kycRejectionReason?: string;
}

interface SignUpData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  userType: "customer" | "vendor";
  businessName?: string;
  businessType?: string;
  businessAddress?: string;
  city?: string;
  description?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  userProfile: UserProfile | null;
  loading: boolean;
  signUp: (
    data: SignUpData,
  ) => Promise<{ userType: UserProfile["userType"]; firstName: string }>;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ userType: UserProfile["userType"]; firstName: string }>;
  signInWithGoogle: () => Promise<{
    userType: UserProfile["userType"];
    firstName: string;
  }>;
  signInWithFacebook: () => Promise<{
    userType: UserProfile["userType"];
    firstName: string;
  }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<void>;
  refreshToken: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Sync accessToken to a cookie so Next.js middleware can read it for route protection.
 * This cookie is NOT HttpOnly (it needs to be read by the edge middleware).
 * The actual security is in the JWT signature verification.
 */
function syncTokenCookie(token: string | null) {
  if (typeof document === "undefined") return;
  // Always use Secure on HTTPS pages (covers both production and any HTTPS environment)
  const isSecure = window.location.protocol === "https:";
  const secure = isSecure ? " Secure;" : "";
  if (token) {
    document.cookie = `accessToken=${token}; path=/; max-age=${15 * 60}; SameSite=Lax;${secure}`;
  } else {
    document.cookie = `accessToken=; path=/; max-age=0; SameSite=Lax;${secure}`;
  }
}

// Pure utility — no component state dependency
function normalizeError(e: unknown): Error {
  if (e instanceof Error) return e;
  if (typeof e === "string") return new Error(e);
  try {
    const json = JSON.stringify(e);
    return new Error(json.length ? json : String(e));
  } catch {
    return new Error(String(e));
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Check for existing token and validate on mount
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const token = localStorage.getItem("accessToken");
        if (token) {
          const response = await fetch("/api/auth/verify", {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (response.ok) {
            const userData = await response.json();
            setUser(userData.user);
            setUserProfile(userData.user);
            // Ensure cookie is in sync with localStorage token so middleware
            // route-guards work correctly on navigations and hard refreshes
            syncTokenCookie(token);
          } else {
            // Token invalid, try to refresh
            localStorage.removeItem("accessToken");
            syncTokenCookie(null);
            await attemptSilentRefresh();
          }
        } else {
          // No access token, try to refresh with HttpOnly cookie
          await attemptSilentRefresh();
        }
      } catch (error) {
        // Clear any stale tokens
        localStorage.removeItem("accessToken");
        syncTokenCookie(null);
      } finally {
        setLoading(false);
      }
    };

    // Silent refresh helper that doesn't throw errors on failure
    const attemptSilentRefresh = async () => {
      try {
        const response = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
        });

        if (response.ok) {
          const data = await response.json();
          localStorage.setItem("accessToken", data.accessToken);
          syncTokenCookie(data.accessToken);
          setUser(data.user);
          setUserProfile(data.user);
        }
        // If refresh fails, just stay logged out (don't throw)
      } catch (error) {
        // Silent failure - user just stays logged out
      }
    };

    initializeAuth();
  }, []);

  // normalizeError moved to module scope for stability

  async function signIn(email: string, password: string) {
    console.warn("[AUTH] Starting signin for:", email);
    try {
      const response = await fetch("/api/auth/signin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
        credentials: "include", // Include cookies for HttpOnly refresh token
      });

      console.warn("[AUTH] Signin response status:", response.status);

      if (!response.ok) {
        const error = await response.json();
        console.error("[AUTH] Signin failed:", error);
        throw new Error(error.message || error.error || "Sign in failed");
      }

      const data = await response.json();
      console.warn("[AUTH] Signin successful for userId:", data.user?.id);

      // Store access token only (refresh token is now HttpOnly cookie)
      localStorage.setItem("accessToken", data.accessToken);
      syncTokenCookie(data.accessToken);

      // Set user state
      setUser(data.user);
      setUserProfile(data.user);

      return {
        userType: data.user.userType,
        firstName: data.user.firstName,
      };
    } catch (error) {
      console.error("[AUTH] SignIn error:", error);
      // Error will be handled by the calling component
      throw normalizeError(error);
    }
  }

  async function signUp(data: SignUpData) {
    console.warn("[AUTH] Starting signup for:", data.email);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
        credentials: "include", // Include cookies for HttpOnly refresh token
      });

      console.warn("[AUTH] Registration response status:", response.status);

      if (!response.ok) {
        const error = await response.json();
        console.error("[AUTH] Registration failed:", error);
        throw new Error(error.message || error.error || "Registration failed");
      }

      const responseData = await response.json();
      console.warn("[AUTH] Registration successful for userId:", responseData.user?.id);

      // Store access token (refresh token is HttpOnly cookie)
      localStorage.setItem("accessToken", responseData.accessToken);
      syncTokenCookie(responseData.accessToken);

      // Set user state
      setUser(responseData.user);
      setUserProfile(responseData.user);

      return {
        userType: responseData.user.userType,
        firstName: responseData.user.firstName,
      };
    } catch (error) {
      console.error("[AUTH] Registration error:", error);
      throw normalizeError(error);
    }
  }

  async function signInWithGoogle(): Promise<{
    userType: UserProfile["userType"];
    firstName: string;
  }> {
    console.warn("[AUTH] Initiating Google Sign In...");
    // Google OAuth uses a full-page redirect flow.
    // The page will navigate away; the callback page handles the return.
    window.location.href = "/api/auth/google";
    // Return a never-resolving promise since the page will redirect away.
    // The caller should not await this or try to handle success/error inline.
    return new Promise(() => {});
  }

  async function signInWithFacebook(): Promise<{
    userType: UserProfile["userType"];
    firstName: string;
  }> {
    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID;
    if (!appId) {
      console.error(
        "🔴 [AUTH] Facebook App ID not configured in environment variables",
      );
      throw new Error("Facebook login is not configured");
    }

    try {
      // Load Facebook SDK if not already loaded
      if (!(window as any).FB) {
        await new Promise<void>((resolve, reject) => {
          (window as any).fbAsyncInit = function () {
            (window as any).FB.init({
              appId: appId,
              cookie: true,
              xfbml: true,
              version: "v18.0",
            });
            resolve();
          };

          const script = document.createElement("script");
          script.src = "https://connect.facebook.net/en_US/sdk.js";
          script.async = true;
          script.defer = true;
          script.onerror = () =>
            reject(new Error("Failed to load Facebook SDK"));
          document.body.appendChild(script);
        });
      } else {
        // Just re-init if needed or assume initialized
        // Safest to re-init just in case
        (window as any).FB.init({
          appId: appId,
          cookie: true,
          xfbml: true,
          version: "v18.0",
        });
      }

      return new Promise((resolve, reject) => {
        (window as any).FB.login(
          async (response: any) => {
            if (response.authResponse) {
              console.warn("[AUTH] Facebook login successful client-side, verifying with backend...");
              try {
                const { accessToken, userID } = response.authResponse;

                const apiResponse = await fetch("/api/auth/facebook", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({ accessToken, userId: userID }),
                  credentials: "include",
                });

                if (!apiResponse.ok) {
                  const error = await apiResponse.json();
                  throw new Error(
                    error.error ||
                      error.message ||
                      "Facebook authentication failed",
                  );
                }

                const data = await apiResponse.json();
                console.warn("[AUTH] Facebook backend verification OK for:", data.user?.email);

                // Store access token
                localStorage.setItem("accessToken", data.accessToken);
                syncTokenCookie(data.accessToken);

                // Update user state
                setUser(data.user);
                setUserProfile(data.user);

                resolve({
                  userType: data.user.userType,
                  firstName: data.user.firstName,
                });
              } catch (err) {
                console.error(
                  "[AUTH] Facebook backend verification error:",
                  err,
                );
                reject(err);
              }
            } else {
              console.warn("[AUTH] User cancelled Facebook login");
              reject(new Error("User cancelled login"));
            }
          },
          { scope: "public_profile,email" },
        );
      });
    } catch (error) {
      console.error("🔴 [AUTH] Facebook sign-in error:", error);
      throw normalizeError(error);
    }
  }

  async function resetPassword(email: string) {
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Password reset failed");
      }
    } catch (error) {
      console.error("Password reset error:", error);
      throw normalizeError(error);
    }
  }

  async function changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) throw new Error("Not authenticated");

      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to change password");
      }

      // Clear tokens — user must sign in again
      localStorage.removeItem("accessToken");
      syncTokenCookie(null);
      setUser(null);
      setUserProfile(null);
    } catch (error) {
      console.error("Change password error:", error);
      throw normalizeError(error);
    }
  }

  async function refreshToken() {
    try {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include", // Include HttpOnly cookies
      });

      if (!response.ok) {
        // Refresh failed, clear tokens and redirect to login
        localStorage.removeItem("accessToken");
        syncTokenCookie(null);
        setUser(null);
        setUserProfile(null);
        throw new Error("Session expired");
      }

      const data = await response.json();

      // Update access token (refresh token is automatically updated in HttpOnly cookie)
      localStorage.setItem("accessToken", data.accessToken);
      syncTokenCookie(data.accessToken);

      // Update user state
      setUser(data.user);
      setUserProfile(data.user);
    } catch (error) {
      console.error("Token refresh error:", error);
      // Clear local state on refresh failure
      localStorage.removeItem("accessToken");
      syncTokenCookie(null);
      setUser(null);
      setUserProfile(null);
      throw normalizeError(error);
    }
  }

  async function signOut() {
    console.warn("[AUTH] Starting signout...");
    try {
      // Call backend to invalidate tokens and clear HttpOnly cookie
      await fetch("/api/auth/signout", {
        method: "POST",
        credentials: "include", // Include HttpOnly cookies
      });

      // Clear access token from localStorage
      localStorage.removeItem("accessToken");
      syncTokenCookie(null);

      // Clear user state
      setUser(null);
      setUserProfile(null);
      console.warn("[AUTH] Signout completed");
    } catch (error) {
      console.error("[AUTH] Sign out error:", error);
      // Still clear local state even if backend call fails
      localStorage.removeItem("accessToken");
      syncTokenCookie(null);
      setUser(null);
      setUserProfile(null);
      throw normalizeError(error);
    }
  }

  async function refreshUserProfile() {
    console.warn("[AUTH] Refreshing user profile...");
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.warn("[AUTH] No access token, cannot refresh profile");
        return;
      }

      const response = await fetch("/api/auth/verify", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const userData = await response.json();
        console.warn("[AUTH] User profile refreshed for userId:", userData.user?.id);
        setUser(userData.user);
        setUserProfile(userData.user);
        // CRITICAL: Sync token to cookie so middleware route-protection sees the new role
        syncTokenCookie(token);
      } else {
        console.warn("[AUTH] Failed to refresh user profile, status:", response.status);
        // Don't clear tokens here - just log the failure
      }
    } catch (error) {
      console.error("🔴 [AUTH] Error refreshing user profile:", error);
      throw normalizeError(error);
    }
  }

  // Keep a ref to the latest function versions so the memoised value
  // object only changes when user/userProfile/loading change, NOT when
  // the functions are re-created. This prevents the entire consumer
  // tree from re-rendering on every auth state setter call.
  const fns = useRef({ signIn, signUp, signInWithGoogle, signInWithFacebook, signOut, resetPassword, changePassword, refreshToken, refreshUserProfile });
  fns.current = { signIn, signUp, signInWithGoogle, signInWithFacebook, signOut, resetPassword, changePassword, refreshToken, refreshUserProfile };

  const value = useMemo<AuthContextType>(() => ({
    user,
    userProfile,
    loading,
    signIn: (...a: Parameters<typeof signIn>) => fns.current.signIn(...a),
    signUp: (...a: Parameters<typeof signUp>) => fns.current.signUp(...a),
    signInWithGoogle: () => fns.current.signInWithGoogle(),
    signInWithFacebook: () => fns.current.signInWithFacebook(),
    signOut: () => fns.current.signOut(),
    resetPassword: (...a: Parameters<typeof resetPassword>) => fns.current.resetPassword(...a),
    changePassword: (...a: Parameters<typeof changePassword>) => fns.current.changePassword(...a),
    refreshToken: () => fns.current.refreshToken(),
    refreshUserProfile: () => fns.current.refreshUserProfile(),
  }), [user, userProfile, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    // During SSR, throw error
    if (typeof window === "undefined") {
      throw new Error("useAuth must be used within an AuthProvider");
    }
    // On client during hydration, return safe defaults
    console.warn("[useAuth] Context not available yet, using defaults");
    return {
      user: null,
      userProfile: null,
      loading: true,
      signUp: async () => ({ userType: "customer" as const, firstName: "" }),
      signIn: async () => ({ userType: "customer" as const, firstName: "" }),
      signInWithGoogle: async () => ({
        userType: "customer" as const,
        firstName: "",
      }),
      signInWithFacebook: async () => ({
        userType: "customer" as const,
        firstName: "",
      }),
      signOut: async () => {},
      resetPassword: async () => {},
      changePassword: async () => {},
      refreshToken: async () => {},
      refreshUserProfile: async () => {},
    };
  }
  return context;
}
