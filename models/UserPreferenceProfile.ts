import mongoose, { Schema, Document } from "mongoose";

// ─── User Preference Profile Model ─────────────────────────────────────────────
// Materialized view of user behavioral preferences.
// Rebuilt periodically from UserActivity data.
// Used by the recommendation engine for fast lookups.
// ────────────────────────────────────────────────────────────────────────────────

export interface IUserPreferenceProfile extends Document {
  userId: string;

  // Derived preferences
  preferredCategories: Array<{
    category: string;
    score: number; // weighted score based on views, bookings, etc.
  }>;

  preferredLocations: Array<{
    city: string;
    state?: string;
    score: number;
  }>;

  pricePreference: {
    avgSpend: number;
    minSpend: number;
    maxSpend: number;
    budgetTier: "budget" | "mid" | "premium" | "luxury";
  };

  timePreference: {
    preferredTimeOfDay: "morning" | "afternoon" | "evening" | "night";
    preferredDays: number[]; // 0-6
    avgBookingFrequencyDays: number; // Average days between bookings
  };

  genderPreference: "male" | "female" | "unisex" | null;
  serviceTypePreference: "home" | "in_store" | "both" | null;

  // Engagement metrics
  engagementLevel: "new" | "casual" | "regular" | "power_user";
  totalBookings: number;
  totalCancellations: number;
  cancellationRate: number;
  lastBookingDate?: Date;
  lastActiveDate?: Date;
  daysSinceLastBooking?: number;
  daysSinceLastActive?: number;

  // For re-engagement
  rebookableServices: Array<{
    serviceId: string;
    serviceName: string;
    vendorId: string;
    vendorName: string;
    lastBookedAt: Date;
    price: number;
    category: string;
    bookCount: number;
  }>;

  // Birthday & personal
  birthday?: Date;
  birthdayMonth?: number;

  // Profile version (for cache busting)
  version: number;
  lastComputedAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

const UserPreferenceProfileSchema = new Schema<IUserPreferenceProfile>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    preferredCategories: [
      {
        category: String,
        score: { type: Number, default: 0 },
      },
    ],

    preferredLocations: [
      {
        city: String,
        state: String,
        score: { type: Number, default: 0 },
      },
    ],

    pricePreference: {
      avgSpend: { type: Number, default: 0 },
      minSpend: { type: Number, default: 0 },
      maxSpend: { type: Number, default: 0 },
      budgetTier: {
        type: String,
        enum: ["budget", "mid", "premium", "luxury"],
        default: "mid",
      },
    },

    timePreference: {
      preferredTimeOfDay: {
        type: String,
        enum: ["morning", "afternoon", "evening", "night"],
        default: "afternoon",
      },
      preferredDays: [{ type: Number, min: 0, max: 6 }],
      avgBookingFrequencyDays: { type: Number, default: 30 },
    },

    genderPreference: {
      type: String,
      enum: ["male", "female", "unisex", null],
      default: null,
    },

    serviceTypePreference: {
      type: String,
      enum: ["home", "in_store", "both", null],
      default: null,
    },

    engagementLevel: {
      type: String,
      enum: ["new", "casual", "regular", "power_user"],
      default: "new",
    },

    totalBookings: { type: Number, default: 0 },
    totalCancellations: { type: Number, default: 0 },
    cancellationRate: { type: Number, default: 0 },
    lastBookingDate: Date,
    lastActiveDate: Date,
    daysSinceLastBooking: Number,
    daysSinceLastActive: Number,

    rebookableServices: [
      {
        serviceId: String,
        serviceName: String,
        vendorId: String,
        vendorName: String,
        lastBookedAt: Date,
        price: Number,
        category: String,
        bookCount: { type: Number, default: 1 },
      },
    ],

    birthday: Date,
    birthdayMonth: Number,

    version: { type: Number, default: 1 },
    lastComputedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  },
);

// Index for engagement-based queries
UserPreferenceProfileSchema.index({ engagementLevel: 1, lastActiveDate: -1 });
UserPreferenceProfileSchema.index({ birthdayMonth: 1 });
UserPreferenceProfileSchema.index({ "preferredCategories.category": 1 });
UserPreferenceProfileSchema.index({ lastBookingDate: 1 });

export default mongoose.models.UserPreferenceProfile ||
  mongoose.model<IUserPreferenceProfile>("UserPreferenceProfile", UserPreferenceProfileSchema);
