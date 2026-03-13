import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { connectDB } from "@/lib/mongodb";
// import { SalonPageClient } from "./SalonPageClient"; // Create this client component
import { Loader2 } from "lucide-react";

// Helper function to check review eligibility server-side
async function checkReviewEligibility(userId: string | undefined, salonId: string) {
  if (!userId) {
    return { canReview: false, bookingId: undefined };
  }

  try {
    await connectDB();
    
    const Booking = (await import("@/models/Booking")).default;
    const Review = (await import("@/models/Review")).default;

    // Find completed and paid bookings without reviews
    const eligibleBookings = await Booking.find({
      userId,
      salonId,
      status: "completed",
      paymentStatus: "paid",
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("_id")
      .lean();

    if (!eligibleBookings || eligibleBookings.length === 0) {
      return { canReview: false, bookingId: undefined };
    }

    const bookingIds = eligibleBookings.map((b: any) => b._id.toString());
    
    const existingReviews = await Review.find({
      bookingId: { $in: bookingIds },
    })
      .select("bookingId")
      .lean();

    const reviewedBookingIds = new Set(
      existingReviews.map((r: any) => r.bookingId.toString())
    );

    const unreviewedBooking = eligibleBookings.find(
      (b: any) => !reviewedBookingIds.has(b._id.toString())
    );

    if (!unreviewedBooking) {
      return { canReview: false, bookingId: undefined };
    }

    return {
      canReview: true,
      bookingId: (unreviewedBooking as any)._id.toString(),
    };
  } catch (error) {
    console.error("Error checking review eligibility:", error);
    return { canReview: false, bookingId: undefined };
  }
}

// Server Component - fetches data server-side
export default async function SalonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const salonId = resolvedParams.id;

  // Get user session server-side (NO hooks, NO client imports)
  const session = await getServerSession();
  const userId = (session?.user as any)?.id;

  // Check review eligibility server-side
  const reviewEligibility = await checkReviewEligibility(userId, salonId);

  // Pass data to client component
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fcfa] flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="h-12 w-12 animate-spin text-emerald-500 mx-auto mb-4" />
            <p className="text-gray-600">Loading salon...</p>
          </div>
        </div>
      }
    >
      {/* Replace this with your actual client component */}
      <div className="p-8 text-center">
        <h1 className="text-2xl font-bold mb-4">Server Component Template</h1>
        <p className="text-gray-600 mb-2">Salon ID: {salonId}</p>
        <p className="text-gray-600 mb-2">Can Review: {reviewEligibility.canReview ? "Yes" : "No"}</p>
        {reviewEligibility.bookingId && (
          <p className="text-gray-600">Booking ID: {reviewEligibility.bookingId}</p>
        )}
        <p className="text-sm text-gray-500 mt-4">
          This is a template. Replace with your SalonPageClient component.
        </p>
      </div>
    </Suspense>
  );
}
