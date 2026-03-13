"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReviewFormClientProps {
  salonId: string;
  salonName: string;
  bookingId: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ReviewFormClient({
  salonId,
  salonName,
  bookingId,
  onSuccess,
  onCancel,
}: ReviewFormClientProps) {
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewText, setReviewText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    console.warn("[ReviewForm] Submission started", {
      salonId,
      bookingId,
      rating,
      reviewTextLength: reviewText.trim().length,
    });

    if (rating === 0) {
      setError("Please select a rating");
      console.warn("❌ No rating selected");
      return;
    }

    if (reviewText.trim().length < 10) {
      setError("Review must be at least 10 characters long");
      console.warn("❌ Review too short", { length: reviewText.trim().length });
      return;
    }

    if (reviewText.trim().length > 500) {
      setError("Review must not exceed 500 characters");
      console.warn("❌ Review too long", { length: reviewText.trim().length });
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      console.warn("[ReviewForm] Sending review to API", {
        endpoint: "/api/reviews",
        salonId,
        bookingId,
        rating,
        commentLength: reviewText.trim().length,
      });

      // Get auth token from localStorage
      const token = localStorage.getItem("accessToken");

      const headers: HeadersInit = {
        "Content-Type": "application/json",
      };

      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch("/api/reviews", {
        method: "POST",
        headers,
        body: JSON.stringify({
          salonId,
          bookingId,
          rating,
          comment: reviewText.trim(),
          reviewText: reviewText.trim(), // Send both for compatibility
        }),
      });

      const data = await response.json();

      console.warn("[ReviewForm] API response received", {
        ok: response.ok,
        status: response.status,
        success: data.success,
        hasToken: !!token,
      });

      if (!response.ok) {
        console.error("❌ Review submission failed", {
          status: response.status,
          error: data.error,
        });
        throw new Error(data.error || "Failed to submit review");
      }

      console.warn("[ReviewForm] Review submitted successfully!", {
        reviewId: data.data?._id,
      });

      // Success - trigger callback and reset form
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error("❌ Review submission error", {
        error: err.message,
        stack: err.stack,
      });
      setError(err.message || "Failed to submit review. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-background rounded-xl p-6 border border-border">
      <h3 className="text-xl font-bold text-foreground mb-2">Write a Review</h3>
      <p className="text-sm text-muted-foreground mb-6">
        Share your experience at {salonName}
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Star Rating */}
        <div>
          <label className="block text-sm font-semibold text-foreground mb-3">
            Your Rating <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                className="focus:outline-none transition-transform hover:scale-110"
              >
                <Star
                  className={cn(
                    "w-10 h-10 transition-colors",
                    (hoverRating || rating) >= star
                      ? "fill-amber-400 text-amber-400"
                      : "fill-none text-muted-foreground/50",
                  )}
                />
              </button>
            ))}
            {rating > 0 && (
              <span className="ml-3 text-lg font-semibold text-foreground">
                {rating} / 5
              </span>
            )}
          </div>
        </div>

        {/* Review Text */}
        <div>
          <label
            htmlFor="review-text"
            className="block text-sm font-semibold text-foreground mb-3"
          >
            Your Review <span className="text-red-500">*</span>
          </label>
          <Textarea
            id="review-text"
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="Tell us about your experience... (minimum 10 characters)"
            rows={5}
            className="w-full resize-none"
            disabled={isSubmitting}
          />
          <p className="text-xs text-muted-foreground mt-2">
            {reviewText.length} / 500 characters
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <Button
            type="submit"
            disabled={
              isSubmitting || rating === 0 || reviewText.trim().length < 10
            }
            className="flex-1 bg-primary hover:bg-primary/90 text-white"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Review"
            )}
          </Button>
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
              className="flex-1"
            >
              Cancel
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
