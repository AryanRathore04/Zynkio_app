import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  password: string; // hashed
  googleId?: string;
  userType: "customer" | "vendor" | "admin";
  businessName?: string;
  businessType?: string;
  businessAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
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
  status: "active" | "pending_approval" | "approved" | "rejected" | "suspended";
  rating?: number;
  totalReviews?: number; // Total number of reviews received
  totalBookings?: number;
  profileImage?: string;
  images?: string[]; // Array of image URLs for vendor galleries
  onboardingCompleted?: boolean; // Track if vendor completed onboarding
  description?: string;
  refreshToken?: string; // store latest refresh token for validation and revocation
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  failedLoginAttempts?: number;
  lockUntil?: Date;

  // Payout information for vendors (Phase 3: Razorpay Route Integration)
  payoutSettings?: {
    linkedAccountId?: string; // Razorpay Linked Account ID
    accountNumber?: string; // Last 4 digits only
    ifscCode?: string;
    accountHolderName?: string;
    bankName?: string;
    accountType?: "savings" | "current";
    upiId?: string;
    panNumber?: string; // Required for KYC
    gstNumber?: string; // Optional for businesses
    isVerified: boolean;
    verifiedAt?: Date;
    lastUpdated?: Date;
  };

  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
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
      required: false, // Optional - supports phone-only auth
      unique: true, // Email must be unique if provided
      sparse: true, // Allows multiple null values
      lowercase: true,
      trim: true,
      maxlength: 100,
    },
    phone: {
      type: String,
      required: false, // Optional - supports email-only auth
      unique: true, // Phone must be unique if provided
      sparse: true, // Allows multiple null values
      trim: true,
      maxlength: 20,
    },
    password: {
      type: String,
      required: false, // Optional - not needed for phone-only auth or Google auth
      minlength: 6,
      select: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    userType: {
      type: String,
      enum: ["customer", "vendor", "admin"],
      default: "customer",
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
    businessAddress: {
      street: { type: String, trim: true, maxlength: 200 },
      city: { type: String, trim: true, maxlength: 50 },
      state: { type: String, trim: true, maxlength: 50 },
      zipCode: { type: String, trim: true, maxlength: 10 },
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
      enum: ["active", "pending_approval", "approved", "rejected", "suspended"],
      default: "active",
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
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
    images: [String], // Array of image URLs for vendor galleries
    onboardingCompleted: { type: Boolean, default: false },
    description: {
      type: String,
      maxlength: 1000,
    },
    refreshToken: {
      type: String,
      select: false, // exclude from queries by default for security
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

    // Payout settings for vendors (Phase 3: Razorpay Route)
    payoutSettings: {
      linkedAccountId: { type: String, sparse: true },
      accountNumber: { type: String, select: false }, // Store only last 4 digits
      ifscCode: { type: String },
      accountHolderName: { type: String },
      bankName: { type: String },
      accountType: {
        type: String,
        enum: ["savings", "current"],
      },
      upiId: { type: String },
      panNumber: { type: String, select: false }, // Sensitive
      gstNumber: { type: String },
      isVerified: { type: Boolean, default: false },
      verifiedAt: { type: Date },
      lastUpdated: { type: Date, default: Date.now },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Enhanced indexes for better query performance
// Note: email unique index defined in schema with sparse: true
// Note: phone unique index defined in schema with sparse: true
UserSchema.index({ email: 1, userType: 1 }); // Compound for auth queries
UserSchema.index({ userType: 1, status: 1 }); // Compound for filtering active vendors/customers
UserSchema.index({ "businessAddress.city": 1, userType: 1, status: 1 }); // Location-based vendor search
UserSchema.index({ "businessAddress.coordinates": "2dsphere" }); // Geospatial index for location queries
UserSchema.index({ status: 1 }); // Quick status filtering
UserSchema.index({ createdAt: -1 }); // Recent users
UserSchema.index({ rating: -1 }); // Top-rated vendors
UserSchema.index({ businessName: "text", firstName: "text", lastName: "text" }); // Text search

// Virtual for full name
UserSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Pre-save hook for validation and logging
UserSchema.pre("save", function (next) {
  // SECURITY: Validate authentication method requirements
  // At least one identifier (email or phone) must be provided
  if (!this.email && !this.phone) {
    return next(
      new Error(
        "User must have either an email address or phone number for authentication",
      ),
    );
  }

  // SECURITY: Email-based users must have a password
  // Phone-only users don't need a password (OTP-based auth)
  // Google users don't need a password
  if (this.email && !this.password && !this.googleId) {
    // Allow password to be empty if user is being created via phone
    // and email is being added later (account linking)
    if (this.isNew && !this.phone) {
      return next(
        new Error("Password is required for email-based authentication"),
      );
    }
  }

  // Debug logging
  if (process.env.NODE_ENV === "development") {
    console.warn("[USER MODEL] Pre-save:", {
      isNew: this.isNew,
      email: this.email || "[phone-only]",
      userType: this.userType,
    });
  }
  next();
});

// Pre-save hook for logging (production-gated)
UserSchema.pre("save", function (next) {
  // Debug logging only in development
  if (process.env.NODE_ENV === "development") {
    console.warn("[USER MODEL] Pre-save hook triggered for user:", {
      isNew: this.isNew,
      email: this.email || "[phone-only]",
      userType: this.userType,
    });
  }
  next();
});

// Post-save hook for logging (production-gated)
UserSchema.post("save", function (doc: any) {
  if (process.env.NODE_ENV === "development") {
    console.warn("[USER MODEL] User saved:", {
      userId: doc._id.toString(),
      email: doc.email,
      userType: doc.userType,
    });
  }
});

// Pre-findOne hook for logging (production-gated)
UserSchema.pre("findOne", function () {
  if (process.env.NODE_ENV === "development") {
    console.warn("[USER MODEL] findOne query:", this.getQuery());
  }
});

// Post-findOne hook for logging (production-gated)
UserSchema.post("findOne", function (doc) {
  if (process.env.NODE_ENV === "development") {
    if (doc) {
      console.warn("[USER MODEL] findOne result found:", {
        userId: doc._id.toString(),
        email: doc.email,
        userType: doc.userType,
      });
    } else {
      console.warn("[USER MODEL] findOne result: no user found");
    }
  }
});

// Method to get safe user data (without password)
UserSchema.methods.toSafeObject = function () {
  const { password, ...safeUser } = this.toObject();
  return safeUser;
};

export default mongoose.models.User ||
  mongoose.model<IUser>("User", UserSchema);
