"use client";

import { Star, CheckCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ReviewCardProps {
  review: {
    _id: string;
    rating: number;
    reviewText: string;
    createdAt: string;
    isVerifiedBooking: boolean;
    customerId: {
      firstName: string;
      lastName: string;
      profileImage?: string;
    };
    serviceId?: {
      name: string;
    };
  };
}

export function ReviewCard({ review }: ReviewCardProps) {
  const customerName = `${review.customerId.firstName} ${review.customerId.lastName[0]}.`;
  const timeAgo = formatDistanceToNow(new Date(review.createdAt), {
    addSuffix: true,
  });

  return (
    <div className="border rounded-lg p-4 bg-background">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          {/* Avatar */}
          <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-muted-foreground font-semibold">
            {review.customerId.profileImage ? (
              <img
                src={review.customerId.profileImage}
                alt={customerName}
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              review.customerId.firstName[0].toUpperCase()
            )}
          </div>

          {/* Name and Time */}
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium">{customerName}</p>
              {review.isVerifiedBooking && (
                <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                  <CheckCircle className="w-3 h-3" />
                  Verified
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{timeAgo}</p>
          </div>
        </div>

        {/* Stars */}
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              className={`w-4 h-4 ${
                star <= review.rating
                  ? "fill-yellow-400 text-yellow-400"
                  : "text-muted-foreground/50"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Service Name */}
      {review.serviceId && (
        <p className="text-sm text-muted-foreground mb-2">
          Service: <span className="font-medium">{review.serviceId.name}</span>
        </p>
      )}

      {/* Review Text */}
      <p className="text-foreground leading-relaxed">{review.reviewText}</p>
    </div>
  );
}
