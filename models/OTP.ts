import mongoose, { Schema, Document } from "mongoose";

/**
 * OTP Model for Phone-Based Authentication
 *
 * Security Features:
 * - OTPs are hashed using bcrypt before storage (never stored in plaintext)
 * - TTL index automatically deletes expired OTPs after 5 minutes
 * - Attempt tracking prevents brute-force attacks (max 5 attempts)
 * - Single-use design: OTP deleted immediately after successful verification
 * - Indexed phone field for fast lookups
 */

export interface IOTP extends Document {
  phone: string;
  otpHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

const OTPSchema = new Schema<IOTP>(
  {
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    otpHash: {
      type: String,
      required: true,
      // OTP is hashed with bcrypt before storage
      // Never store OTP in plaintext
    },
    attempts: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      max: 5, // Maximum 5 verification attempts per OTP
    },
    expiresAt: {
      type: Date,
      required: true,
      // TTL index on this field - MongoDB auto-deletes expired documents
      // Default: 5 minutes from creation
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: false, // Using manual createdAt
  },
);

// TTL Index: Automatically delete OTP documents after expiry
// MongoDB checks every 60 seconds, so cleanup may take up to 60s after expiry
OTPSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Compound index for efficient lookups and cleanup
OTPSchema.index({ phone: 1, expiresAt: 1 });

// Prevent multiple OTPs for same phone (only one active OTP per phone)
// MongoDB will enforce this at the application level
OTPSchema.index({ phone: 1 }, { unique: true });

// Pre-save hook for logging (security audit trail)
OTPSchema.pre("save", function (next) {
  if (this.isNew && process.env.NODE_ENV !== "production") {
    console.warn("[OTP MODEL] Creating new OTP for phone:", {
      phone: this.phone.substring(0, 3) + "***", // Partial masking for privacy
      expiresAt: this.expiresAt,
      attempts: this.attempts,
    });
  }
  next();
});

// Post-save hook for logging
OTPSchema.post("save", function (doc: any) {
  if (process.env.NODE_ENV !== "production") {
    console.warn("[OTP MODEL] OTP saved successfully:", {
      phone: doc.phone.substring(0, 3) + "***",
      expiresIn: Math.round((doc.expiresAt.getTime() - Date.now()) / 1000) + "s",
    });
  }
});

export default mongoose.models.OTP || mongoose.model<IOTP>("OTP", OTPSchema);
