import mongoose, { Schema, Document } from "mongoose";

export interface ICustomer extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  password: string; // hashed
  googleId?: string;
  facebookId?: string;
  verified: boolean;
  status: "active" | "suspended";
  profileImage?: string;
  refreshToken?: string;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  passwordChangedAt?: Date; // Token invalidation: tokens issued before this are rejected
  metadata?: {
    wasVendor?: boolean;
    rejectedAt?: Date;
    rejectionReason?: string;
    formerBusinessName?: string;
    formerBusinessType?: string;
  };
  userType: "customer"; // Virtual field
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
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
      required: false, // Optional for OAuth/Phone-only users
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
    verified: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },
    profileImage: String,
    refreshToken: {
      type: String,
      select: false,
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
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Indexes (email is already unique in schema, no need to add index again)
CustomerSchema.index({ status: 1 });
CustomerSchema.index({ createdAt: -1 });

// Virtual for full name
CustomerSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for userType
CustomerSchema.virtual("userType").get(function () {
  return "customer";
});

// Pre-save hook for logging and validation
CustomerSchema.pre("save", function (next) {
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
    console.warn("[CUSTOMER MODEL] Pre-save hook triggered for customer:", {
      isNew: this.isNew,
      email: this.email,
      modifiedPaths: this.modifiedPaths(),
      hasGoogleId: !!this.googleId,
    });
  }

  if (this.isNew) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[CUSTOMER MODEL] Creating new customer with data:", {
        email: this.email,
        firstName: this.firstName,
        lastName: this.lastName,
        status: this.status,
        authMethod: this.googleId ? "google" : "standard",
      });
    }
  }
  next();
});

// Post-save hook for logging
CustomerSchema.post("save", function (doc: any) {
  if (process.env.NODE_ENV !== "production") {
    console.warn("[CUSTOMER MODEL] Customer saved successfully:", {
      customerId: doc._id.toString(),
      email: doc.email,
      status: doc.status,
    });
  }
});

// Method to get safe user data (without password)
CustomerSchema.methods.toSafeObject = function () {
  const { password, ...safeUser } = this.toObject();
  return safeUser;
};

export default mongoose.models.Customer ||
  mongoose.model<ICustomer>("Customer", CustomerSchema);
