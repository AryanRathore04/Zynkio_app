import mongoose, { Schema, Document } from "mongoose";

export interface IVendor extends Document {
  vendorId?: string; // Structured ID: ServiceCode + PinCode + Sequential (e.g., SAL452012001)
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  password: string; // hashed
  googleId?: string;
  facebookId?: string;
  businessName?: string;
  businessType?: string;
  serviceType?: "home" | "in_store" | "both"; // Whether vendor offers home service, in-store, or both
  businessAddress?: {
    street: string;
    area?: string; // Locality/Area for precise location matching
    city: string;
    state: string;
    zipCode: string;
    country?: string;
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
  location?: {
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
  verified: boolean;
  status: "pending_approval" | "approved" | "rejected" | "suspended";

  // NEW: Strict Gating Fields (REQUIRED for production vendor onboarding)
  phoneVerified: boolean; // Phone verification status (GATE 1)
  authProvider: "google" | "facebook" | "email" | "phone"; // Authentication method used
  vendorStatus: "inactive" | "active" | "suspended"; // Vendor activation status
  phoneVerifiedAt?: Date; // Timestamp when phone was verified

  // KYC Verification fields
  kycVerificationId?: mongoose.Types.ObjectId; // Link to VendorVerification document
  kycStatus?:
    | "not_started" // Vendor hasn't uploaded any KYC documents yet
    | "pending" // Documents uploaded, awaiting admin review (GATE 2)
    | "submitted" // Alias for pending (for consistency)
    | "under_review" // Admin is actively reviewing documents
    | "approved" // All documents approved, KYC complete (GATE 3)
    | "rejected" // One or more documents rejected, needs re-upload
    | "incomplete"; // Some documents still missing
  kycCompletedAt?: Date; // When KYC was fully approved
  kycSubmittedAt?: Date; // When KYC documents were first submitted
  kycRequiredDocuments?: string[]; // List of required document types for this vendor

  // Approval tracking
  approvedAt?: Date; // When vendor was approved by admin (GATE 4)
  rating?: number; // DEPRECATED - use averageRating
  averageRating: number; // Calculated from reviews (0-5)
  ratingSum: number; // Sum of all ratings (for atomic updates)
  ratingCount: number; // Total number of reviews
  totalReviews?: number; // DEPRECATED - use ratingCount
  totalBookings?: number;
  profileImage?: string;
  images?: string[];
  onboardingCompleted?: boolean;
  isProvisional?: boolean; // True while conversion is in-progress (not yet fully onboarded)
  convertedFromCustomerId?: string; // The customer _id this vendor was converted from
  description?: string;
  refreshToken?: string;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  passwordChangedAt?: Date; // Token invalidation: tokens issued before this are rejected
  failedLoginAttempts?: number;
  lockUntil?: Date;
  userType: "vendor"; // Virtual field
  // Online/Offline tracking (Phase 4)
  lastHeartbeat?: Date; // Last time vendor sent heartbeat
  isOnline?: boolean; // Computed: true if lastHeartbeat within 2 minutes
  lastSeen?: Date; // Last activity timestamp
  payoutSettings?: {
    linkedAccountId?: string;
    accountNumber?: string;
    ifscCode?: string;
    accountHolderName?: string;
    bankName?: string;
    accountType?: "savings" | "current";
    upiId?: string;
    panNumber?: string;
    gstNumber?: string;
    isVerified: boolean;
    verifiedAt?: Date;
    lastUpdated?: Date;
    // Razorpay specific fields
    razorpayContactId?: string; // Razorpay contact ID
    razorpayFundAccountId?: string; // Razorpay fund account ID
    autoPayoutEnabled?: boolean; // Enable/disable automatic payouts
    preferredPayoutMode?: "IMPS" | "NEFT" | "RTGS" | "UPI"; // Preferred payout method
  };
  createdAt: Date;
  updatedAt: Date;
}

const VendorSchema = new Schema<IVendor>(
  {
    vendorId: {
      type: String,
      unique: true,
      sparse: true, // Allow null/undefined for existing vendors
      trim: true,
      index: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 100,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
    },
    password: {
      type: String,
      required: false, // Optional for OAuth users
      minlength: 6,
      select: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    facebookId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    businessName: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    businessType: {
      type: String,
      trim: true,
      maxlength: 50,
    },
    serviceType: {
      type: String,
      enum: ["home", "in_store", "both"],
      default: "in_store",
    },
    businessAddress: {
      street: { type: String, trim: true, maxlength: 200 },
      area: { type: String, trim: true, maxlength: 100 }, // Locality/Area
      city: { type: String, trim: true, maxlength: 50 },
      state: { type: String, trim: true, maxlength: 50 },
      zipCode: { type: String, trim: true, maxlength: 10 },
      country: { type: String, trim: true, maxlength: 60 },
      coordinates: {
        latitude: { type: Number },
        longitude: { type: Number },
      },
    },
    location: {
      coordinates: {
        latitude: { type: Number },
        longitude: { type: Number },
      },
    },
    verified: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["pending_approval", "approved", "rejected", "suspended"],
      default: "pending_approval",
    },

    // NEW: Strict Gating Fields (REQUIRED for production vendor onboarding)
    phoneVerified: {
      type: Boolean,
      default: false,
      required: true,
    },
    authProvider: {
      type: String,
      enum: ["google", "facebook", "email", "phone"],
      default: "email", // Default to email for existing records
      required: false, // Made optional for backward compatibility
    },
    vendorStatus: {
      type: String,
      enum: ["inactive", "active", "suspended"],
      default: "inactive",
      required: true,
    },
    phoneVerifiedAt: {
      type: Date,
    },

    // KYC Verification fields
    kycVerificationId: {
      type: Schema.Types.ObjectId,
      ref: "VendorVerification",
    },
    kycStatus: {
      type: String,
      enum: [
        "not_started",
        "pending",
        "submitted", // Alias for pending
        "under_review",
        "approved",
        "rejected",
        "incomplete",
      ],
      default: "not_started",
    },
    kycCompletedAt: {
      type: Date,
    },
    kycSubmittedAt: {
      type: Date,
    },
    kycRequiredDocuments: {
      type: [String],
      default: [],
    },
    approvedAt: {
      type: Date,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    averageRating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    ratingSum: {
      type: Number,
      default: 0,
      min: 0,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalBookings: {
      type: Number,
      default: 0,
    },
    profileImage: String,
    images: [String],
    onboardingCompleted: { type: Boolean, default: false },
    isProvisional: { type: Boolean, default: false, index: true },
    convertedFromCustomerId: { type: String, select: false },
    description: {
      type: String,
      maxlength: 1000,
    },
    refreshToken: {
      type: String,
      select: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    passwordChangedAt: {
      type: Date,
    },
    // Online/Offline tracking (Phase 4)
    lastHeartbeat: {
      type: Date,
      default: null,
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    lastSeen: {
      type: Date,
      default: null,
    },
    payoutSettings: {
      linkedAccountId: { type: String, sparse: true },
      accountNumber: { type: String, select: false },
      ifscCode: { type: String },
      accountHolderName: { type: String },
      bankName: { type: String },
      accountType: {
        type: String,
        enum: ["savings", "current"],
      },
      upiId: { type: String },
      panNumber: { type: String, select: false },
      gstNumber: { type: String },
      isVerified: { type: Boolean, default: false },
      verifiedAt: { type: Date },
      lastUpdated: { type: Date, default: Date.now },
      // Razorpay fields
      razorpayContactId: { type: String },
      razorpayFundAccountId: { type: String },
      autoPayoutEnabled: { type: Boolean, default: false },
      preferredPayoutMode: {
        type: String,
        enum: ["IMPS", "NEFT", "RTGS", "UPI"],
        default: "IMPS",
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Indexes (email is already unique in schema, no need to add index again)
VendorSchema.index({ status: 1 });
VendorSchema.index({ "businessAddress.city": 1, status: 1 });
VendorSchema.index({ "businessAddress.coordinates": "2dsphere" });
VendorSchema.index({ createdAt: -1 });
VendorSchema.index({ rating: -1 });
VendorSchema.index({ serviceType: 1, status: 1 });

// Text indexes for search functionality
VendorSchema.index({
  businessName: "text",
  firstName: "text",
  lastName: "text",
  "businessAddress.street": "text",
  "businessAddress.area": "text",
  "businessAddress.city": "text",
  "businessAddress.state": "text",
});

// Individual indexes for location-based queries
VendorSchema.index({ "businessAddress.area": 1, status: 1 });
VendorSchema.index({ "businessAddress.state": 1, status: 1 });

// Virtual for full name
VendorSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for userType
VendorSchema.virtual("userType").get(function () {
  return "vendor";
});

// Pre-save hook for logging and validation
VendorSchema.pre("save", function (next) {
  // SECURITY: Ensure either password or googleId is present
  if (!this.password && !this.googleId && !this.phone) {
    return next(
      new Error(
        "User must have a password, Google account linked, or phone number",
      ),
    );
  }

  // If email provided but not googleId, password should ideally be present unless phone auth
  if (this.email && !this.googleId && !this.password && !this.phone) {
    return next(
      new Error("Password is required for email-based authentication"),
    );
  }

  if (process.env.NODE_ENV !== "production") {
    console.log("🔵 [VENDOR MODEL] Pre-save hook triggered for vendor:", {
      isNew: this.isNew,
      email: this.email,
      modifiedPaths: this.modifiedPaths(),
      hasGoogleId: !!this.googleId,
    });
  }

  if (this.isNew) {
    if (process.env.NODE_ENV !== "production") {
      console.log("🔵 [VENDOR MODEL] Creating new vendor with data:", {
        email: this.email,
        firstName: this.firstName,
        lastName: this.lastName,
        businessName: this.businessName,
        status: this.status,
        authMethod: this.googleId ? "google" : "standard",
      });
    }
  }
  next();
});

// Post-save hook for logging
VendorSchema.post("save", function (doc: any) {
  if (process.env.NODE_ENV !== "production") {
    console.log("🟢 [VENDOR MODEL] Vendor saved successfully:", {
      vendorId: doc._id.toString(),
      email: doc.email,
      businessName: doc.businessName,
      status: doc.status,
    });
  }
});

// Method to get safe user data (without password)
VendorSchema.methods.toSafeObject = function () {
  const { password, ...safeUser } = this.toObject();
  return safeUser;
};

export default mongoose.models.Vendor ||
  mongoose.model<IVendor>("Vendor", VendorSchema);
