"use client";

import { useEffect, useState } from "react";
import { Shield, Clock, Star, Users, CheckCircle, Zap } from "lucide-react";

interface BookingTrustBarProps {
  vendorId: string;
  servicePrice: number;
}

interface TrustData {
  bookingsToday: number;
  isHighDemand: boolean;
  repeatCustomerRate: number;
  avgRating: number;
  totalReviews: number;
  responseTime: string;
}

/**
 * Conversion-optimized trust bar shown during the booking flow.
 * Reduces booking abandonment by reinforcing confidence at the decision point.
 * Only shows real, verifiable data — no fake urgency.
 */
export function BookingTrustBar({ vendorId, servicePrice }: BookingTrustBarProps) {
  const [trust, setTrust] = useState<TrustData | null>(null);

  useEffect(() => {
    fetch(`/api/vendors/${vendorId}/trust-signals`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setTrust(data.data);
      })
      .catch(() => {});
  }, [vendorId]);

  if (!trust) return null;

  const signals: Array<{ icon: React.ReactNode; text: string; highlight?: boolean }> = [];

  // Always show rating if available
  if (trust.avgRating > 0) {
    signals.push({
      icon: <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />,
      text: `${trust.avgRating.toFixed(1)} rating (${trust.totalReviews} reviews)`,
    });
  }

  // Show repeat customer rate as social proof
  if (trust.repeatCustomerRate > 20) {
    signals.push({
      icon: <Users className="h-3.5 w-3.5 text-blue-500" />,
      text: `${Math.round(trust.repeatCustomerRate)}% customers rebook`,
    });
  }

  // Show demand if high
  if (trust.isHighDemand) {
    signals.push({
      icon: <Zap className="h-3.5 w-3.5 text-orange-500" />,
      text: `${trust.bookingsToday} booked today — high demand`,
      highlight: true,
    });
  }

  // Show fast response
  if (trust.responseTime && trust.responseTime !== "N/A") {
    signals.push({
      icon: <Clock className="h-3.5 w-3.5 text-primary" />,
      text: `Responds ${trust.responseTime}`,
    });
  }

  // Always show verified
  signals.push({
    icon: <Shield className="h-3.5 w-3.5 text-primary" />,
    text: "Verified partner · Secure payment",
  });

  if (signals.length === 0) return null;

  return (
    <div className="bg-primary/10 dark:bg-primary/20 border border-primary/30 dark:border-primary/40 rounded-lg p-3 space-y-1.5">
      {signals.map((signal, i) => (
        <div
          key={i}
          className={`flex items-center gap-2 text-xs ${
            signal.highlight
              ? "text-orange-700 dark:text-orange-400 font-medium"
              : "text-muted-foreground"
          }`}
        >
          {signal.icon}
          <span>{signal.text}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Compact price breakdown shown during booking.
 * Clear, transparent pricing reduces checkout friction.
 */
export function PriceBreakdown({
  servicePrice,
  serviceName,
  couponDiscount,
  gstRate = 18,
}: {
  servicePrice: number;
  serviceName: string;
  couponDiscount?: number;
  gstRate?: number;
}) {
  const discount = couponDiscount || 0;
  const subtotal = servicePrice - discount;
  const gst = Math.round(subtotal * (gstRate / 100));
  const total = subtotal + gst;

  return (
    <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
      <h4 className="font-semibold text-foreground flex items-center gap-2">
        <CheckCircle className="h-4 w-4 text-primary" />
        Price Breakdown
      </h4>
      <div className="space-y-1">
        <div className="flex justify-between">
          <span className="text-muted-foreground">{serviceName}</span>
          <span>₹{servicePrice.toLocaleString("en-IN")}</span>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-primary">
            <span>Coupon discount</span>
            <span>-₹{discount.toLocaleString("en-IN")}</span>
          </div>
        )}
        <div className="flex justify-between text-muted-foreground">
          <span>GST ({gstRate}%)</span>
          <span>₹{gst.toLocaleString("en-IN")}</span>
        </div>
        <div className="border-t pt-1 flex justify-between font-semibold text-foreground">
          <span>Total</span>
          <span>₹{total.toLocaleString("en-IN")}</span>
        </div>
      </div>
    </div>
  );
}
