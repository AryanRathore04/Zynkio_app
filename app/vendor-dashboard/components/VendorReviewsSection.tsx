"use client";

import { useCallback, useEffect, useState } from "react";
import { vendorService } from "@/services/vendor";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Star,
  MessageSquare,
  ThumbsUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface Review {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  customerId?: { firstName?: string; lastName?: string; profileImage?: string };
  serviceId?: { name?: string };
  vendorResponse?: { message: string; respondedAt: string };
}

interface ReviewsData {
  reviews: Review[];
  pagination: { page: number; total: number; pages: number; limit: number };
  stats: { averageRating: number; totalReviews: number };
}

interface VendorReviewsSectionProps {
  vendorId: string;
}

export function VendorReviewsSection({ vendorId }: VendorReviewsSectionProps) {
  const [data, setData] = useState<ReviewsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = useCallback(async () => {
    try {
      setLoading(true);
      const result = await vendorService.getVendorReviews(vendorId, page, 10);
      setData(result);
    } catch (err) {
      console.error("Failed to load reviews:", err);
    } finally {
      setLoading(false);
    }
  }, [vendorId, page]);

  useEffect(() => {
    if (vendorId) loadReviews();
  }, [vendorId, page, loadReviews]);

  const handleReply = async (reviewId: string) => {
    if (!replyText.trim()) return;
    try {
      setSubmitting(true);
      await vendorService.respondToReview(reviewId, replyText.trim());
      setReplyingTo(null);
      setReplyText("");
      loadReviews(); // Refresh
    } catch (err: any) {
      alert(err.message || "Failed to send reply");
    } finally {
      setSubmitting(false);
    }
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${i < rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300 dark:text-gray-600"}`}
      />
    ));
  };

  // Generate AI-style insight from reviews
  const getInsight = () => {
    if (!data || data.stats.totalReviews === 0) return null;
    const avg = data.stats.averageRating;
    if (avg >= 4.5)
      return "Customers love your service quality & professionalism!";
    if (avg >= 4.0) return "Great ratings! Focus on consistency to reach 4.5+";
    if (avg >= 3.5)
      return "Good start — responding to reviews can boost your rating.";
    return "Tip: Respond to reviews to show customers you care about their feedback.";
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-muted-foreground">Loading reviews...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Rating Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Rating
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <span className="text-4xl font-bold">
                {(data?.stats.averageRating || 0).toFixed(1)}
              </span>
              <div>
                <div className="flex">
                  {renderStars(Math.round(data?.stats.averageRating || 0))}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {data?.stats.totalReviews || 0} reviews
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Rating Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            {[5, 4, 3, 2, 1].map((star) => {
              const count =
                data?.reviews.filter((r) => r.rating === star).length || 0;
              const total = data?.reviews.length || 1;
              const pct = Math.round((count / total) * 100) || 0;
              return (
                <div key={star} className="flex items-center gap-2 text-sm">
                  <span className="w-3">{star}</span>
                  <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                  <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-yellow-400 h-2 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-muted-foreground">
                    {count}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Customer Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-2">
              <ThumbsUp className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm">{getInsight()}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reviews List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Recent Reviews
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!data?.reviews || data.reviews.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No reviews yet. Great service will bring them!
            </p>
          ) : (
            <div className="space-y-4">
              {data.reviews.map((review) => (
                <div key={review._id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {review.customerId?.profileImage ? (
                        <img
                          src={review.customerId.profileImage}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-coral-100 flex items-center justify-center">
                          <span className="text-coral-600 font-medium text-sm">
                            {review.customerId?.firstName?.charAt(0) || "C"}
                          </span>
                        </div>
                      )}
                      <div>
                        <p className="font-medium">
                          {review.customerId?.firstName || "Customer"}{" "}
                          {review.customerId?.lastName?.charAt(0) || ""}
                        </p>
                        <div className="flex items-center gap-2">
                          <div className="flex">
                            {renderStars(review.rating)}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {new Date(review.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    {review.serviceId?.name && (
                      <Badge variant="outline" className="text-xs">
                        {review.serviceId.name}
                      </Badge>
                    )}
                  </div>

                  <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">
                    {review.comment}
                  </p>

                  {/* Vendor Response */}
                  {review.vendorResponse ? (
                    <div className="mt-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg p-3">
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-300 mb-1">
                        Your Response
                      </p>
                      <p className="text-sm text-blue-600 dark:text-blue-400">
                        {review.vendorResponse.message}
                      </p>
                      <p className="text-xs text-blue-400 mt-1">
                        {new Date(
                          review.vendorResponse.respondedAt,
                        ).toLocaleDateString()}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3">
                      {replyingTo === review._id ? (
                        <div className="space-y-2">
                          <Textarea
                            placeholder="Write your response..."
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            rows={2}
                            maxLength={500}
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleReply(review._id)}
                              disabled={submitting || !replyText.trim()}
                            >
                              {submitting ? "Sending..." : "Send Reply"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setReplyingTo(null);
                                setReplyText("");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setReplyingTo(review._id)}
                          className="text-xs"
                        >
                          <MessageSquare className="h-3 w-3 mr-1" /> Reply
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {data?.pagination && data.pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-6">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {data.pagination.pages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= data.pagination.pages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
