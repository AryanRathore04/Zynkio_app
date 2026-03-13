"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AirbnbHeader } from "@/components/nav/airbnb-header";
import { BottomNav } from "@/components/nav/bottom-nav";
import { ReviewForm } from "@/components/reviews";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Star, Calendar, Clock, Loader2, CheckCircle } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "@/hooks/use-toast";
import { AppScrollArea } from "@/components/ui/AppScrollArea";

interface EligibleBooking {
  id: string;
  serviceId: string;
  datetime: string;
  totalPrice: number;
  vendorName?: string;
  serviceName?: string;
}

interface BookingWithDetails extends EligibleBooking {
  vendorId: string;
  vendorName: string;
  serviceName: string;
}

export default function PendingReviewsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [eligibleBookings, setEligibleBookings] = useState<
    BookingWithDetails[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] =
    useState<BookingWithDetails | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.push("/signin");
      return;
    }

    fetchEligibleBookings();
  }, [user, authLoading, router]);

  const fetchEligibleBookings = async () => {
    setLoading(true);
    setError(null);

    try {
      // Fetch all completed bookings
      const bookingsResponse = await fetch("/api/bookings", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      });

      if (!bookingsResponse.ok) {
        throw new Error("Failed to fetch bookings");
      }

      const bookingsData = await bookingsResponse.json();
      const completedBookings = bookingsData.bookings.filter(
        (b: any) => b.status === "completed" && b.paymentStatus === "paid",
      );

      // Check eligibility for all completed bookings in a single batch request
      const eligibleList: BookingWithDetails[] = [];
      const bookingIdList = completedBookings.map((b: any) => b._id).join(",");

      if (bookingIdList) {
        try {
          const eligibilityResponse = await fetch(
            `/api/reviews/eligible?bookingIds=${bookingIdList}`,
          );
          const eligibilityData = await eligibilityResponse.json();

          if (eligibilityData.success && eligibilityData.results) {
            for (const booking of completedBookings) {
              const result = eligibilityData.results[booking._id];
              if (result?.eligible) {
                eligibleList.push({
                  id: booking._id,
                  serviceId: booking.serviceId._id,
                  serviceName: booking.serviceId.name,
                  datetime: booking.datetime,
                  totalPrice: booking.totalPrice,
                  vendorId: booking.vendorId._id,
                  vendorName: booking.vendorId.businessName,
                });
              }
            }
          }
        } catch (err) {
          console.error("Error checking batch eligibility:", err);
        }
      }

      setEligibleBookings(eligibleList);
    } catch (err: any) {
      setError(err.message || "Failed to load pending reviews");
    } finally {
      setLoading(false);
    }
  };

  const handleWriteReview = (booking: BookingWithDetails) => {
    setSelectedBooking(booking);
    setReviewDialogOpen(true);
  };

  const handleReviewSuccess = () => {
    setReviewDialogOpen(false);
    setSelectedBooking(null);
    fetchEligibleBookings(); // Refresh the list
    toast({
      title: "Review Submitted!",
      description: "Thank you for sharing your experience",
    });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AirbnbHeader />
        <div className="container mx-auto px-4 py-8 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <AirbnbHeader />

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Pending Reviews
          </h1>
          <p className="text-gray-600">
            Share your experience to help others make informed decisions
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {eligibleBookings.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              All Caught Up!
            </h2>
            <p className="text-gray-600 mb-6">
              You don&apos;t have any pending reviews at the moment.
            </p>
            <Button onClick={() => router.push("/bookings")}>
              View Bookings
            </Button>
          </div>
        ) : (
          <>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-2 mb-1">
                <Star className="h-5 w-5 text-blue-600" />
                <p className="font-semibold text-blue-900">
                  {eligibleBookings.length} Review
                  {eligibleBookings.length !== 1 ? "s" : ""} Pending
                </p>
              </div>
              <p className="text-sm text-blue-700">
                Help others by sharing your honest feedback about these services
              </p>
            </div>

            <div className="space-y-4">
              {eligibleBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="bg-white rounded-lg shadow-sm p-6 border border-gray-200 hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">
                        {booking.serviceName}
                      </h3>
                      <p className="text-sm text-gray-600">
                        at {booking.vendorName}
                      </p>
                    </div>
                    <Button
                      onClick={() => handleWriteReview(booking)}
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      <Star className="h-4 w-4 mr-2" />
                      Write Review
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>
                        {format(new Date(booking.datetime), "MMM dd, yyyy")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>
                        {formatDistanceToNow(new Date(booking.datetime), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      <BottomNav />

      {/* Review Dialog */}
      {selectedBooking && (
        <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh]">
            <DialogHeader>
              <DialogTitle>Review {selectedBooking.serviceName}</DialogTitle>
              <DialogDescription className="text-sm text-gray-600">
                at {selectedBooking.vendorName}
              </DialogDescription>
            </DialogHeader>
            <AppScrollArea maxHeight="calc(90vh - 120px)">
              <ReviewForm
                bookingId={selectedBooking.id}
                vendorId={selectedBooking.vendorId}
                onSuccess={handleReviewSuccess}
                onCancel={() => setReviewDialogOpen(false)}
              />
            </AppScrollArea>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
