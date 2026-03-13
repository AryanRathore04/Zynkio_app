"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { ReviewCard } from "./ReviewCard";
import { Button } from "@/components/ui/button";

interface ReviewListProps {
  vendorId: string;
  showStats?: boolean;
}

interface Review {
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
}

interface ReviewData {
  reviews: Review[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  stats: {
    averageRating: number;
    totalReviews: number;
  };
}

export function ReviewList({ vendorId, showStats = true }: ReviewListProps) {
  const [data, setData] = useState<ReviewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const fetchReviews = async (page: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/reviews?vendorId=${vendorId}&page=${page}&limit=10`,
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to fetch reviews");
      }

      setData(result.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews(currentPage);
  }, [vendorId, currentPage]);

  if (isLoading && !data) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="border rounded-lg p-4 animate-pulse">
            <div className="h-4 bg-accent rounded w-1/4 mb-2" />
            <div className="h-4 bg-accent rounded w-3/4 mb-2" />
            <div className="h-4 bg-accent rounded w-full" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-red-600">
        <p>Failed to load reviews: {error}</p>
      </div>
    );
  }

  if (!data || data.reviews.length === 0) {
    return (
      <div className="text-center py-12 bg-secondary rounded-lg">
        <Star className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
        <p className="text-muted-foreground">No reviews yet</p>
        <p className="text-sm text-muted-foreground mt-1">
          Be the first to share your experience!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Section */}
      {showStats && data.stats && (
        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-6">
          <div className="flex items-center gap-6">
            <div>
              <div className="flex items-end gap-2">
                <span className="text-5xl font-bold">
                  {data.stats.averageRating.toFixed(1)}
                </span>
                <Star className="w-8 h-8 fill-yellow-400 text-yellow-400 mb-2" />
              </div>
              <p className="text-muted-foreground mt-1">
                Based on {data.stats.totalReviews} review
                {data.stats.totalReviews !== 1 ? "s" : ""}
              </p>
            </div>

            {/* Rating Distribution - Optional Enhancement */}
            <div className="flex-1">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = data.reviews.filter(
                  (r) => r.rating === stars,
                ).length;
                const percentage =
                  data.stats.totalReviews > 0
                    ? (count / data.stats.totalReviews) * 100
                    : 0;

                return (
                  <div key={stars} className="flex items-center gap-2 mb-1">
                    <span className="text-sm w-6">{stars}★</span>
                    <div className="flex-1 h-2 bg-accent rounded-full overflow-hidden">
                      <div
                        className="h-full bg-yellow-400"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="text-sm text-muted-foreground w-8">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Reviews List */}
      <div className="space-y-4">
        {data.reviews.map((review) => (
          <ReviewCard key={review._id} review={review} />
        ))}
      </div>

      {/* Pagination */}
      {data.pagination.pages > 1 && (
        <div className="flex justify-center gap-2 pt-4">
          <Button
            variant="outline"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1 || isLoading}
          >
            Previous
          </Button>
          <span className="flex items-center px-4 text-sm text-muted-foreground">
            Page {currentPage} of {data.pagination.pages}
          </span>
          <Button
            variant="outline"
            onClick={() =>
              setCurrentPage((p) => Math.min(data.pagination.pages, p + 1))
            }
            disabled={currentPage === data.pagination.pages || isLoading}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
