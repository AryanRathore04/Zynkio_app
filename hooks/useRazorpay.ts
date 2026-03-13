"use client";

import React, { useCallback, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { clientLogger as logger } from "@/lib/logger";
import { BRAND } from "@/lib/brand";

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  image?: string;
  theme?: { color: string; backdrop_color?: string };
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  handler: (response: RazorpayResponse) => void;
  modal: {
    ondismiss: () => void;
    confirm_close?: boolean;
    escape?: boolean;
    animation?: boolean;
    backdropclose?: boolean;
  };
  retry?: {
    enabled: boolean;
    max_count?: number;
  };
  send_sms_hash?: boolean;
  remember_customer?: boolean;
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface CreateOrderResponse {
  success: boolean;
  orderId: string;
  amount: number;
  currency: string;
  key: string;
  bookingDetails: {
    serviceName: string;
    vendorName: string;
    datetime: string;
    displayPrice: number;
    discountAmount: number;
    gstAmount: number;
    totalAmount: number;
  };
}

interface PaymentError extends Error {
  code?: string;
  reason?: string;
}

interface UseRazorpayReturn {
  processPayment: (bookingId: string, userInfo?: { name?: string; email?: string; phone?: string }) => Promise<void>;
  isProcessing: boolean;
  error: string | null;
  clearError: () => void;
}

// Declare Razorpay on window object
declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => {
      open: () => void;
      on: (event: string, handler: (response: any) => void) => void;
    };
  }
}

