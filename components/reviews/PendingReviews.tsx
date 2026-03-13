"use client";

import { useEffect, useState } from "react";
import { Star, Calendar, Clock, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReviewForm } from "./ReviewForm";
import { formatDistanceToNow, format } from "date-fns";

interface PendingReview {
  id: string;
  serviceId: string;
  datetime: string;
  totalPrice: number;
}

interface PendingReviewsProps {
  vendorId: string;
  vendorName?: string;
  onReviewSubmitted?: () => void;
}

export function PendingReviews({
  vendorId,
  vendorName,
  onReviewSubmitted,
}: PendingReviewsProps) {
  const [pendingBookings, setPendingBookings] = useState<PendingReview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null,
  );

  const fetchEligibleBookings = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/reviews/eligible?vendorId=${vendorId}`,
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to fetch eligible bookings");
      }

      setPendingBookings(result.eligibleBookings || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEligibleBookings();
  }, [vendorId]);

  const handleReviewSuccess = () => {
    setSelectedBookingId(null);
    fetchEligibleBookings();
    if (onReviewSubmitted) {
      onReviewSubmitted();
    }
  };

  if (isLoading) {
    return (
      <div className="border rounded-lg p-6 animate-pulse">
        <div className="h-4 bg-accent rounded w-1/3 mb-4" />
        <div className="h-4 bg-accent rounded w-2/3" />
      </div>
    );
  }

  if (error) {
    return null; // Silently fail - not critical
  }

  if (pendingBookings.length === 0) {
    return null; // Don't show anything if no pending reviews
  }

  // Show review form if a booking is selected
  if (selectedBookingId) {
    return (
      <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Write Your Review</h3>
        <ReviewForm
          bookingId={selectedBookingId}
          vendorId={vendorId}
          onSuccess={handleReviewSuccess}
          onCancel={() => setSelectedBookingId(null)}
        />
      </div>
    );
  }

  // Show pending bookings list
  return (
    <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <Star className="w-5 h-5 text-blue-600" />
        <h3 className="text-lg font-semibold text-blue-900">Pending Reviews</h3>
      </div>

      <p className="text-sm text-blue-700 mb-4">
        You have {pendingBookings.length} completed booking
        {pendingBookings.length !== 1 ? "s" : ""}
        {vendorName && ` with ${vendorName}`} that can be reviewed
      </p>

      <div className="space-y-3">
        {pendingBookings.map((booking) => (
          <div
            key={booking.id}
            className="bg-background rounded-lg p-4 border border-blue-200"
          >
            <div className="flex justify-between items-start mb-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {format(new Date(booking.datetime), "MMM dd, yyyy")}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>
                    {formatDistanceToNow(new Date(booking.datetime), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => setSelectedBookingId(booking.id)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                Write Review
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
