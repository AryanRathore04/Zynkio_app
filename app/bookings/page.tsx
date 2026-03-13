"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { useRazorpay } from "@/hooks/useRazorpay";
import { AirbnbHeader } from "@/components/nav/airbnb-header";
import { BottomNav } from "@/components/nav/bottom-nav";
import { ReviewForm } from "@/components/reviews";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calendar,
  Clock,
  MapPin,
  DollarSign,
  Loader2,
  AlertCircle,
  CreditCard,
  Star,
  MessageSquare,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";

interface Booking {
  _id: string;
  serviceId: {
    _id: string;
    name: string;
    price: number;
    duration: number;
  } | null;
  vendorId: {
    _id: string;
    businessName: string;
    city?: string;
    businessAddress?: string;
  } | null;
  staffId?: {
    _id: string;
    firstName?: string;
    lastName?: string;
  } | null;
  datetime: string;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  paymentStatus?: "pending" | "paid" | "failed" | "refunded" | "refund_pending";
  totalPrice: number;
  notes?: string;
  createdAt: string;
}

const STATUS_COLORS = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
  no_show: "bg-accent text-foreground",
};

export default function BookingsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { processPayment, isProcessing: isPaymentProcessing } = useRazorpay();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payingBookingId, setPayingBookingId] = useState<string | null>(null);

  useEffect(() => {
    // Wait for auth to finish loading before checking user
    if (authLoading) {
      return;
    }

    // If auth is loaded and no user, redirect to signin
    if (!user) {
      router.push("/signin" as Route);
      return;
    }

    // User is authenticated, fetch bookings
    fetchBookings();
  }, [user, authLoading, router]);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setError(null);

      const token = localStorage.getItem("accessToken");

      const response = await fetch("/api/bookings", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      // CRITICAL: Handle 401 separately - auth error, not server error
      if (response.status === 401) {
        try {
          // Try to refresh the token
          const refreshResponse = await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "include",
          });

          if (refreshResponse.ok) {
            const refreshData = await refreshResponse.json();
            localStorage.setItem("accessToken", refreshData.accessToken);
            // Retry the bookings fetch with new token
            const retryResponse = await fetch("/api/bookings", {
              headers: {
                Authorization: `Bearer ${refreshData.accessToken}`,
              },
            });
            if (retryResponse.ok) {
              const result = await retryResponse.json();
              if (result.success) {
                const validBookings = (result.data.bookings || []).filter(
                  (booking: Booking) => {
                    const hasService =
                      booking.serviceId && booking.serviceId.name;
                    const hasVendor =
                      booking.vendorId && booking.vendorId.businessName;
                    if (!hasService || !hasVendor) {
                      return false;
                    }
                    return true;
                  },
                );
                setBookings(validBookings);
                return; // Success!
              }
            }
          }
          // Refresh failed - redirect to login
          toast({
            title: "Session Expired",
            description: "Please sign in again",
            variant: "destructive",
          });
          router.push("/signin?redirect=/bookings");
          return;
        } catch (refreshError) {
          console.error("Error during token refresh:", refreshError);
          router.push("/signin?redirect=/bookings");
          return;
        }
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Bookings API error response:", errorText);

        let errorData;
        try {
          errorData = JSON.parse(errorText);
        } catch (e) {
          errorData = { error: errorText };
        }

        throw new Error(errorData.error || "Failed to fetch bookings");
      }

      const result = await response.json();
      if (result.success) {
        // Filter out bookings with missing critical data
        const validBookings = (result.data.bookings || []).filter(
          (booking: Booking) => {
            // Check if required fields exist
            const hasService = booking.serviceId && booking.serviceId.name;
            const hasVendor = booking.vendorId && booking.vendorId.businessName;

            if (!hasService || !hasVendor) {
              return false;
            }

            return true;
          },
        );

        setBookings(validBookings);
      } else {
        throw new Error(result.error || "Failed to load bookings");
      }
    } catch (err) {
      console.error("Error fetching bookings:", err);
      setError(err instanceof Error ? err.message : "Failed to load bookings");
      toast({
        title: "Error",
        description: "Failed to load your bookings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePayNow = async (bookingId: string) => {
    setPayingBookingId(bookingId);
    try {
      await processPayment(bookingId);
      // Payment success is handled in useRazorpay hook (redirects to booking-success page)
    } catch (error) {
      console.error("Payment error:", error);
      toast({
        title: "Payment Failed",
        description:
          error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setPayingBookingId(null);
    }
  };

  const filterBookingsByStatus = (status: string[]) => {
    return bookings.filter((booking) => status.includes(booking.status));
  };

  const upcomingBookings = filterBookingsByStatus(["pending", "confirmed"]);
  const pastBookings = filterBookingsByStatus(["completed", "cancelled"]);

  // Show loading while auth is initializing
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AirbnbHeader />
        <main className="container mx-auto px-6 py-12">
          <div className="flex items-center justify-center min-h-[250px] sm:min-h-[400px]">
            <div className="text-center">
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Loading...</p>
            </div>
          </div>
        </main>
        <BottomNav activeTab="bookings" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AirbnbHeader />
        <main className="container mx-auto px-6 py-12">
          <div className="flex items-center justify-center min-h-[250px] sm:min-h-[400px]">
            <div className="text-center">
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Loading your bookings...</p>
            </div>
          </div>
        </main>
        <BottomNav activeTab="bookings" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <AirbnbHeader />
        <main className="container mx-auto px-6 py-12">
          <div className="flex items-center justify-center min-h-[250px] sm:min-h-[400px]">
            <div className="text-center max-w-md">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-foreground mb-2">
                Error Loading Bookings
              </h2>
              <p className="text-muted-foreground mb-4">{error}</p>
              <Button onClick={fetchBookings}>Try Again</Button>
            </div>
          </div>
        </main>
        <BottomNav activeTab="bookings" />
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <AirbnbHeader />
        <main className="container mx-auto px-6 py-12">
          <div className="text-center max-w-md mx-auto">
            <div className="w-24 h-24 bg-muted rounded-full flex items-center justify-center mx-auto mb-6">
              <Calendar className="h-12 w-12 text-muted-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-4">
              No bookings yet!
            </h1>
            <p className="text-muted-foreground mb-8">
              Time to book your first appointment and start your wellness
              journey.
            </p>
            <Button
              onClick={() => router.push("/salons" as Route)}
              className="bg-primary hover:bg-primary/90"
            >
              Browse Salons
            </Button>
          </div>
        </main>
        <BottomNav activeTab="bookings" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AirbnbHeader />

      <main className="container mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-8 max-w-4xl pt-mobile-header md:pt-8">
        <h1 className="text-3xl font-bold text-foreground mb-6">My Bookings</h1>

        <Tabs defaultValue="upcoming" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="upcoming">
              Upcoming ({upcomingBookings.length})
            </TabsTrigger>
            <TabsTrigger value="past">Past ({pastBookings.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-4">
            {upcomingBookings.length === 0 ? (
              <div className="text-center py-12">
                <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No upcoming bookings</p>
              </div>
            ) : (
              upcomingBookings.map((booking) => (
                <BookingCard
                  key={booking._id}
                  booking={booking}
                  onPayNow={handlePayNow}
                  isPaymentProcessing={payingBookingId === booking._id}
                  onCancelled={(id) =>
                    setBookings((prev) =>
                      prev.map((b) =>
                        b._id === id ? { ...b, status: "cancelled" } : b,
                      ),
                    )
                  }
                />
              ))
            )}
          </TabsContent>

          <TabsContent value="past" className="space-y-4">
            {pastBookings.length === 0 ? (
              <div className="text-center py-12">
                <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No past bookings</p>
              </div>
            ) : (
              pastBookings.map((booking) => (
                <BookingCard
                  key={booking._id}
                  booking={booking}
                  onPayNow={handlePayNow}
                  isPaymentProcessing={payingBookingId === booking._id}
                  onCancelled={(id) =>
                    setBookings((prev) =>
                      prev.map((b) =>
                        b._id === id ? { ...b, status: "cancelled" } : b,
                      ),
                    )
                  }
                />
              ))
            )}
          </TabsContent>
        </Tabs>
      </main>

      <BottomNav activeTab="bookings" />
    </div>
  );
}

function BookingCard({
  booking,
  onPayNow,
  isPaymentProcessing,
  onCancelled,
}: {
  booking: Booking;
  onPayNow: (bookingId: string) => Promise<void>;
  isPaymentProcessing: boolean;
  onCancelled?: (bookingId: string) => void;
}) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  // Check if user can review this booking
  useEffect(() => {
    const checkReviewEligibility = async () => {
      if (booking.status !== "completed" || booking.paymentStatus !== "paid") {
        return;
      }

      setCheckingEligibility(true);
      try {
        const response = await fetch(
          `/api/reviews/eligible?bookingId=${booking._id}`,
        );
        const data = await response.json();

        if (data.success) {
          setCanReview(data.eligible);
          setHasReviewed(!data.eligible && data.reason === "Already reviewed");
        }
      } catch (error) {
        console.error("Error checking review eligibility:", error);
      } finally {
        setCheckingEligibility(false);
      }
    };

    checkReviewEligibility();
  }, [booking._id, booking.status, booking.paymentStatus]);

  const handleReviewSuccess = () => {
    setReviewDialogOpen(false);
    setCanReview(false);
    setHasReviewed(true);
    toast({
      title: "Thank you!",
      description: "Your review has been published",
    });
  };

  const handleCancel = async () => {
    if (
      !confirm(
        "Are you sure you want to cancel this booking? This action cannot be undone.",
      )
    ) {
      return;
    }

    setCancelling(true);
    try {
      const response = await fetch(`/api/bookings/${booking._id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to cancel booking");
      }

      const result = await response.json();

      toast({
        title: "Booking Cancelled",
        description:
          result.booking.refundStatus === "refund_pending"
            ? "Your booking has been cancelled. Refund will be processed within 5-7 business days."
            : "Your booking has been cancelled successfully.",
      });

      // Update booking state without page reload
      onCancelled?.(booking._id);
    } catch (error) {
      console.error("Cancel booking error:", error);
      toast({
        title: "Cancellation Failed",
        description:
          error instanceof Error
            ? error.message
            : "Failed to cancel booking. Please try again or contact support.",
        variant: "destructive",
      });
    } finally {
      setCancelling(false);
    }
  };

  // Determine if booking can be cancelled
  const canCancel =
    (booking.status === "pending" || booking.status === "confirmed") &&
    new Date(booking.datetime) > new Date();

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-xl mb-1">
              {booking.serviceId?.name || "Service"}
            </CardTitle>
            <CardDescription className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {booking.vendorId?.businessName || "Vendor not available"}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 items-end">
            <Badge className={STATUS_COLORS[booking.status]}>
              {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
            </Badge>
            {booking.paymentStatus === "pending" &&
              booking.status === "pending" && (
                <Badge className="bg-orange-100 text-orange-800">
                  Payment Pending
                </Badge>
              )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>
              {format(new Date(booking.datetime), "EEEE, MMMM d, yyyy")}
            </span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>
              {format(new Date(booking.datetime), "h:mm a")} •{" "}
              {booking.serviceId?.duration || 0} min
            </span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground font-semibold">
            <DollarSign className="h-4 w-4" />
            <span>₹{booking.totalPrice}</span>
          </div>
        </div>

        {/* Pay Now button for pending payment bookings */}
        {booking.paymentStatus === "pending" &&
          booking.status === "pending" && (
            <div className="mt-4 pt-4 border-t">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-3">
                <p className="text-sm text-yellow-800 font-medium">
                  ⚠️ Payment Required
                </p>
                <p className="text-xs text-yellow-700 mt-1">
                  Complete your payment to confirm this booking
                </p>
              </div>
              <Button
                onClick={() => onPayNow(booking._id)}
                disabled={isPaymentProcessing}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                {isPaymentProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Processing Payment...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4 mr-2" />
                    Pay Now - ₹{booking.totalPrice}
                  </>
                )}
              </Button>
            </div>
          )}

        {/* Cancel button for eligible bookings */}
        {canCancel && booking.paymentStatus !== "pending" && (
          <div className="mt-4 pt-4 border-t">
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCancel}
              disabled={cancelling}
              className="w-full"
            >
              {cancelling && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Cancel Booking
            </Button>
          </div>
        )}

        {/* Message button for confirmed/completed bookings */}
        {(booking.status === "confirmed" || booking.status === "completed") && (
          <div className="mt-4 pt-4 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                router.push(`/messages?bookingId=${booking._id}` as Route)
              }
              className="w-full"
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              Message {booking.vendorId?.businessName || "Vendor"}
            </Button>
          </div>
        )}

        {/* Review CTA for completed bookings */}
        {booking.status === "completed" && booking.paymentStatus === "paid" && (
          <div className="mt-4 pt-4 border-t">
            {checkingEligibility ? (
              <div className="text-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground mx-auto" />
              </div>
            ) : canReview ? (
              <div className="space-y-2">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-sm text-blue-800 font-medium flex items-center gap-2">
                    <Star className="h-4 w-4" />
                    Share your experience
                  </p>
                  <p className="text-xs text-blue-700 mt-1">
                    Help others by reviewing this service
                  </p>
                </div>
                <Button
                  onClick={() => setReviewDialogOpen(true)}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  size="sm"
                >
                  <Star className="h-4 w-4 mr-2" />
                  Write Review
                </Button>
              </div>
            ) : hasReviewed ? (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <p className="text-sm text-green-800 font-medium flex items-center gap-2">
                  <Star className="h-4 w-4 fill-green-600" />
                  Review submitted
                </p>
              </div>
            ) : null}
          </div>
        )}
      </CardContent>

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="w-[95vw] sm:w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review {booking.serviceId?.name}</DialogTitle>
            <DialogDescription className="sr-only">
              Write a review for this service
            </DialogDescription>
          </DialogHeader>
          <ReviewForm
            bookingId={booking._id}
            vendorId={booking.vendorId?._id || ""}
            onSuccess={handleReviewSuccess}
            onCancel={() => setReviewDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
