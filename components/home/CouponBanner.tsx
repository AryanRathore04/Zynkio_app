"use client";

import { useState, useCallback, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Coupon {
  _id: string;
  code: string;
  title: string;
  description?: string;
  backgroundImage?: string;
  type: "percentage" | "fixed_amount" | "free_service";
  value: number;
  minimumAmount?: number;
  endDate: string;
  serviceCategories?: string[];
}

interface CouponBannerProps {
  initialCoupons?: Coupon[];
}

// Gradient color schemes for different coupon types
const couponStyles = [
  {
    gradient: "from-green-800 to-green-600",
    buttonColor: "bg-background text-green-800 hover:bg-accent",
    image:
      "https://images.unsplash.com/photo-1560750588-73207b1ef5b8?w=800&h=400&fit=crop&q=75",
  },
  {
    gradient: "from-blue-600 to-teal-500",
    buttonColor: "bg-background text-blue-600 hover:bg-accent",
    image:
      "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&h=400&fit=crop&q=75",
  },
  {
    gradient: "from-purple-600 to-pink-500",
    buttonColor: "bg-background text-purple-600 hover:bg-accent",
    image:
      "https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800&h=400&fit=crop&q=75",
  },
  {
    gradient: "from-orange-600 to-red-500",
    buttonColor: "bg-background text-orange-600 hover:bg-accent",
    image:
      "https://images.unsplash.com/photo-1519415943484-9fa1873496d4?w=800&h=400&fit=crop&q=75",
  },
];

export function CouponBanner({ initialCoupons }: CouponBannerProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>(initialCoupons || []);
  const [loading, setLoading] = useState(!initialCoupons);

  // Only fetch client-side if no initial data provided (backwards compatibility)
  useEffect(() => {
    if (!initialCoupons) {
      fetchCoupons();
    }
  }, [initialCoupons]);

  const fetchCoupons = async () => {
    try {
      const response = await fetch("/api/coupons/public");
      if (response.ok) {
        const data = await response.json();
        setCoupons(data.coupons.slice(0, 4));
      }
    } catch (error) {
      console.error("Error fetching coupons:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCoupon = useCallback(
    (code: string) => {
      navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast({
        title: "Coupon Copied!",
        description: `Use code ${code} at checkout`,
      });
      setTimeout(() => setCopiedCode(null), 2000);
    },
    [toast],
  );

  const formatValue = (coupon: Coupon) => {
    if (coupon.type === "percentage") return `${coupon.value}%`;
    if (coupon.type === "fixed_amount") return `₹${coupon.value}`;
    return "FREE";
  };

  const getValueLabel = (coupon: Coupon) => {
    if (coupon.type === "percentage") return "off";
    if (coupon.type === "fixed_amount") return "off";
    return "Service";
  };

  const formatEndDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const daysLeft = Math.ceil(
      (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (daysLeft <= 1) return "⏰ Ends today!";
    if (daysLeft <= 3) return `⏰ ${daysLeft} days left`;
    if (daysLeft <= 7) return `${daysLeft} days left`;
    return `Valid till ${date.toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
    })}`;
  };

  const getBadgeText = (coupon: Coupon) => {
    if (coupon.serviceCategories && coupon.serviceCategories.length > 0) {
      return `🎯 ${coupon.serviceCategories[0]}`;
    }
    return "🎊 Special Offer";
  };

  if (loading || coupons.length === 0) {
    return null;
  }

  return (
    <section className="py-4">
      <div className="container mx-auto px-4 space-y-4">
        {coupons.map((coupon, index) => {
          const style = couponStyles[index % couponStyles.length];
          return (
            <div
              key={coupon._id}
              className={`relative rounded-lg overflow-hidden bg-gradient-to-r ${style.gradient}`}
            >
              {/* Background Image with Overlay */}
              <div className="absolute inset-0 opacity-30">
                {coupon.backgroundImage ? (
                  // Use regular img tag for both uploaded and external images
                  <img
                    src={coupon.backgroundImage}
                    alt={coupon.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  // Use Next Image for default images
                  <Image
                    src={style.image}
                    alt={coupon.title}
                    fill
                    loading="lazy"
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 1200px"
                  />
                )}
              </div>

              {/* Content */}
              <div className="relative p-6 text-white">
                {/* Badge */}
                <div className="flex items-center gap-2 mb-2">
                  <span className="bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full text-sm font-medium">
                    {getBadgeText(coupon)}
                  </span>
                  <span className="bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full text-xs">
                    {formatEndDate(coupon.endDate)}
                  </span>
                </div>

                {/* Title & Description */}
                <h3 className="text-xl md:text-2xl font-bold mb-2 leading-tight">
                  {coupon.title}
                  {coupon.description && (
                    <>
                      <br />
                      <span className="text-base md:text-lg font-normal opacity-90">
                        {coupon.description}
                      </span>
                    </>
                  )}
                </h3>

                {/* Additional Info */}
                {coupon.minimumAmount && (
                  <p className="text-sm opacity-90 mb-3">
                    • Min booking: ₹{coupon.minimumAmount}
                  </p>
                )}

                {/* Action Row */}
                <div className="flex items-center justify-between gap-4">
                  {/* Left side - Buttons */}
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => {
                        handleCopyCoupon(coupon.code);
                        router.push("/salons" as Route);
                      }}
                      className={`${style.buttonColor} rounded-lg px-4 md:px-6 py-2 font-semibold text-sm md:text-base shadow-md hover:shadow-lg transition-all`}
                    >
                      {copiedCode === coupon.code ? (
                        <>
                          <Check className="mr-2 h-4 w-4" />
                          Copied!
                        </>
                      ) : (
                        "Book now"
                      )}
                    </Button>
                    <Button
                      onClick={() => handleCopyCoupon(coupon.code)}
                      variant="outline"
                      className="bg-white/10 backdrop-blur-sm border-white/30 hover:bg-white/20 text-white rounded-lg px-3 py-2"
                    >
                      <Copy className="h-4 w-4 mr-1" />
                      <span className="hidden sm:inline">Copy</span>
                    </Button>
                  </div>

                  {/* Right side - Discount Display */}
                  <div className="text-right">
                    <div className="text-sm md:text-base opacity-90">
                      {coupon.type === "percentage" ||
                      coupon.type === "fixed_amount"
                        ? "Up to"
                        : "Get"}
                    </div>
                    <div className="flex items-baseline justify-end gap-1">
                      <span className="text-3xl md:text-4xl lg:text-5xl font-bold leading-none">
                        {formatValue(coupon)}
                      </span>
                      <span className="text-lg md:text-xl font-medium">
                        {getValueLabel(coupon)}
                      </span>
                    </div>
                    {/* Coupon Code Display */}
                    <div className="mt-1 text-xs md:text-sm opacity-80">
                      Code:{" "}
                      <span className="font-mono font-bold">{coupon.code}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
