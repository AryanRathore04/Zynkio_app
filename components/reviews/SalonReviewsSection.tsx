"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Star, MessageSquare, ThumbsUp } from "lucide-react";
import { ReviewFormClient } from "./ReviewFormClient";
import { cn } from "@/lib/utils";

interface Review {
  _id: string;
  customerId: {
    firstName: string;
    lastName: string;
  };
  rating: number;
  reviewText: string;
  comment?: string; // Legacy field for backward compatibility
  createdAt: string;
  helpful?: number;
}

interface SalonReviewsSectionProps {
  salonId: string;
  salonName: string;
  canReview: boolean;
  bookingId?: string;
  reviews: Review[];
  averageRating: number;
  totalReviews: number;
}

export function SalonReviewsSection({
  salonId,
  salonName,
  canReview,
  bookingId,
  reviews,
  averageRating,
  totalReviews,
}: SalonReviewsSectionProps) {
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [localReviews, setLocalReviews] = useState(reviews);

  const handleReviewSuccess = () => {
    setShowReviewForm(false);
    // Refresh the page to show new review
    window.location.reload();
  };

  const handleWriteReviewClick = () => {
    setShowReviewForm(true);
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            Reviews & Ratings
          </h2>
          {totalReviews > 0 && (
            <div className="flex items-center gap-2 mt-2">
              <div className="flex items-center gap-1">
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                <span className="text-lg font-semibold text-foreground">
                  {averageRating.toFixed(1)}
                </span>
              </div>
              <span className="text-sm text-muted-foreground">
                ({totalReviews} {totalReviews === 1 ? "review" : "reviews"})
              </span>
            </div>
          )}
        </div>

        {/* Write Review Button - Only show if eligible */}
        {canReview && bookingId && !showReviewForm ? (
          <Button
            onClick={handleWriteReviewClick}
            className="bg-primary hover:bg-primary/90 text-white"
          >
            <MessageSquare className="w-4 h-4 mr-2" />
            Write a Review
          </Button>
        ) : !canReview && totalReviews === 0 ? (
          <div className="text-center w-full">
            <p className="text-sm text-muted-foreground italic">
              Complete a booking with this salon to be the first to leave a
              review!
            </p>
          </div>
        ) : null}
      </div>

      {/* Review Form */}
      {showReviewForm && bookingId && (
        <div className="border-2 border-primary/20 rounded-lg p-1">
          <ReviewFormClient
            salonId={salonId}
            salonName={salonName}
            bookingId={bookingId}
            onSuccess={handleReviewSuccess}
            onCancel={() => {
              setShowReviewForm(false);
            }}
          />
        </div>
      )}

      {/* Reviews List or Empty State */}
      {localReviews.length > 0 ? (
        <div className="space-y-4">
          {localReviews.map((review) => (
            <div
              key={review._id}
              className="bg-background rounded-lg border border-border p-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/80 to-primary flex items-center justify-center">
                    <span className="text-white font-semibold text-sm">
                      {review.customerId.firstName?.[0]?.toUpperCase() || "U"}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">
                      {review.customerId.firstName} {review.customerId.lastName}
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={cn(
                              "w-4 h-4",
                              star <= review.rating
                                ? "fill-amber-400 text-amber-400"
                                : "fill-muted text-muted-foreground/50",
                            )}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-foreground leading-relaxed">
                {review.reviewText || review.comment}
              </p>
              {review.helpful !== undefined && review.helpful > 0 && (
                <div className="mt-4 flex items-center gap-2">
                    <button className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
                    <ThumbsUp className="w-4 h-4" />
                    <span>Helpful ({review.helpful})</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-muted rounded-lg p-12 text-center">
          <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">
            No reviews yet
          </h3>
          <p className="text-muted-foreground mb-4">
            {canReview
              ? "Be the first to share your experience!"
              : "Complete a booking to leave the first review!"}
          </p>
          {canReview && bookingId && !showReviewForm && (
            <Button
              onClick={handleWriteReviewClick}
              className="bg-primary hover:bg-primary/90 text-white"
            >
              <MessageSquare className="w-4 h-4 mr-2" />
              Write the First Review
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
