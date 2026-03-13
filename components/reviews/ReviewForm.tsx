"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

interface ReviewFormProps {
  bookingId: string;
  vendorId: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ReviewForm({
  bookingId,
  vendorId,
  onSuccess,
  onCancel,
}: ReviewFormProps) {
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewText, setReviewText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Frontend validation
    if (rating === 0) {
      toast({
        title: "Rating Required",
        description: "Please select a star rating",
        variant: "destructive",
      });
      return;
    }

    const trimmed = reviewText.trim();
    if (trimmed.length < 20) {
      toast({
        title: "Review Too Short",
        description: "Please write at least 20 characters",
        variant: "destructive",
      });
      return;
    }

    if (trimmed.length > 500) {
      toast({
        title: "Review Too Long",
        description: "Please keep your review under 500 characters",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bookingId,
          rating,
          reviewText: trimmed,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to submit review");
      }

      toast({
        title: "Review Submitted!",
        description: "Thank you for your feedback",
      });

      // Reset form
      setRating(0);
      setReviewText("");

      if (onSuccess) {
        onSuccess();
      }
    } catch (error: any) {
      toast({
        title: "Submission Failed",
        description: error.message || "Could not submit your review",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const characterCount = reviewText.trim().length;
  const isValidLength = characterCount >= 20 && characterCount <= 500;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 p-6 bg-background rounded-lg border"
    >
      <div>
        <h3 className="text-lg font-semibold mb-2">Rate & Review</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Share your experience to help others make informed decisions
        </p>
      </div>

      {/* Star Rating - MANDATORY */}
      <div>
        <label className="block text-sm font-medium mb-2">
          Rating <span className="text-red-500">*</span>
        </label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              className="transition-transform hover:scale-110"
            >
              <Star
                className={`w-8 h-8 ${
                  star <= (hoverRating || rating)
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-muted-foreground/50"
                }`}
              />
            </button>
          ))}
        </div>
        {rating > 0 && (
          <p className="text-sm text-muted-foreground mt-1">
            {rating === 1 && "Poor"}
            {rating === 2 && "Fair"}
            {rating === 3 && "Good"}
            {rating === 4 && "Very Good"}
            {rating === 5 && "Excellent"}
          </p>
        )}
      </div>

      {/* Review Text - MANDATORY */}
      <div>
        <label className="block text-sm font-medium mb-2">
          Your Review <span className="text-red-500">*</span>
        </label>
        <Textarea
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          placeholder="Share details of your experience... (minimum 20 characters)"
          rows={5}
          className="resize-none"
          disabled={isSubmitting}
        />
        <div className="flex justify-between items-center mt-2">
          <p
            className={`text-sm ${
              characterCount < 20
                ? "text-red-500"
                : characterCount > 500
                ? "text-red-500"
                : "text-green-600"
            }`}
          >
            {characterCount < 20 &&
              `${20 - characterCount} more characters needed`}
            {characterCount >= 20 && characterCount <= 500 && "✓ Valid length"}
            {characterCount > 500 &&
              `${characterCount - 500} characters over limit`}
          </p>
          <p className="text-sm text-muted-foreground">{characterCount}/500</p>
        </div>
      </div>

      {/* Required Notice */}
      <div className="bg-blue-50 border border-blue-200 rounded p-3">
        <p className="text-sm text-blue-800">
          <strong>Note:</strong> Both rating and written review are required to
          help maintain quality and trust.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSubmitting || rating === 0 || !isValidLength}
        >
          {isSubmitting ? "Submitting..." : "Submit Review"}
        </Button>
      </div>
    </form>
  );
}
