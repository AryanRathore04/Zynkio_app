import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * SearchLog Model
 *
 * Tracks all search queries to calculate:
 * - Most searched services
 * - Search → booking conversion rate
 * - Trending services
 * - Popular search terms
 */

export interface ISearchLog extends Document {
  // User tracking
  userId?: string; // Customer ID if logged in
  sessionId: string; // Browser session ID (for anonymous tracking)
  userAgent?: string;
  ipAddress?: string;

  // Search details
  searchQuery?: string; // Text search query
  searchType: "service" | "location" | "vendor" | "general";

  // Search filters
  filters: {
    service?: string; // Service category
    serviceCategory?: string;
    city?: string;
    state?: string;
    minRating?: number;
    priceRange?: string;
    date?: Date;
    sortBy?: string;
  };

  // Location context
  userLocation?: {
    city?: string;
    state?: string;
    coordinates?: [number, number]; // [longitude, latitude]
  };

  // Results
  resultsCount: number;
  resultsShown: string[]; // Vendor IDs returned
  clickedResults: string[]; // Vendor IDs clicked

  // Conversion tracking
  bookingMade?: boolean;
  bookingId?: string;
  bookingCreatedAt?: Date;
  conversionTime?: number; // Milliseconds from search to booking

  // Metadata
  source: "header" | "homepage" | "salons_page" | "mobile_app";
  referrer?: string;

  createdAt: Date;
  updatedAt: Date;
}

// Static method types
export interface ISearchLogModel extends Model<ISearchLog> {
  getMostSearchedServices(
    limit?: number,
    startDate?: Date,
    endDate?: Date,
  ): Promise<any[]>;

  getConversionRate(
    startDate?: Date,
    endDate?: Date,
  ): Promise<{
    totalSearches: number;
    totalBookings: number;
    conversionRate: number;
    avgConversionTimeMinutes: number;
  }>;

  getTrendingServices(
    currentWeekStart: Date,
    previousWeekStart: Date,
    limit?: number,
  ): Promise<any[]>;
}

const SearchLogSchema = new Schema<ISearchLog, ISearchLogModel>(
  {
    // User tracking
    userId: {
      type: String,
      ref: "Customer",
      sparse: true, // Allow multiple nulls for anonymous users
    },
    sessionId: {
      type: String,
      required: true,
      index: true,
    },
    userAgent: {
      type: String,
      maxlength: 500,
    },
    ipAddress: {
      type: String,
      maxlength: 50,
    },

    // Search details
    searchQuery: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    searchType: {
      type: String,
      enum: ["service", "location", "vendor", "general"],
      default: "general",
      required: true,
    },

    // Filters
    filters: {
      service: { type: String, trim: true },
      serviceCategory: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      minRating: { type: Number, min: 0, max: 5 },
      priceRange: { type: String },
      date: { type: Date },
      sortBy: { type: String },
    },

    // Location
    userLocation: {
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      coordinates: {
        type: [Number], // [longitude, latitude]
        validate: {
          validator: function (coords: number[]) {
            return (
              !coords ||
              (coords.length === 2 &&
                coords[0] >= -180 &&
                coords[0] <= 180 &&
                coords[1] >= -90 &&
                coords[1] <= 90)
            );
          },
          message: "Invalid coordinates format",
        },
      },
    },

    // Results
    resultsCount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    resultsShown: {
      type: [String],
      default: [],
    },
    clickedResults: {
      type: [String],
      default: [],
    },

    // Conversion
    bookingMade: {
      type: Boolean,
      default: false,
    },
    bookingId: {
      type: String,
      ref: "Booking",
      sparse: true,
    },
    bookingCreatedAt: {
      type: Date,
    },
    conversionTime: {
      type: Number, // Milliseconds
      min: 0,
    },

    // Metadata
    source: {
      type: String,
      enum: ["header", "homepage", "salons_page", "mobile_app"],
      default: "salons_page",
    },
    referrer: {
      type: String,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    // Automatically remove old logs after 6 months
    expireAfterSeconds: 15552000, // 180 days
  },
);

// Indexes for analytics queries
SearchLogSchema.index({ createdAt: -1 }); // Recent searches
SearchLogSchema.index({ userId: 1, createdAt: -1 }); // User search history
SearchLogSchema.index({ sessionId: 1, createdAt: -1 }); // Session tracking
SearchLogSchema.index({ searchQuery: "text" }); // Text search on queries
SearchLogSchema.index({ "filters.service": 1, createdAt: -1 }); // Service searches
SearchLogSchema.index({ "filters.city": 1, createdAt: -1 }); // Location searches
SearchLogSchema.index({ bookingMade: 1 }); // Conversion analysis
SearchLogSchema.index({ searchType: 1, createdAt: -1 }); // Search type breakdown

// Compound indexes for complex queries
SearchLogSchema.index({
  createdAt: -1,
  bookingMade: 1,
}); // Conversion rate over time

SearchLogSchema.index({
  "filters.service": 1,
  createdAt: -1,
  bookingMade: 1,
}); // Service-specific conversion

// TTL index (handled by expireAfterSeconds above)
SearchLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15552000 });

