import mongoose, { Schema, Document } from "mongoose";

export interface IFeedbackReport extends Document {
  role: "vendor" | "customer" | "anonymous";
  userId?: string; // Nullable for anonymous reports
  email: string;
  issueType:
    | "technical_issue"
    | "booking_problem"
    | "payment_issue"
    | "app_feedback"
    | "other";
  message: string;
  relatedBookingId?: string;
  status: "open" | "in_review" | "resolved";
  adminResponse?: string;
  adminId?: string; // Admin who responded
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FeedbackReportSchema = new Schema<IFeedbackReport>(
  {
    role: {
      type: String,
      enum: ["vendor", "customer", "anonymous"],
      required: true,
      index: true,
    },
    userId: {
      type: String,
      ref: "User",
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    issueType: {
      type: String,
      enum: [
        "technical_issue",
        "booking_problem",
        "payment_issue",
        "app_feedback",
        "other",
      ],
      required: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
      maxlength: 2000,
    },
    relatedBookingId: {
      type: String,
      ref: "Booking",
    },
    status: {
      type: String,
      enum: ["open", "in_review", "resolved"],
      default: "open",
      required: true,
      index: true,
    },
    adminResponse: {
      type: String,
      maxlength: 2000,
    },
    adminId: {
      type: String,
      ref: "User",
    },
    resolvedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for efficient querying
FeedbackReportSchema.index({ createdAt: -1 });
FeedbackReportSchema.index({ status: 1, createdAt: -1 });
FeedbackReportSchema.index({ userId: 1, status: 1 });

const FeedbackReport =
  mongoose.models.FeedbackReport ||
  mongoose.model<IFeedbackReport>("FeedbackReport", FeedbackReportSchema);

export default FeedbackReport;
