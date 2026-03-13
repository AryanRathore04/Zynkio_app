"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import dynamicImport from "next/dynamic";
import { Button } from "@/components/ui/button";
import {
  CheckCircle,
  Calendar,
  Clock,
  MapPin,
  User,
  CreditCard,
  ArrowLeft,
  Share2,
  X,
  Download,
  Navigation,
  ExternalLink,
  Tag,
  Receipt,
  Shield,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { clientLogger as logger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/client-error-helpers";
import { BottomNav } from "@/components/nav/bottom-nav";

// Dynamically import the map component (Leaflet needs window)
const SalonMap = dynamicImport(
  () => import("@/components/map/SalonMap").then((mod) => mod.SalonMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-48 bg-accent rounded-lg animate-pulse flex items-center justify-center text-sm text-muted-foreground">
        Loading map...
      </div>
    ),
  },
);

interface BookingDetails {
  id: string;
  serviceName: string;
  vendorName: string;
  datetime: string;
  serviceDuration: number;
  totalPrice: number;
  originalPrice?: number;
  discountAmount?: number;
  discountPercent?: number;
  couponCode?: string;
  status: string;
  paymentStatus: string;
  customerName: string;
  vendorAddress: string;
  vendorLocation?: {
    latitude: number;
    longitude: number;
  } | null;
  receiptUrl?: string;
  isHomeService?: boolean;
  // GST fields
  gstRate?: number;
  gstAmount?: number;
  discountedPrice?: number;
  customerPayable?: number;
}

function BookingSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [bookingDetails, setBookingDetails] = useState<BookingDetails | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const bookingId = searchParams.get("id");
  const paymentId = searchParams.get("paymentId");

  useEffect(() => {
    const fetchBookingDetails = async () => {
      if (!bookingId) {
        setError("Invalid booking ID");
        setLoading(false);
        return;
      }

      try {
        const token = localStorage.getItem("accessToken");
        if (!token) {
          router.push("/signin");
          return;
        }

        const response = await fetch(`/api/bookings/${bookingId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch booking details");
        }

        const data = await response.json();
        setBookingDetails(data.booking);

        logger.info("Booking success page viewed", {
          bookingId,
          paymentId,
          serviceName: data.booking?.serviceName,
        });
      } catch (error) {
        logger.error("Failed to fetch booking details on success page", {
          error: getErrorMessage(error),
          bookingId,
          paymentId,
        });
        setError("Failed to load booking details");
      } finally {
        setLoading(false);
      }
    };

    fetchBookingDetails();
  }, [bookingId, paymentId, router]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const shareBooking = async () => {
    if (navigator.share && bookingDetails) {
      try {
        await navigator.share({
          title: "Zynkio Appointment Confirmed",
          text: `My appointment for ${bookingDetails.serviceName} at ${
            bookingDetails.vendorName
          } is confirmed for ${formatDate(
            bookingDetails.datetime,
          )} at ${formatTime(bookingDetails.datetime)}.`,
          url: window.location.href,
        });
      } catch {
        copyToClipboard();
      }
    } else {
      copyToClipboard();
    }
  };

  const copyToClipboard = () => {
    if (bookingDetails) {
      const text = `My appointment for ${bookingDetails.serviceName} at ${
        bookingDetails.vendorName
      } is confirmed for ${formatDate(bookingDetails.datetime)} at ${formatTime(
        bookingDetails.datetime,
      )}. Booking ID: ${bookingDetails.id}`;
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const downloadReceipt = () => {
    if (bookingDetails?.receiptUrl) {
      window.open(bookingDetails.receiptUrl, "_blank");
    }
  };

  const openInGoogleMaps = () => {
    if (bookingDetails?.vendorLocation) {
      const { latitude, longitude } = bookingDetails.vendorLocation;
      const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`;
      window.open(url, "_blank");
    } else if (bookingDetails?.vendorAddress) {
      const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(bookingDetails.vendorAddress)}`;
      window.open(url, "_blank");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-secondary flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !bookingDetails) {
    return (
      <div className="min-h-screen bg-secondary flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-background rounded-lg shadow-lg p-6 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-xl font-bold text-foreground mb-2">
            Unable to Load Booking
          </h1>
          <p className="text-muted-foreground mb-6">{error}</p>
          <Button onClick={() => router.push("/")} className="w-full">
            Return to Home
          </Button>
        </div>
      </div>
    );
  }

  const hasDiscount = (bookingDetails.discountAmount ?? 0) > 0;
  const hasGst = (bookingDetails.gstAmount ?? 0) > 0;
  const showMap =
    !bookingDetails.isHomeService &&
    (bookingDetails.vendorLocation || bookingDetails.vendorAddress);

  return (
    <div className="min-h-screen bg-secondary pb-20">
      {/* Header */}
      <div className="bg-background border-b border-border">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.push("/")}
              className="flex items-center text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-5 w-5 mr-2" />
              Back to Home
            </button>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 bg-primary rounded-full flex items-center justify-center">
                <Calendar className="h-4 w-4 text-white" />
              </div>
              <span className="text-xl font-semibold text-foreground">
                Zynkio
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Success Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Success Header */}
        <div className="bg-background rounded-lg shadow-sm border border-border p-8 mb-6 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>

          <h1 className="text-3xl font-bold text-foreground mb-2">
            Booking Confirmed!
          </h1>

          <p className="text-lg text-muted-foreground mb-4">
            Your appointment has been successfully booked and payment received.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <CreditCard className="w-4 h-4" />
              Payment ID: {paymentId?.substring(0, 12)}...
            </span>
            <span className="flex items-center gap-1">
              <Receipt className="w-4 h-4" />
              Booking ID: {bookingDetails.id.substring(0, 8)}...
            </span>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Appointment Details */}
          <div className="bg-background rounded-lg shadow-sm border border-border p-6">
            <h2 className="text-xl font-semibold text-foreground mb-4">
              Appointment Details
            </h2>

            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <User className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-foreground">
                    {bookingDetails.serviceName}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {bookingDetails.vendorName}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-foreground">
                    {formatDate(bookingDetails.datetime)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatTime(bookingDetails.datetime)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-foreground">
                    {bookingDetails.serviceDuration} minutes
                  </p>
                  <p className="text-sm text-muted-foreground">Session duration</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-foreground">
                    {bookingDetails.vendorAddress || "Address details"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {bookingDetails.isHomeService
                      ? "Home Service"
                      : "Venue location"}
                  </p>
                </div>
              </div>

              {bookingDetails.customerName && (
                <div className="flex items-start gap-3">
                  <User className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-foreground">
                      {bookingDetails.customerName}
                    </p>
                    <p className="text-sm text-muted-foreground">Booked by</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Payment Breakdown - Full GST transparency */}
          <div className="bg-background rounded-lg shadow-sm border border-border p-6">
            <h2 className="text-xl font-semibold text-foreground mb-4">
              Payment Breakdown
            </h2>

            <div className="space-y-3">
              {/* Base/Display Price */}
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Service Price</span>
                <span className="font-medium text-foreground">
                  {formatCurrency(
                    bookingDetails.originalPrice || bookingDetails.totalPrice,
                  )}
                </span>
              </div>

              {/* Discount */}
              {hasDiscount && (
                <div className="flex justify-between items-center text-green-600">
                  <span className="flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5" />
                    Discount
                    {bookingDetails.discountPercent
                      ? ` (${bookingDetails.discountPercent}%)`
                      : ""}
                    {bookingDetails.couponCode
                      ? ` — ${bookingDetails.couponCode}`
                      : ""}
                  </span>
                  <span className="font-medium">
                    - {formatCurrency(bookingDetails.discountAmount!)}
                  </span>
                </div>
              )}

              {/* Subtotal after discount */}
              {hasDiscount && bookingDetails.discountedPrice && (
                <div className="flex justify-between items-center text-muted-foreground text-sm">
                  <span>Subtotal</span>
                  <span>{formatCurrency(bookingDetails.discountedPrice)}</span>
                </div>
              )}

              {/* GST */}
              {hasGst && (
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>GST ({bookingDetails.gstRate || 18}%)</span>
                  <span className="font-medium">
                    + {formatCurrency(bookingDetails.gstAmount!)}
                  </span>
                </div>
              )}

              {/* Divider */}
              <div className="border-t border-border pt-3">
                <div className="flex justify-between items-center text-lg font-semibold">
                  <span>Total Paid</span>
                  <span className="text-primary">
                    {formatCurrency(bookingDetails.totalPrice)}
                  </span>
                </div>
              </div>

              {/* Status badges */}
              <div className="flex justify-between items-center pt-2">
                <span className="text-muted-foreground text-sm">Booking Status</span>
                <Badge
                  variant="default"
                  className="bg-green-100 text-green-800 capitalize"
                >
                  {bookingDetails.status}
                </Badge>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-sm">Payment Status</span>
                <Badge
                  variant="default"
                  className="bg-blue-100 text-blue-800 capitalize"
                >
                  {bookingDetails.paymentStatus}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Store Location Map (in-store bookings only) */}
        {showMap && (
          <div className="bg-background rounded-lg shadow-sm border border-border p-6 mt-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-foreground">
                Store Location
              </h2>
              <Button
                onClick={openInGoogleMaps}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <Navigation className="w-4 h-4" />
                Get Directions
              </Button>
            </div>

            {/* Map */}
            <div className="rounded-lg overflow-hidden border border-border">
              <SalonMap
                latitude={bookingDetails.vendorLocation?.latitude}
                longitude={bookingDetails.vendorLocation?.longitude}
                name={bookingDetails.vendorName}
                address={bookingDetails.vendorAddress}
                height="250px"
              />
            </div>

            {/* Navigation options */}
            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <Button
                onClick={openInGoogleMaps}
                className="flex items-center justify-center gap-2 flex-1"
                variant="default"
              >
                <ExternalLink className="w-4 h-4" />
                Open in Google Maps
              </Button>
              {bookingDetails.vendorLocation && (
                <Button
                  onClick={() => {
                    const { latitude, longitude } =
                      bookingDetails.vendorLocation!;
                    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
                    const url = isIOS
                      ? `maps://maps.apple.com/?daddr=${latitude},${longitude}`
                      : `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
                    window.open(url, "_blank");
                  }}
                  variant="outline"
                  className="flex items-center justify-center gap-2 flex-1"
                >
                  <MapPin className="w-4 h-4" />
                  Open in Apple Maps
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="bg-background rounded-lg shadow-sm border border-border p-6 mt-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            {bookingDetails.receiptUrl && (
              <Button
                onClick={downloadReceipt}
                className="flex items-center gap-2 bg-green-600 hover:bg-green-700 w-full sm:w-auto"
              >
                <Download className="w-4 h-4" />
                Download Receipt
              </Button>
            )}

            <Button
              onClick={shareBooking}
              variant="outline"
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <Share2 className="w-4 h-4" />
              {copied ? "Copied!" : "Share Booking"}
            </Button>

            <Link href="/bookings" className="w-full sm:w-auto">
              <Button className="flex items-center gap-2 w-full">
                <Calendar className="w-4 h-4" />
                View All Bookings
              </Button>
            </Link>

            <Link href="/" className="w-full sm:w-auto">
              <Button variant="outline" className="w-full">
                Book Another Service
              </Button>
            </Link>
          </div>
        </div>

        {/* Cancellation Policy */}
        <div className="bg-amber-50 rounded-lg border border-amber-200 p-6 mt-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="text-lg font-semibold text-amber-900 mb-2">
                Cancellation Policy
              </h3>
              <div className="text-amber-800 text-sm space-y-1">
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  <span className="font-medium">24+ hours before:</span>
                  <span>100% refund</span>
                  <span className="font-medium">12-24 hours before:</span>
                  <span>75% refund</span>
                  <span className="font-medium">4-12 hours before:</span>
                  <span>50% refund</span>
                  <span className="font-medium">2-4 hours before:</span>
                  <span>25% refund</span>
                  <span className="font-medium">Under 2 hours:</span>
                  <span>Non-cancellable</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* What&apos;s Next */}
        <div className="bg-blue-50 rounded-lg border border-blue-200 p-6 mt-6">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="text-lg font-semibold text-blue-900 mb-2">
                What&apos;s Next?
              </h3>
              <ul className="text-blue-800 space-y-2 text-sm">
                <li>
                  • You&apos;ll receive a confirmation email with PDF receipt
                  attached
                </li>
                <li>
                  • We&apos;ll send you a reminder 24 hours before your
                  appointment
                </li>
                <li>
                  • The vendor will contact you if any changes are needed
                </li>
                <li>
                  • Please arrive 5-10 minutes early for your appointment
                </li>
                {bookingDetails.receiptUrl && (
                  <li>• Download your receipt above for your records</li>
                )}
                <li>
                  • You can cancel or reschedule from &quot;My Bookings&quot;
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BookingSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      }
    >
      <BookingSuccessContent />
      <BottomNav />
    </Suspense>
  );
}