// Static methods for analytics

SearchLogSchema.statics.getMostSearchedServices = async function (
  limit: number = 10,
  startDate?: Date,
  endDate?: Date,
) {
  const match: any = { "filters.service": { $exists: true, $ne: null } };
  if (startDate) match.createdAt = { $gte: startDate };
  if (endDate) match.createdAt = { ...match.createdAt, $lte: endDate };

  return this.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$filters.service",
        searchCount: { $sum: 1 },
        bookingCount: {
          $sum: { $cond: [{ $eq: ["$bookingMade", true] }, 1, 0] },
        },
        avgResultsCount: { $avg: "$resultsCount" },
      },
    },
    {
      $project: {
        service: "$_id",
        searchCount: 1,
        bookingCount: 1,
        conversionRate: {
          $multiply: [{ $divide: ["$bookingCount", "$searchCount"] }, 100],
        },
        avgResultsCount: { $round: ["$avgResultsCount", 0] },
      },
    },
    { $sort: { searchCount: -1 } },
    { $limit: limit },
  ]);
};

SearchLogSchema.statics.getConversionRate = async function (
  startDate?: Date,
  endDate?: Date,
) {
  const match: any = {};
  if (startDate) match.createdAt = { $gte: startDate };
  if (endDate) match.createdAt = { ...match.createdAt, $lte: endDate };

  const result = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalSearches: { $sum: 1 },
        totalBookings: {
          $sum: { $cond: [{ $eq: ["$bookingMade", true] }, 1, 0] },
        },
        avgConversionTime: {
          $avg: {
            $cond: [
              { $and: [{ $eq: ["$bookingMade", true] }, "$conversionTime"] },
              "$conversionTime",
              null,
            ],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalSearches: 1,
        totalBookings: 1,
        conversionRate: {
          $multiply: [{ $divide: ["$totalBookings", "$totalSearches"] }, 100],
        },
        avgConversionTimeMinutes: {
          $divide: ["$avgConversionTime", 60000],
        }, // Convert ms to minutes
      },
    },
  ]);

  return (
    result[0] || {
      totalSearches: 0,
      totalBookings: 0,
      conversionRate: 0,
      avgConversionTimeMinutes: 0,
    }
  );
};

SearchLogSchema.statics.getTrendingServices = async function (
  currentWeekStart: Date,
  previousWeekStart: Date,
  limit: number = 10,
) {
  const currentWeekEnd = new Date(currentWeekStart);
  currentWeekEnd.setDate(currentWeekEnd.getDate() + 7);

  const previousWeekEnd = new Date(previousWeekStart);
  previousWeekEnd.setDate(previousWeekEnd.getDate() + 7);

  // Get current week searches
  const currentWeek = await this.aggregate([
    {
      $match: {
        createdAt: { $gte: currentWeekStart, $lt: currentWeekEnd },
        "filters.service": { $exists: true, $ne: null },
      },
    },
    {
      $group: {
        _id: "$filters.service",
        currentCount: { $sum: 1 },
      },
    },
  ]);

  // Get previous week searches
  const previousWeek = await this.aggregate([
    {
      $match: {
        createdAt: { $gte: previousWeekStart, $lt: previousWeekEnd },
        "filters.service": { $exists: true, $ne: null },
      },
    },
    {
      $group: {
        _id: "$filters.service",
        previousCount: { $sum: 1 },
      },
    },
  ]);

  // Merge and calculate growth
  const serviceMap = new Map();

  currentWeek.forEach((s: any) => {
    serviceMap.set(s._id, {
      service: s._id,
      currentCount: s.currentCount,
      previousCount: 0,
    });
  });

  previousWeek.forEach((s: any) => {
    if (serviceMap.has(s._id)) {
      serviceMap.get(s._id).previousCount = s.previousCount;
    } else {
      serviceMap.set(s._id, {
        service: s._id,
        currentCount: 0,
        previousCount: s.previousCount,
      });
    }
  });

  const trending = Array.from(serviceMap.values())
    .map((s: any) => ({
      ...s,
      growthRate:
        s.previousCount > 0
          ? ((s.currentCount - s.previousCount) / s.previousCount) * 100
          : s.currentCount > 0
          ? 100
          : 0,
      absoluteGrowth: s.currentCount - s.previousCount,
    }))
    .filter((s) => s.growthRate > 0) // Only trending up
    .sort((a, b) => b.growthRate - a.growthRate)
    .slice(0, limit);

  return trending;
};

export default (mongoose.models.SearchLog as ISearchLogModel) ||
  mongoose.model<ISearchLog, ISearchLogModel>("SearchLog", SearchLogSchema);
