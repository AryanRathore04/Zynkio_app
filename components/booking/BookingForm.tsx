"use client";

import React, { useState, useRef } from "react";
import { BookingCalendar } from "./BookingCalendar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  ArrowLeft,
  CheckCircle,
  Clock,
  DollarSign,
  CreditCard,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { useRazorpay } from "@/hooks/useRazorpay";
import { useAuth } from "@/hooks/useAuth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CouponInput } from "./CouponInput";
import { useBehaviorTracking } from "@/hooks/useBehaviorTracking";
import { BookingTrustBar } from "./BookingTrustBar";

interface Service {
  _id: string;
  name: string;
  description: string;
  price: number;
  duration: number;
  category: string;
}

interface Vendor {
  _id: string;
  businessName: string;
  firstName: string;
  lastName: string;
}

interface BookingData {
  datetime: Date;
}

interface BookingFormProps {
  service: Service;
  vendor: Vendor;
  onBack?: () => void;
  onPaymentStart?: () => void;
}

enum BookingStep {
  CALENDAR = "calendar",
  DETAILS = "details",
  PAYMENT = "payment",
  CONFIRMATION = "confirmation",
}

export function BookingForm({
  service,
  vendor,
  onBack,
  onPaymentStart,
}: BookingFormProps) {
  const router = useRouter();
  const { userProfile } = useAuth();
  const { trackBooking } = useBehaviorTracking();
  const {
    processPayment,
    isProcessing: isPaymentProcessing,
    error: paymentError,
    clearError,
  } = useRazorpay();
  const [currentStep, setCurrentStep] = useState<BookingStep>(
    BookingStep.CALENDAR,
  );
  const [bookingData, setBookingData] = useState<BookingData | null>(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [bookingId, setBookingId] = useState<string | null>(null);

  // Ref to prevent double submission
  const isCreatingBookingRef = useRef(false);

  // Customer gender preference
  const [customerGender, setCustomerGender] = useState<"male" | "female" | "other" | "">("");

  // Coupon state
  const [appliedCoupon, setAppliedCoupon] = useState<{
    couponId: string;
    couponCode: string;
    discountAmount: number;
    finalAmount: number;
  } | null>(null);

  // Calculate pricing (GST-based model)
  const displayPrice = service.price; // Display/MRP price
  const GST_RATE = 18;
  const discountAmount = appliedCoupon?.discountAmount || 0;
  const discountedPrice = displayPrice - discountAmount;
  const gstAmount = Math.round(discountedPrice * (GST_RATE / 100));
  // Always compute totalPrice from GST engine — never trust coupon's finalAmount (it excludes GST)
  const totalPrice = discountedPrice + gstAmount;

  const handleCalendarSelect = (data: BookingData) => {
    setBookingData(data);
    setCurrentStep(BookingStep.DETAILS);
  };

  const handleBackToCalendar = () => {
    setCurrentStep(BookingStep.CALENDAR);
  };

  const handleBackToDetails = () => {
    setCurrentStep(BookingStep.DETAILS);
  };

  const handleConfirmBooking = async () => {
    if (!bookingData) return;

    // Prevent double submission
    if (isCreatingBookingRef.current) {
      console.warn(
        "[BookingForm] Booking creation already in progress, ignoring duplicate request",
      );
      return;
    }

    isCreatingBookingRef.current = true;
    setLoading(true);

    try {
      // ✅ STEP 1: PRE-VALIDATE BOOKING (Race condition prevention)
      console.warn("[BookingForm] Pre-validating booking availability...");
      const validationResponse = await fetch("/api/bookings/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          serviceId: service._id,
          datetime: bookingData.datetime.toISOString(),
        }),
      });

      const validationResult = await validationResponse.json();

      if (!validationResult.valid) {
        // Booking cannot proceed - show specific error
        toast({
          title: "Booking Unavailable",
          description:
            validationResult.message || "This time slot is no longer available",
          variant: "destructive",
        });
        isCreatingBookingRef.current = false;
        setLoading(false);
        return;
      }

      console.warn("[BookingForm] Validation passed, proceeding with booking...");

      // ✅ STEP 2: CREATE BOOKING (validation passed)
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({
          serviceId: service._id,
          datetime: bookingData.datetime.toISOString(),
          notes: notes.trim() || undefined,
          customerGender: customerGender || undefined,
          // Include coupon data if applied (backend re-validates and recalculates)
          couponId: appliedCoupon?.couponId,
          couponCode: appliedCoupon?.couponCode,
          // SECURITY: Do NOT send price data — backend calculates all amounts
          // originalPrice, discountAmount, totalPrice are derived server-side
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to create booking");
      }

      if (result.success && result.id) {
        // Store booking ID immediately
        const newBookingId = result.id;
        setBookingId(newBookingId);

        // Move to payment step WITHOUT reloading
        setCurrentStep(BookingStep.PAYMENT);

        toast({
          title: "Booking Created!",
          description: "Please proceed to payment to confirm your booking.",
        });

        // Log success for debugging
        console.warn("[BookingForm] Booking created successfully:", newBookingId);

        // Track booking creation for recommendation engine
        trackBooking("booking_created", {
          bookingId: newBookingId,
          vendorId: vendor._id,
          serviceId: service._id,
          totalPrice: service.price,
        });
      } else {
        throw new Error(result.error || "Booking creation failed");
      }
    } catch (error) {
      console.error("Booking error:", error);

      let errorTitle = "Booking Failed";
      let errorDescription = "Please try again";
      let shouldRedirect = false;

      if (error instanceof Error) {
        const errorMsg = error.message.toLowerCase();

        // Time slot conflict
        if (
          errorMsg.includes("already booked") ||
          errorMsg.includes("conflict") ||
          errorMsg.includes("time slot")
        ) {
          errorTitle = "Time Slot Unavailable";
          errorDescription =
            "This time slot has been taken. Please choose another time.";
        }
        // Authentication issues
        else if (
          errorMsg.includes("unauthorized") ||
          errorMsg.includes("authentication") ||
          errorMsg.includes("token")
        ) {
          errorTitle = "Session Expired";
          errorDescription = "Your session has expired. Please sign in again.";
          shouldRedirect = true;
        }
        // Network/connection errors
        else if (
          errorMsg.includes("network") ||
          errorMsg.includes("fetch") ||
          errorMsg.includes("connection")
        ) {
          errorTitle = "Connection Error";
          errorDescription =
            "Unable to connect to server. Check your internet connection and try again.";
        }
        // Service unavailable
        else if (
          errorMsg.includes("service") &&
          errorMsg.includes("unavailable")
        ) {
          errorTitle = "Service Unavailable";
          errorDescription =
            "The selected service is currently unavailable. Please try again later.";
        }
        // Vendor inactive
        else if (
          errorMsg.includes("vendor") &&
          (errorMsg.includes("inactive") || errorMsg.includes("closed"))
        ) {
          errorTitle = "Vendor Unavailable";
          errorDescription =
            "This salon is currently not accepting bookings. Please try another salon.";
        }
        // Past datetime
        else if (errorMsg.includes("past") || errorMsg.includes("future")) {
          errorTitle = "Invalid Date/Time";
          errorDescription =
            "Please select a future date and time for your booking.";
        }
        // Generic error with message
        else {
          errorDescription =
            error.message || "An unexpected error occurred. Please try again.";
        }
      }

      toast({
        title: errorTitle,
        description: errorDescription,
        variant: "destructive",
      });

      // Redirect to signin if authentication failed
      if (shouldRedirect) {
        setTimeout(() => {
          router.push("/signin");
        }, 2000);
      }
    } finally {
      setLoading(false);
      isCreatingBookingRef.current = false; // Reset the flag
    }
  };

  const handleProceedToPayment = async () => {
    if (!bookingId) {
      toast({
        title: "Error",
        description: "Booking ID not found. Please try again.",
        variant: "destructive",
      });
      return;
    }

    clearError();

    // Close the booking dialog before opening Razorpay
    if (onPaymentStart) {
      onPaymentStart();
    }

    try {
      await processPayment(bookingId, {
        name: userProfile ? `${userProfile.firstName} ${userProfile.lastName}`.trim() : undefined,
        email: userProfile?.email || undefined,
        phone: userProfile?.phone || undefined,
      });
      // Payment success is handled in useRazorpay hook (redirects to booking-success page)
    } catch (error) {
      console.error("Payment error:", error);
      // Error is already set in the hook
    }
  };

  const handleGoToBookings = () => {
    router.push("/bookings");
  };

  const handleBookAnother = () => {
    setCurrentStep(BookingStep.CALENDAR);
    setBookingData(null);
    setNotes("");
    setBookingId(null);
  };

  return (
    <div className="w-full space-y-4 sm:space-y-6">
      {/* Service Info Header */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex-1">
              <CardTitle className="text-xl sm:text-2xl">
                {service.name}
              </CardTitle>
              <CardDescription className="text-base sm:text-lg mt-1">
                at {vendor.businessName}
              </CardDescription>
              <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-3">
                <Badge
                  variant="secondary"
                  className="flex items-center gap-1 text-xs sm:text-sm"
                >
                  <Clock className="h-3 w-3" />
                  {service.duration} min
                </Badge>
                <Badge
                  variant="secondary"
                  className="flex items-center gap-1 text-xs sm:text-sm"
                >
                  <DollarSign className="h-3 w-3" />₹{service.price}
                </Badge>
                <Badge variant="outline" className="text-xs sm:text-sm">
                  {service.category}
                </Badge>
              </div>
            </div>
            {onBack && (
              <Button
                variant="outline"
                onClick={onBack}
                size="sm"
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
            )}
          </div>
          {service.description && (
            <p className="text-muted-foreground mt-4 text-sm sm:text-base">
              {service.description}
            </p>
          )}
        </CardHeader>
      </Card>

      {/* Step Content */}
      {currentStep === BookingStep.CALENDAR && (
        <BookingCalendar
          serviceId={service._id}
          vendorId={vendor._id}
          service={service}
          onBookingSelect={handleCalendarSelect}
        />
      )}

      {currentStep === BookingStep.DETAILS && bookingData && (
        <>
        {/* Trust signals to reduce booking abandonment */}
        <BookingTrustBar vendorId={vendor._id} servicePrice={service.price} />

        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-xl">
              Booking Details
            </CardTitle>
            <CardDescription className="text-sm sm:text-base">
              Confirm your booking details and add any special notes
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 sm:space-y-6 p-4 sm:p-6">
            {/* Booking Summary */}
            <div className="p-3 sm:p-4 bg-muted rounded-lg">
              <h3 className="font-semibold mb-2 text-sm sm:text-base">
                Booking Summary
              </h3>
              <div className="space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between gap-2">
                  <span>Service:</span>
                  <span className="font-medium text-right">{service.name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Date & Time:</span>
                  <span className="font-medium text-right">
                    {format(bookingData.datetime, "MMM d, yyyy")} at{" "}
                    {format(bookingData.datetime, "h:mm a")}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Duration:</span>
                  <span className="font-medium">
                    {service.duration} minutes
                  </span>
                </div>
                <div className="flex justify-between text-sm sm:text-base pt-2 border-t">
                  <span>Service Price:</span>
                  <span>₹{displayPrice}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span>Discount ({appliedCoupon?.couponCode}):</span>
                    <span>-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs sm:text-sm text-muted-foreground">
                  <span>GST ({GST_RATE}%):</span>
                  <span>₹{gstAmount}</span>
                </div>
                <div className="flex justify-between text-base sm:text-lg font-semibold pt-2 border-t">
                  <span>Total Amount:</span>
                  <span>₹{totalPrice}</span>
                </div>
              </div>
            </div>

            {/* Coupon Input */}
            <CouponInput
              bookingAmount={displayPrice}
              vendorId={vendor._id}
              serviceId={service._id}
              serviceCategory={service.category}
              bookingDate={bookingData.datetime}
              onCouponApplied={(data) => {
                setAppliedCoupon(data);
                toast({
                  title: "Coupon Applied!",
                  description: `You saved ₹${data.discountAmount}`,
                });
              }}
              onCouponRemoved={() => {
                setAppliedCoupon(null);
                toast({
                  title: "Coupon Removed",
                  description: "Discount has been removed from your booking",
                });
              }}
            />

            {/* Customer Gender */}
            <div className="space-y-2">
              <label className="text-xs sm:text-sm font-medium">
                Your Gender <span className="text-muted-foreground">(optional)</span>
              </label>
              <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Gender selection">
                {(["female", "male", "other"] as const).map((g) => (
                  <Button
                    key={g}
                    type="button"
                    variant={customerGender === g ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCustomerGender(g)}
                    className="capitalize"
                    aria-pressed={customerGender === g}
                    role="radio"
                    aria-checked={customerGender === g}
                  >
                    {g}
                  </Button>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <label htmlFor="notes" className="text-xs sm:text-sm font-medium">
                Additional Notes (Optional)
              </label>
              <Textarea
                id="notes"
                placeholder="Any special requests or notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                rows={3}
                className="text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {notes.length}/500 characters
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
              <Button
                variant="outline"
                onClick={handleBackToCalendar}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <Button
                onClick={handleConfirmBooking}
                disabled={loading}
                className="flex-1"
              >
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Confirm Booking
              </Button>
            </div>
          </CardContent>
        </Card>
        </>
      )}

      {currentStep === BookingStep.PAYMENT && bookingData && bookingId && (
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-xl">Payment</CardTitle>
            <CardDescription className="text-sm sm:text-base">
              Complete your payment to confirm the booking
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 sm:space-y-6 p-4 sm:p-6">
            {/* Payment Error Alert */}
            {paymentError && (
              <Alert variant="destructive">
                <AlertTitle>Payment Error</AlertTitle>
                <AlertDescription className="text-sm">
                  {paymentError}
                </AlertDescription>
              </Alert>
            )}

            {/* Booking Summary for Payment */}
            <div className="p-3 sm:p-4 bg-muted rounded-lg">
              <h3 className="font-semibold mb-3 text-sm sm:text-base">
                Payment Summary
              </h3>
              <div className="space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between gap-2">
                  <span>Booking ID:</span>
                  <span className="font-medium font-mono text-xs break-all">
                    {bookingId}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Service:</span>
                  <span className="font-medium text-right">{service.name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Vendor:</span>
                  <span className="font-medium text-right">
                    {vendor.businessName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Date & Time:</span>
                  <span className="font-medium text-right">
                    {format(bookingData.datetime, "MMM d, yyyy")} at{" "}
                    {format(bookingData.datetime, "h:mm a")}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Duration:</span>
                  <span className="font-medium">{service.duration} min</span>
                </div>
                <div className="border-t pt-2 mt-2">
                  <div className="flex justify-between">
                    <span>Service Price:</span>
                    <span>₹{displayPrice}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>Discount ({appliedCoupon?.couponCode}):</span>
                      <span>-₹{discountAmount}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>GST ({GST_RATE}%):</span>
                    <span>₹{gstAmount}</span>
                  </div>
                  <div className="flex justify-between text-base sm:text-lg font-semibold pt-2 border-t mt-2">
                    <span>Total to Pay:</span>
                    <span>₹{totalPrice}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Information */}
            <div className="p-3 sm:p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="flex items-start gap-2 sm:gap-3">
                <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-1 flex-1 min-w-0">
                  <h4 className="font-semibold text-blue-900 dark:text-blue-100 text-sm sm:text-base">
                    Secure Payment with Razorpay
                  </h4>
                  <p className="text-xs sm:text-sm text-blue-800 dark:text-blue-200">
                    Your payment is processed securely through Razorpay. We
                    support all major payment methods.
                  </p>
                  <ul className="text-xs text-blue-700 dark:text-blue-300 list-disc list-inside mt-2 space-y-1">
                    <li>100% secure and encrypted</li>
                    <li>No card details stored</li>
                    <li>Instant confirmation</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Payment Terms */}
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                <strong>Note:</strong> By proceeding with payment, you agree to
                our{" "}
                <a href="/privacy" className="text-primary hover:underline">
                  Terms of Service
                </a>{" "}
                and Cancellation Policy.
              </p>
              <p>
                Cancellations made more than 2 hours before the appointment are
                eligible for a full refund.
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
              <Button
                variant="outline"
                onClick={handleBackToDetails}
                disabled={isPaymentProcessing}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <Button
                onClick={handleProceedToPayment}
                disabled={isPaymentProcessing}
                className="flex-1 bg-green-600 hover:bg-green-700 text-sm sm:text-base"
              >
                {isPaymentProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4 mr-2" />
                    Pay ₹{totalPrice}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {currentStep === BookingStep.CONFIRMATION && bookingId && (
        <Card>
          <CardContent className="pt-6 p-4 sm:p-6">
            <div className="text-center space-y-4">
              <CheckCircle className="h-12 w-12 sm:h-16 sm:w-16 text-green-500 mx-auto" />
              <div>
                <h2 className="text-xl sm:text-2xl font-bold">
                  Booking Confirmed!
                </h2>
                <p className="text-muted-foreground mt-2 text-sm sm:text-base">
                  Your booking has been successfully created and is pending
                  confirmation.
                </p>
              </div>

              {bookingData && (
                <div className="p-3 sm:p-4 bg-muted rounded-lg max-w-md mx-auto">
                  <h3 className="font-semibold mb-2 text-sm sm:text-base">
                    Booking Details
                  </h3>
                  <div className="space-y-1 text-xs sm:text-sm text-left">
                    <div className="flex justify-between gap-2">
                      <strong>Booking ID:</strong>
                      <span className="break-all text-right">{bookingId}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <strong>Service:</strong>
                      <span className="text-right">{service.name}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <strong>Date & Time:</strong>
                      <span className="text-right">
                        {format(
                          bookingData.datetime,
                          "MMM d, yyyy 'at' h:mm a",
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <strong>Duration:</strong>
                      <span>{service.duration} minutes</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <strong>Total:</strong>
                      <span>₹{totalPrice}</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
                <Button
                  variant="outline"
                  onClick={handleBookAnother}
                  className="w-full sm:w-auto"
                >
                  Book Another
                </Button>
                <Button
                  onClick={handleGoToBookings}
                  className="w-full sm:w-auto"
                >
                  View My Bookings
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
