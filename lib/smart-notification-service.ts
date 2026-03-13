import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import mongoose from "mongoose";

// ─── Smart Notification Service ─────────────────────────────────────────────────
// Generates contextual, behavior-driven notifications.
// Notifications are always based on real data — never spammy.
// ────────────────────────────────────────────────────────────────────────────────

interface SmartNotificationPayload {
  recipientId: string;
  recipientType: "customer" | "vendor";
  type: string;
  title: string;
  message: string;
  data?: Record<string, any>;
  channels: Array<"in_app" | "email" | "push">;
  scheduledAt?: Date;
}

export class SmartNotificationService {
  /**
   * Generate re-engagement notifications for customers who haven't booked recently.
   * Run as a cron job (e.g., daily at 10 AM).
   */
  static async generateReEngagementNotifications(): Promise<number> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Service = (await import("@/models/Service")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Notification = (await import("@/models/Notification")).default;

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

      // Find customers who booked 30-60 days ago but not since
      const inactiveCustomers = await Booking.aggregate([
        {
          $match: {
            status: "completed",
            datetime: { $gte: sixtyDaysAgo, $lte: thirtyDaysAgo },
          },
        },
        {
          $group: {
            _id: "$customerId",
            lastBooking: { $max: "$datetime" },
            lastVendorId: { $last: "$vendorId" },
            lastServiceId: { $last: "$serviceId" },
            totalBookings: { $sum: 1 },
          },
        },
        // Exclude customers with recent bookings
        {
          $lookup: {
            from: "bookings",
            let: { customerId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ["$customerId", "$$customerId"] },
                  datetime: { $gt: thirtyDaysAgo },
                },
              },
              { $limit: 1 },
            ],
            as: "recentBookings",
          },
        },
        {
          $match: { recentBookings: { $size: 0 } },
        },
        // Check we haven't sent a notification in last 2 days
        {
          $lookup: {
            from: "notifications",
            let: { recipientId: { $toString: "$_id" } },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ["$recipientId", "$$recipientId"] },
                  type: "booking_reminder",
                  createdAt: { $gt: twoDaysAgo },
                },
              },
              { $limit: 1 },
            ],
            as: "recentNotifications",
          },
        },
        {
          $match: { recentNotifications: { $size: 0 } },
        },
        { $limit: 100 }, // Process max 100 per batch
      ]);

      let notificationCount = 0;

      // Batch-fetch all services and vendors to avoid N+1 queries
      const allServiceIds = inactiveCustomers
        .map((c: any) => c.lastServiceId)
        .filter(Boolean);
      const allVendorIds = inactiveCustomers
        .map((c: any) => c.lastVendorId)
        .filter(Boolean);

      const [allServices, allVendors] = await Promise.all([
        allServiceIds.length > 0
          ? Service.find({ _id: { $in: allServiceIds } }).select("name price").lean()
          : Promise.resolve([]),
        allVendorIds.length > 0
          ? Vendor.find({ _id: { $in: allVendorIds } }).select("businessName").lean()
          : Promise.resolve([]),
      ]);

      const serviceMap = new Map(
        (allServices as any[]).map((s: any) => [s._id.toString(), s]),
      );
      const vendorMap = new Map(
        (allVendors as any[]).map((v: any) => [v._id.toString(), v]),
      );

      // Build all notifications in memory, then bulk insert
      const notificationsToCreate = [];

      for (const customer of inactiveCustomers) {
        try {
          const service = customer.lastServiceId
            ? serviceMap.get(customer.lastServiceId.toString())
            : null;
          const vendor = customer.lastVendorId
            ? vendorMap.get(customer.lastVendorId.toString())
            : null;

          const daysSince = Math.floor(
            (Date.now() - new Date(customer.lastBooking).getTime()) / (1000 * 60 * 60 * 24),
          );

          const serviceName = service?.name || "salon service";
          const vendorName = vendor?.businessName || "your favorite salon";

          const title = `It's been ${daysSince} days!`;
          const message = `Time for your next ${serviceName}? ${vendorName} is ready to welcome you back.`;

          notificationsToCreate.push({
            recipientId: customer._id.toString(),
            recipientType: "customer",
            type: "booking_reminder",
            title,
            message,
            data: {
              vendorId: customer.lastVendorId,
              serviceId: customer.lastServiceId,
              daysSinceLastBooking: daysSince,
              actionUrl: `/salon/${customer.lastVendorId}`,
            },
            channels: ["in_app"],
            status: "pending",
            isSeen: false,
            retryCount: 0,
            maxRetries: 1,
          });
        } catch (err) {
          logger.error("Error building re-engagement notification", { err, customerId: customer._id });
        }
      }

      if (notificationsToCreate.length > 0) {
        await Notification.insertMany(notificationsToCreate, { ordered: false });
        notificationCount = notificationsToCreate.length;
      }

      logger.info(`Generated ${notificationCount} re-engagement notifications`);
      return notificationCount;
    } catch (error) {
      logger.error("Error generating re-engagement notifications", { error });
      return 0;
    }
  }

  /**
   * Generate contextual vendor notifications (e.g., "Your salon has an offer today").
   * Sent when vendor creates a coupon/offer.
   */
  static async notifyFavoriteSalonOffer(
    vendorId: string,
    offerTitle: string,
    offerDiscount: string,
  ): Promise<number> {
    try {
      await connectDB();
      const Favorite = (await import("@/models/Favorite")).default;
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Notification = (await import("@/models/Notification")).default;

      const vendor = await Vendor.findById(vendorId).select("businessName").lean();
      const vendorName = (vendor as any)?.businessName || "Your favorite salon";

      // Get customers who favorited this vendor + past customers
      const [favorites, pastCustomers] = await Promise.all([
        Favorite.find({ vendorId }).select("userId").lean(),
        Booking.distinct("customerId", {
          vendorId,
          status: "completed",
        }),
      ]);

      const favoriteUserIds = favorites.map((f: any) => f.userId.toString());
      const allUserIds = [...new Set([...favoriteUserIds, ...pastCustomers.map(String)])];

      // Limit to prevent spam
      const limitedUserIds = allUserIds.slice(0, 200);

      let count = 0;
      const notifications = limitedUserIds.map((userId) => ({
        recipientId: userId,
        recipientType: "customer" as const,
        type: "system_announcement" as const,
        title: `${vendorName} has a special offer!`,
        message: `${offerTitle} — ${offerDiscount} off. Book now before it ends!`,
        data: {
          vendorId,
          offerTitle,
          offerDiscount,
          actionUrl: `/salon/${vendorId}`,
        },
        channels: ["in_app" as const],
        status: "pending" as const,
        isSeen: false,
        retryCount: 0,
        maxRetries: 1,
      }));

      if (notifications.length > 0) {
        await Notification.insertMany(notifications, { ordered: false });
        count = notifications.length;
      }

      logger.info(`Sent ${count} offer notifications for vendor ${vendorId}`);
      return count;
    } catch (error) {
      logger.error("Error notifying of vendor offer", { error, vendorId });
      return 0;
    }
  }

  /**
   * Generate "slots filling fast" notifications for high-demand time slots.
   * Run periodically (e.g., every 2 hours during business hours).
   */
  static async generateDemandAlerts(): Promise<number> {
    try {
      await connectDB();
      const Booking = (await import("@/models/Booking")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Favorite = (await import("@/models/Favorite")).default;
      const Notification = (await import("@/models/Notification")).default;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      // Find vendors with high booking activity today
      const highDemandVendors = await Booking.aggregate([
        {
          $match: {
            datetime: { $gte: today, $lt: tomorrow },
            status: { $in: ["pending", "confirmed"] },
          },
        },
        {
          $group: {
            _id: "$vendorId",
            bookingCount: { $sum: 1 },
          },
        },
        {
          $match: { bookingCount: { $gte: 5 } }, // 5+ bookings = high demand
        },
        { $limit: 20 },
      ]);

      let totalNotifications = 0;

      if (highDemandVendors.length === 0) {
        logger.info(`Generated 0 demand alert notifications`);
        return 0;
      }

      const vendorIds = highDemandVendors.map((v: any) => v._id);
      const vendorIdsStr = vendorIds.map(String);

      // Batch-fetch all vendor names, favorites, and existing notifications in 3 queries
      const [vendorDocs, allFavorites, existingNotifs] = await Promise.all([
        Vendor.find({ _id: { $in: vendorIds } }).select("businessName").lean(),
        Favorite.find({ vendorId: { $in: vendorIdsStr } })
          .select("userId vendorId")
          .limit(1000)
          .lean(),
        (() => {
          const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
          return Notification.find({
            type: "system_announcement",
            "data.demandAlert": true,
            "data.vendorId": { $in: vendorIdsStr },
            createdAt: { $gte: oneDayAgo },
          }).select("recipientId data.vendorId").lean();
        })(),
      ]);

      const vendorNameMap = new Map(
        (vendorDocs as any[]).map((v: any) => [v._id.toString(), v.businessName]),
      );
      const bookingCountMap = new Map(
        highDemandVendors.map((v: any) => [v._id.toString(), v.bookingCount]),
      );

      // Build a set of already-notified user:vendor pairs
      const existingSet = new Set(
        (existingNotifs as any[]).map((n: any) => `${n.recipientId}:${n.data?.vendorId}`),
      );

      // Build notifications, skipping duplicates
      const notificationsToCreate = [];
      for (const fav of allFavorites as any[]) {
        const userId = fav.userId?.toString();
        const vendorId = fav.vendorId?.toString();
        if (!userId || !vendorId) continue;

        const key = `${userId}:${vendorId}`;
        if (existingSet.has(key)) continue;

        const vendorName = vendorNameMap.get(vendorId);
        if (!vendorName) continue;

        const bookingCount = bookingCountMap.get(vendorId) || 0;

        notificationsToCreate.push({
          recipientId: userId,
          recipientType: "customer",
          type: "system_announcement",
          title: `Slots filling fast at ${vendorName}`,
          message: `${vendorName} already has ${bookingCount} bookings today. Book now to secure your preferred time.`,
          data: {
            vendorId,
            bookingCount,
            demandAlert: true,
            actionUrl: `/salon/${vendorId}`,
          },
          channels: ["in_app"],
          status: "pending",
          isSeen: false,
          retryCount: 0,
          maxRetries: 1,
        });
      }

      if (notificationsToCreate.length > 0) {
        await Notification.insertMany(notificationsToCreate, { ordered: false });
        totalNotifications = notificationsToCreate.length;
      }

      logger.info(`Generated ${totalNotifications} demand alert notifications`);
      return totalNotifications;
    } catch (error) {
      logger.error("Error generating demand alerts", { error });
      return 0;
    }
  }
}
