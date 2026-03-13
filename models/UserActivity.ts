import mongoose, { Schema, Document } from "mongoose";

// ─── User Activity Model ───────────────────────────────────────────────────────
// Tracks structured behavioral data for the recommendation engine.
// Each document represents a single interaction event.
// TTL: auto-expires after 365 days for GDPR compliance.
// ────────────────────────────────────────────────────────────────────────────────

export type ActivityType =
  | "page_view"
  | "store_view"
  | "service_view"
  | "search"
  | "filter_applied"
  | "booking_created"
  | "booking_completed"
  | "booking_cancelled"
  | "coupon_used"
  | "favorite_added"
  | "favorite_removed"
  | "review_submitted"
  | "share"
  | "rebook_clicked"
  | "recommendation_clicked"
  | "notification_opened";

export interface IUserActivity extends Document {
  userId: string;
  sessionId: string;
  activityType: ActivityType;

  // What was interacted with
  targetType?: "vendor" | "service" | "coupon" | "notification" | "page";
  targetId?: string;
  targetName?: string;

  // Context
  context: {
    page?: string;           // URL path
    referrer?: string;       // Where user came from
    device?: "mobile" | "tablet" | "desktop";
    userAgent?: string;
  };

  // Service/Store specific data
  serviceData?: {
    category?: string;
    price?: number;
    duration?: number;
    serviceType?: "home" | "in_store" | "both";
  };

  // Search data
  searchData?: {
    query?: string;
    filters?: {
      gender?: string;
      city?: string;
      state?: string;
      category?: string;
      minRating?: number;
      maxPrice?: number;
      minPrice?: number;
      serviceType?: string;
      sortBy?: string;
    };
    resultsCount?: number;
    resultClicked?: boolean;
    clickedPosition?: number;
  };

  // Booking data
  bookingData?: {
    bookingId?: string;
    vendorId?: string;
    serviceId?: string;
    totalPrice?: number;
    timeOfDay?: "morning" | "afternoon" | "evening" | "night";
    dayOfWeek?: number; // 0-6
    isHomeService?: boolean;
    couponCode?: string;
    cancellationReason?: string;
  };

  // Location data
  location?: {
    city?: string;
    state?: string;
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };

  // Engagement metrics
  engagement?: {
    dwellTimeMs?: number;      // Time spent on page/store in ms
    scrollDepth?: number;       // 0-100 percentage
    interactionCount?: number;  // Clicks, taps etc on the page
  };

  // Gender preference tracking
  genderPreference?: "male" | "female" | "unisex";

  createdAt: Date;
  updatedAt: Date;
}

const UserActivitySchema = new Schema<IUserActivity>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      index: true,
    },
    activityType: {
      type: String,
      required: true,
      enum: [
        "page_view",
        "store_view",
        "service_view",
        "search",
        "filter_applied",
        "booking_created",
        "booking_completed",
        "booking_cancelled",
        "coupon_used",
        "favorite_added",
        "favorite_removed",
        "review_submitted",
        "share",
        "rebook_clicked",
        "recommendation_clicked",
        "notification_opened",
      ],
      index: true,
    },

    targetType: {
      type: String,
      enum: ["vendor", "service", "coupon", "notification", "page"],
    },
    targetId: String,
    targetName: String,

    context: {
      page: String,
      referrer: String,
      device: {
        type: String,
        enum: ["mobile", "tablet", "desktop"],
      },
      userAgent: String,
    },

    serviceData: {
      category: String,
      price: Number,
      duration: Number,
      serviceType: {
        type: String,
        enum: ["home", "in_store", "both"],
      },
    },

    searchData: {
      query: String,
      filters: {
        gender: String,
        city: String,
        state: String,
        category: String,
        minRating: Number,
        maxPrice: Number,
        minPrice: Number,
        serviceType: String,
        sortBy: String,
      },
      resultsCount: Number,
      resultClicked: Boolean,
      clickedPosition: Number,
    },

    bookingData: {
      bookingId: String,
      vendorId: String,
      serviceId: String,
      totalPrice: Number,
      timeOfDay: {
        type: String,
        enum: ["morning", "afternoon", "evening", "night"],
      },
      dayOfWeek: { type: Number, min: 0, max: 6 },
      isHomeService: Boolean,
      couponCode: String,
      cancellationReason: String,
    },

    location: {
      city: String,
      state: String,
      coordinates: {
        latitude: Number,
        longitude: Number,
      },
    },

    engagement: {
      dwellTimeMs: Number,
      scrollDepth: Number,
      interactionCount: Number,
    },

    genderPreference: {
      type: String,
      enum: ["male", "female", "unisex"],
    },
  },
  {
    timestamps: true,
  },
);

