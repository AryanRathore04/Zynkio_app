import mongoose, { Schema, Document } from "mongoose";

export interface IPayoutLog extends Document {
  bookingId: string;
  vendorId: string;
  amount: number;
  vendorPayout: number;
  platformCommission: number;
  status: "processing" | "completed" | "failed" | "reversed"; // Payout lifecycle state machine
  method: string; // Bank Transfer, UPI, Razorpay Auto, etc.
  payoutType: "manual" | "razorpay_auto"; // Track payout type
  reference?: string; // Transaction reference number or Razorpay payout ID
  adminNotes?: string;
  processedBy: string; // Admin user ID
  processedAt: Date;
  // Razorpay specific fields
  razorpayPayoutId?: string; // Razorpay payout ID
  razorpayStatus?: "processing" | "processed" | "reversed" | "failed"; // Razorpay status
  razorpayUtr?: string; // Bank UTR number from Razorpay
  razorpayFailureReason?: string; // Failure reason if payout failed
  razorpayProcessedAt?: Date; // When Razorpay completed the payout
  createdAt: Date;
  updatedAt: Date;
}

const PayoutLogSchema = new Schema<IPayoutLog>(
  {
    bookingId: {
      type: String,
      required: true,
      ref: "Booking",
    },
    vendorId: {
      type: String,
      required: true,
      ref: "Vendor",
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    vendorPayout: {
      type: Number,
      required: true,
      min: 0,
    },
    platformCommission: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ["processing", "completed", "failed", "reversed"],
      default: "processing",
      required: true,
    },
    method: {
      type: String,
      maxlength: 100,
      default: "pending",
    },
    payoutType: {
      type: String,
      enum: ["manual", "razorpay_auto"],
      default: "manual",
      required: true,
    },
    reference: {
      type: String,
      maxlength: 200,
    },
    adminNotes: {
      type: String,
      maxlength: 500,
    },
    processedBy: {
      type: String,
      required: true,
      ref: "Admin",
    },
    processedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    // Razorpay fields
    razorpayPayoutId: {
      type: String,
    },
    razorpayStatus: {
      type: String,
      enum: ["processing", "processed", "reversed", "failed"],
    },
    razorpayUtr: {
      type: String,
    },
    razorpayFailureReason: {
      type: String,
    },
    razorpayProcessedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for efficient queries
PayoutLogSchema.index({ bookingId: 1 }, { unique: true }); // One payout per booking
PayoutLogSchema.index({ vendorId: 1, processedAt: -1 }); // Vendor payout history
PayoutLogSchema.index({ processedAt: -1 }); // Recent payouts
PayoutLogSchema.index({ payoutType: 1, razorpayStatus: 1 }); // Razorpay payout queries
PayoutLogSchema.index({ razorpayPayoutId: 1 }, { sparse: true }); // Razorpay webhook lookups

export default mongoose.models.PayoutLog ||
  mongoose.model<IPayoutLog>("PayoutLog", PayoutLogSchema);
