import { notFound } from "next/navigation";
import { connectDB } from "@/lib/mongodb";
import {
  getVendorAvailabilityConfig,
  getWorkingHoursForDay,
} from "@/lib/vendor-availability";
import type { DayOfWeek } from "@/models/VendorAvailability";
import SalonDetailClient from "./SalonDetailClient";

// Revalidate salon data every 60 seconds (ISR)
export const revalidate = 60;

const DAY_NAMES: DayOfWeek[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

/**
 * Server component — fetches ALL salon data in parallel from DB,
 * then passes it to the client component for interactivity.
 * This eliminates 4+ client-side API waterfall requests.
 */
export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: vendorId } = await params;

  await connectDB();

  const [Vendor, Service, Review] = await Promise.all([
    import("@/models/Vendor").then((m) => m.default),
    import("@/models/Service").then((m) => m.default),
    import("@/models/Review").then((m) => m.default),
  ]);

  // Fetch vendor, services, reviews, and availability in parallel
  const [vendor, services, reviewData, vendorAvailability] = await Promise.all([
    Vendor.findById(vendorId)
      .select("-password -refreshToken -kycVerificationId")
      .lean() as Promise<Record<string, any> | null>,

    Service.find({ vendorId, isActive: true })
      .select("name description category duration price homeServiceAvailable serviceType")
      .lean() as Promise<Record<string, any>[]>,

    Review.aggregate([
      {
        $match: {
          vendorId: vendorId,
          status: "active",
        },
      },
      {
        $facet: {
          reviews: [
            { $sort: { createdAt: -1 } },
            { $limit: 10 },
            {
              $lookup: {
                from: "users",
                localField: "customerId",
                foreignField: "_id",
                as: "customer",
                pipeline: [
                  { $project: { firstName: 1, lastName: 1, profileImage: 1 } },
                ],
              },
            },
            {
              $unwind: {
                path: "$customer",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                rating: 1,
                reviewText: 1,
                comment: 1,
                createdAt: 1,
                helpful: "$helpfulVotes",
                customerId: {
                  firstName: "$customer.firstName",
                  lastName: "$customer.lastName",
                },
              },
            },
          ],
          stats: [
            {
              $group: {
                _id: null,
                totalReviews: { $sum: 1 },
                averageRating: { $avg: "$rating" },
              },
            },
          ],
        },
      },
    ]),

    getVendorAvailabilityConfig(vendorId),
  ]);

  if (!vendor || vendor.status !== "approved") {
    notFound();
  }

  // Strip sensitive financial fields — never expose to client
  delete vendor.payoutSettings;

  // Build weekly schedule
  const schedule: Record<string, { open: string; close: string } | null> = {};
  for (const day of DAY_NAMES) {
    const hours = getWorkingHoursForDay(vendorAvailability, day);
    schedule[day] = hours.isOpen
      ? { open: hours.startTime, close: hours.endTime }
      : null;
  }

  // Format services
  const formattedServices = services.map((s: any) => ({
    id: String(s._id),
    name: s.name,
    description: s.description,
    category: s.category,
    duration: s.duration,
    price: s.price,
    active: true,
    serviceType: s.serviceType || "instore",
  }));

  // Extract review data
  const reviewAgg = reviewData[0] || { reviews: [], stats: [] };
  const reviewStats = reviewAgg.stats[0] || {
    totalReviews: 0,
    averageRating: 0,
  };

  // Serialize data for client component (strip Mongoose objects)
  const salonData = {
    vendor: {
      _id: vendor._id.toString(),
      businessName: vendor.businessName,
      businessType: vendor.businessType,
      businessAddress: vendor.businessAddress
        ? JSON.parse(JSON.stringify(vendor.businessAddress))
        : undefined,
      description: vendor.description,
      rating: vendor.rating,
      totalBookings: vendor.totalBookings,
      profileImage: vendor.profileImage,
      images: vendor.images || [],
      amenities: vendor.amenities || [],
      createdAt: vendor.createdAt
        ? new Date(vendor.createdAt).toISOString()
        : undefined,
    },
    services: formattedServices,
    reviews: {
      items: JSON.parse(JSON.stringify(reviewAgg.reviews || [])),
      stats: {
        totalReviews: reviewStats.totalReviews,
        averageRating:
          Math.round((reviewStats.averageRating || 0) * 10) / 10,
      },
    },
    availability: {
      schedule,
      isOpen: (() => {
        const now = new Date();
        const today = DAY_NAMES[now.getDay()];
        const todaySchedule = schedule[today];
        if (!todaySchedule) return false;
        const [openH, openM] = todaySchedule.open.split(":").map(Number);
        const [closeH, closeM] = todaySchedule.close.split(":").map(Number);
        const currentMinutes = now.getHours() * 60 + now.getMinutes();
        return (
          currentMinutes >= openH * 60 + (openM || 0) &&
          currentMinutes < closeH * 60 + (closeM || 0)
        );
      })(),
    },
  };

  return <SalonDetailClient data={salonData} vendorId={vendorId} />;
}