// ─── Indexes ────────────────────────────────────────────────────────────────────

// For recommendation queries: user's recent activity by type
UserActivitySchema.index({ userId: 1, activityType: 1, createdAt: -1 });

// For trending/popular queries
UserActivitySchema.index({ targetId: 1, activityType: 1, createdAt: -1 });

// For search analytics
UserActivitySchema.index({ "searchData.query": 1, createdAt: -1 });

// For location-based analytics
UserActivitySchema.index({ "location.city": 1, activityType: 1 });

// TTL index: auto-delete after 365 days for GDPR compliance
UserActivitySchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

// For session-level analysis
UserActivitySchema.index({ sessionId: 1, createdAt: 1 });

// ─── Static Methods ─────────────────────────────────────────────────────────────

UserActivitySchema.statics.getRecentlyViewed = async function (
  userId: string,
  targetType: string,
  limit: number = 10,
) {
  return this.aggregate([
    {
      $match: {
        userId,
        activityType: targetType === "vendor" ? "store_view" : "service_view",
        targetId: { $exists: true },
      },
    },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$targetId",
        lastViewed: { $first: "$createdAt" },
        viewCount: { $sum: 1 },
        targetName: { $first: "$targetName" },
        serviceData: { $first: "$serviceData" },
      },
    },
    { $sort: { lastViewed: -1 } },
    { $limit: limit },
  ]);
};

UserActivitySchema.statics.getUserPreferenceProfile = async function (
  userId: string,
) {
  const [
    topCategories,
    topLocations,
    priceRange,
    timePreferences,
    genderPref,
  ] = await Promise.all([
    // Top service categories
    this.aggregate([
      {
        $match: {
          userId,
          activityType: { $in: ["booking_completed", "service_view", "store_view"] },
          "serviceData.category": { $exists: true },
        },
      },
      {
        $group: {
          _id: "$serviceData.category",
          score: {
            $sum: {
              $switch: {
                branches: [
                  { case: { $eq: ["$activityType", "booking_completed"] }, then: 10 },
                  { case: { $eq: ["$activityType", "service_view"] }, then: 3 },
                  { case: { $eq: ["$activityType", "store_view"] }, then: 1 },
                ],
                default: 1,
              },
            },
          },
        },
      },
      { $sort: { score: -1 } },
      { $limit: 5 },
    ]),

    // Top locations
    this.aggregate([
      {
        $match: {
          userId,
          "location.city": { $exists: true },
        },
      },
      {
        $group: {
          _id: "$location.city",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 3 },
    ]),

    // Price range preference
    this.aggregate([
      {
        $match: {
          userId,
          activityType: { $in: ["booking_completed", "booking_created"] },
          "bookingData.totalPrice": { $exists: true, $gt: 0 },
        },
      },
      {
        $group: {
          _id: null,
          avgPrice: { $avg: "$bookingData.totalPrice" },
          minPrice: { $min: "$bookingData.totalPrice" },
          maxPrice: { $max: "$bookingData.totalPrice" },
          count: { $sum: 1 },
        },
      },
    ]),

    // Time of day preference
    this.aggregate([
      {
        $match: {
          userId,
          activityType: { $in: ["booking_completed", "booking_created"] },
          "bookingData.timeOfDay": { $exists: true },
        },
      },
      {
        $group: {
          _id: "$bookingData.timeOfDay",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]),

    // Gender preference
    this.aggregate([
      {
        $match: {
          userId,
          genderPreference: { $exists: true },
        },
      },
      {
        $group: {
          _id: "$genderPreference",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 1 },
    ]),
  ]);

  return {
    topCategories: topCategories.map((c: any) => ({ category: c._id, score: c.score })),
    topLocations: topLocations.map((l: any) => ({ city: l._id, count: l.count })),
    priceRange: priceRange[0] || { avgPrice: 0, minPrice: 0, maxPrice: 0, count: 0 },
    timePreferences: timePreferences.map((t: any) => ({ timeOfDay: t._id, count: t.count })),
    genderPreference: genderPref[0]?._id || null,
  };
};

export default mongoose.models.UserActivity ||
  mongoose.model<IUserActivity>("UserActivity", UserActivitySchema);