export function useRazorpay(): UseRazorpayReturn {
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const loadRazorpayScript = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      // Guard against SSR/Edge rendering
      if (typeof window === "undefined") {
        console.warn("Window not available (SSR/Edge environment)");
        resolve(false);
        return;
      }

      // Check if Razorpay is already loaded
      if (typeof window.Razorpay !== "undefined") {
        resolve(true);
        return;
      }

      // Check if script is already being loaded
      // Guard document access (should not happen after window check, but being explicit)
      if (typeof document === "undefined") {
        resolve(false);
        return;
      }

      const existingScript = document.querySelector(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
      );
      if (existingScript) {
        console.warn("[Razorpay] Script is already being loaded");
        // Wait for it to load
        const checkLoaded = setInterval(() => {
          if (typeof window.Razorpay !== "undefined") {
            clearInterval(checkLoaded);
            console.warn("[Razorpay] Script loaded successfully");
            resolve(true);
          }
        }, 100);

        // Timeout after 10 seconds
        setTimeout(() => {
          clearInterval(checkLoaded);
          if (typeof window.Razorpay === "undefined") {
            console.error("Razorpay script load timeout");
            resolve(false);
          }
        }, 10000);
        return;
      }

      console.warn("[Razorpay] Loading script...");

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;

      script.onload = () => {
        console.warn("[Razorpay] Script loaded successfully");
        resolve(true);
      };

      script.onerror = (error) => {
        console.error("Failed to load Razorpay script:", error);
        // Remove failed script
        if (script.parentNode) {
          script.parentNode.removeChild(script);
        }
        resolve(false);
      };

      document.body.appendChild(script);
    });
  }, []);

  const createOrder = useCallback(
    async (bookingId: string): Promise<CreateOrderResponse> => {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        throw new Error("Please sign in to continue with payment");
      }

      console.warn("[Razorpay] Creating payment order for bookingId:", bookingId);

      const response = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ bookingId }),
      });

      console.warn("[Razorpay] Create order response status:", response.status);

      if (!response.ok) {
        const contentType = response.headers.get("content-type");
        console.error("Response content-type:", contentType);

        const responseText = await response.text();
        console.error("Raw response text:", responseText);

        let errorData;
        try {
          errorData = responseText ? JSON.parse(responseText) : {};
        } catch (e) {
          console.error("Failed to parse error response as JSON");
          errorData = { error: "Server error", details: responseText };
        }

        console.error("Create order error:", errorData);
        throw new Error(errorData.error || "Failed to create payment order");
      }

      const orderData = await response.json();
      console.warn("[Razorpay] Order created successfully:", orderData.orderId);
      return orderData;
    },
    [],
  );

  const verifyPayment = useCallback(
    async (
      paymentResponse: RazorpayResponse,
      bookingId: string,
    ): Promise<void> => {
      console.warn("[Razorpay] Verifying payment...", {
        paymentId: paymentResponse.razorpay_payment_id,
        orderId: paymentResponse.razorpay_order_id,
        signature: paymentResponse.razorpay_signature?.substring(0, 10) + "...",
        bookingId,
      });

      const token = localStorage.getItem("accessToken");
      if (!token) {
        console.error("No access token found for payment verification");
        throw new Error("Authentication required");
      }

      console.warn("[Razorpay] Sending verification request to server...");
      const response = await fetch("/api/payments/verify-signature", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...paymentResponse,
          bookingId,
        }),
      });

      console.warn("[Razorpay] Verification response status:", response.status);

      if (!response.ok) {
        const responseText = await response.text();
        console.error("Verification failed - raw response:", responseText);

        let errorData;
        try {
          errorData = responseText ? JSON.parse(responseText) : {};
        } catch (e) {
          console.error("Failed to parse error response");
          errorData = { error: "Server error", details: responseText };
        }

        console.error("Verification error data:", errorData);
        throw new Error(errorData.error || "Payment verification failed");
      }

      const result = await response.json();
      console.warn("[Razorpay] Verification result:", { success: result.success });

      if (!result.success) {
        throw new Error("Payment verification failed");
      }

      console.warn("[Razorpay] Payment verification successful!");
    },
    [],
  );

  const processPayment = useCallback(
    async (bookingId: string, userInfo?: { name?: string; email?: string; phone?: string }): Promise<void> => {
      if (isProcessing) {
        return;
      }

      setIsProcessing(true);
      setError(null);

      try {
        // Load Razorpay script with retry logic
        console.warn("[Razorpay] Attempting to load script...");
        let isScriptLoaded = await loadRazorpayScript();

        // Retry once if failed
        if (!isScriptLoaded) {
          console.warn("First attempt failed, retrying...");
          await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1 second
          isScriptLoaded = await loadRazorpayScript();
        }

        if (!isScriptLoaded) {
          throw new Error(
            "Failed to load payment gateway. Please check your internet connection and try again.",
          );
        }

        console.warn("[Razorpay] Script loaded, creating order...");

        // Create order
        const orderData = await createOrder(bookingId);

        logger.info("Payment order created", {
          orderId: orderData.orderId,
          bookingId,
          amount: orderData.amount,
        });

        // Initialize Razorpay with enhanced customization
        const options: RazorpayOptions = {
          key: orderData.key,
          amount: orderData.amount,
          currency: orderData.currency,
          order_id: orderData.orderId,
          name: BRAND.name,
          description: `Payment for ${orderData.bookingDetails.serviceName} at ${orderData.bookingDetails.vendorName}`,
          image: "/icons/icon-192x192.png", // Brand logo shown in Razorpay checkout
          theme: {
            color: "#3b82f6", // Primary blue color matching brand
            backdrop_color: "rgba(0,0,0,0.6)",
          },
          prefill: {
            name: userInfo?.name || "Customer",
            email: userInfo?.email || undefined,
            contact: userInfo?.phone || undefined,
          },
          notes: {
            bookingId,
            serviceName: orderData.bookingDetails.serviceName,
            vendorName: orderData.bookingDetails.vendorName,
          },
          retry: {
            enabled: true,
            max_count: 3, // Allow up to 3 payment retries within the same checkout
          },
          remember_customer: true, // Remember customer details for faster checkout
          send_sms_hash: true, // Auto-read OTP on Android
          handler: async (response: RazorpayResponse) => {
            try {
              // Retry verification up to 3 times for network failures
              let lastError: Error | null = null;
              for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                  await verifyPayment(response, bookingId);
                  lastError = null;
                  break; // Success — exit retry loop
                } catch (err) {
                  lastError = err instanceof Error ? err : new Error(String(err));
                  // Only retry on network/server errors, not validation errors
                  const isRetryable =
                    lastError.message.includes("Failed to fetch") ||
                    lastError.message.includes("NetworkError") ||
                    lastError.message.includes("Server error") ||
                    lastError.message.includes("Service temporarily unavailable");
                  
                  if (!isRetryable || attempt === 3) break;
                  
                  logger.warn(`Payment verification attempt ${attempt} failed, retrying...`, {
                    error: lastError.message,
                    paymentId: response.razorpay_payment_id,
                    bookingId,
                  });
                  await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
                }
              }

              if (lastError) {
                throw lastError;
              }

              logger.info("Payment completed successfully", {
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id,
                bookingId,
              });

              // Use Next.js router for navigation instead of window.location
              router.push(
                `/booking-success?id=${bookingId}&paymentId=${response.razorpay_payment_id}`,
              );
            } catch (error) {
              logger.error("Payment verification failed", {
                error: error instanceof Error ? error.message : String(error),
                paymentId: response.razorpay_payment_id,
                bookingId,
              });

              // Even if verification fails, the webhook will handle confirmation
              // Show a helpful message to the user
              setError(
                error instanceof Error
                  ? `${error.message}. Don't worry — if payment was deducted, your booking will be confirmed automatically within a few minutes.`
                  : "Payment verification failed. If payment was deducted, your booking will be confirmed automatically.",
              );
              setIsProcessing(false);
            }
          },
          modal: {
            ondismiss: () => {
              logger.info("Payment modal dismissed", { bookingId });
              setIsProcessing(false);
            },
            confirm_close: true, // Ask user to confirm before closing checkout
            escape: true, // Allow ESC key to close
            animation: true, // Enable smooth animations
            backdropclose: false, // Prevent accidental close by clicking backdrop
          },
        };

        // Safety check: Ensure Razorpay is available before instantiation
        if (
          typeof window === "undefined" ||
          typeof window.Razorpay === "undefined"
        ) {
          throw new Error(
            "Razorpay is not available. The payment gateway failed to load properly.",
          );
        }

        const razorpay = new window.Razorpay(options);

        // Handle payment failures
        razorpay.on("payment.failed", (response: any) => {
          logger.warn("Payment failed", {
            error: response.error,
            bookingId,
            orderId: orderData.orderId,
          });

          setError(
            response.error.description || "Payment failed. Please try again.",
          );
          setIsProcessing(false);
        });

        razorpay.open();
      } catch (error) {
        logger.error("Payment process failed", {
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined,
          bookingId,
        });

        console.error("Payment process failed - Full error:", error);

        setError(
          error instanceof Error
            ? error.message
            : "Payment failed. Please try again.",
        );
        setIsProcessing(false);
      }
    },
    [isProcessing, loadRazorpayScript, createOrder, verifyPayment],
  );

  // Preload Razorpay script when component mounts
  useEffect(() => {
    // Guard against SSR - only run in browser
    if (typeof window === "undefined") {
      return;
    }

    // Preload script in background
    loadRazorpayScript().then((loaded) => {
      if (loaded) {
        console.warn("[Razorpay] Preloaded successfully");
      } else {
        console.warn("Razorpay preload failed");
      }
    });
    // Empty deps to run once on mount - loadRazorpayScript is useCallback so stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    processPayment,
    isProcessing,
    error,
    clearError,
  };
}

// Helper hook to check if Razorpay is available
export function useRazorpayAvailable(): boolean {
  const [isAvailable, setIsAvailable] = useState(false);

  const checkAvailability = useCallback(() => {
    setIsAvailable(
      typeof window !== "undefined" && typeof window.Razorpay !== "undefined",
    );
  }, []);

  // Check on mount and when window loads
  useEffect(() => {
    checkAvailability();

    if (typeof window !== "undefined") {
      window.addEventListener("load", checkAvailability);
      return () => window.removeEventListener("load", checkAvailability);
    }
  }, [checkAvailability]);

  return isAvailable;
}
