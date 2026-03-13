import mongoose, { Schema, Document } from "mongoose";

export interface IBooking extends Document {
  customerId: string;
  vendorId: string;
  serviceId: string;
  staffId?: string; // Optional staff member assigned to booking
  staffPreference?: "any" | "specific";
  datetime: Date;
  duration: number; // Duration in minutes (copied from service)
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show" | "disputed" | "refund_initiated";
  isHomeService?: boolean; // Whether this is a home service booking
  cancellationReason?: string; // Reason for cancellation
  totalPrice: number;
  originalPrice?: number; // Display price before discount
  platformFee?: number; // Legacy field (kept for backward compat, now 0)
  discountAmount?: number; // Discount applied
  discountPercent?: number; // Discount percentage applied
  couponId?: string; // Reference to coupon used
  couponCode?: string; // Coupon code for easy reference
  couponType?: "vendor" | "platform"; // Type of coupon used
  // GST & Commission fields
  gstRate?: number; // GST rate applied (e.g. 18)
  gstAmount?: number; // GST amount on discounted price
  discountedPrice?: number; // Price after discount, before GST
  customerPayable?: number; // Final amount customer pays (discountedPrice + GST)
  commissionRate?: number; // Platform commission rate (e.g. 20)
  commissionAmount?: number; // Platform commission amount
  commissionGst?: number; // GST on platform commission
  totalPlatformDeduction?: number; // Commission + commission GST
  vendorPayout?: number; // Amount vendor receives
  // Customer info
  customerGender?: "male" | "female" | "other"; // Customer's gender (for vendor staff assignment)
  notes?: string;
  customerNotes?: string;
  vendorNotes?: string;
  paymentStatus:
    | "pending"
    | "paid"
    | "refunded"
    | "refund_pending"
    | "refund_failed";
  paymentMethod?: string;
  receiptUrl?: string; // URL to generated PDF receipt
  reminderSent?: boolean;
  cancelledAt?: Date; // When booking was cancelled
  cancelledBy?: string; // User ID who cancelled
  // Staff assignment by vendor (post-booking)
  staffAssignedAt?: Date; // When vendor assigned staff
  staffAssignedBy?: string; // Vendor user ID who assigned staff

  // Analytics enhancements
  confirmedAt?: Date; // When vendor confirmed the booking (for response time tracking)
  completedAt?: Date; // When booking was marked as completed (for accurate revenue tracking)
  customerLocation?: {
    city?: string;
    state?: string;
    coordinates?: [number, number]; // [longitude, latitude]
  };

  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    customerId: {
      type: String,
      required: true,
      ref: "Customer", // Changed from "User" to "Customer"
    },
    vendorId: {
      type: String,
      required: true,
      ref: "Vendor", // Changed from "User" to "Vendor"
    },
    serviceId: {
      type: String,
      required: true,
      ref: "Service",
    },
    staffId: {
      type: String,
      ref: "Staff",
      sparse: true, // Allow multiple null values
    },
    staffPreference: {
      type: String,
      enum: ["any", "specific"],
      default: "any",
    },
    datetime: {
      type: Date,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
      min: 15, // Minimum 15 minutes
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "completed", "cancelled", "no_show", "disputed", "refund_initiated"],
      default: "pending",
    },
    isHomeService: {
      type: Boolean,
      default: false,
    },
    cancellationReason: {
      type: String,
      maxlength: 500,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    originalPrice: {
      type: Number,
      min: 0,
    },
    platformFee: {
      type: Number,
      min: 0,
      default: 0,
    },
    discountAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    discountPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    couponId: {
      type: String,
      ref: "Coupon",
    },
    couponCode: {
      type: String,
      uppercase: true,
    },
    couponType: {
      type: String,
      enum: ["vendor", "platform"],
    },
    // GST & Commission fields
    gstRate: {
      type: Number,
      min: 0,
      default: 18,
    },
    gstAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    discountedPrice: {
      type: Number,
      min: 0,
    },
    customerPayable: {
      type: Number,
      min: 0,
    },
    commissionRate: {
      type: Number,
      min: 0,
      default: 20,
    },
    commissionAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    commissionGst: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalPlatformDeduction: {
      type: Number,
      min: 0,
      default: 0,
    },
    vendorPayout: {
      type: Number,
      min: 0,
      default: 0,
    },
    // Customer gender selection
    customerGender: {
      type: String,
      enum: ["male", "female", "other"],
    },
    notes: {
      type: String,
      maxlength: 500,
    },
    customerNotes: {
      type: String,
      maxlength: 500,
    },
    vendorNotes: {
      type: String,
      maxlength: 500,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "refunded", "refund_pending", "refund_failed"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      maxlength: 50,
    },
    receiptUrl: {
      type: String,
      maxlength: 500,
    },
    reminderSent: {
      type: Boolean,
      default: false,
    },
    cancelledAt: {
      type: Date,
    },
    cancelledBy: {
      type: String,
      ref: "User",
    },
    // Staff assignment by vendor (post-booking)
    staffAssignedAt: {
      type: Date,
    },
    staffAssignedBy: {
      type: String,
      ref: "User",
    },

    // Analytics enhancements
    confirmedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    customerLocation: {
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: false, // Make coordinates explicitly optional
        validate: {
          validator: function (coords: number[] | undefined) {
            // Allow undefined, null, or empty array
            if (!coords || coords.length === 0) return true;
            // If provided, must be valid coordinates
            return (
              coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90
            );
          },
          message: "Invalid coordinates format",
        },
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Enhanced indexes for optimal query performance
BookingSchema.index({ customerId: 1, status: 1, datetime: -1 }); // Customer booking history
BookingSchema.index({ vendorId: 1, datetime: 1 }); // Vendor schedule view
BookingSchema.index({ vendorId: 1, status: 1, datetime: -1 }); // Vendor booking management
BookingSchema.index({ serviceId: 1, datetime: 1 }); // Service popularity analytics
BookingSchema.index({ datetime: 1, status: 1 }); // Daily booking reports
BookingSchema.index({ paymentStatus: 1, status: 1 }); // Payment reconciliation
BookingSchema.index({ status: 1, createdAt: -1 }); // Recent bookings by status
BookingSchema.index(
  {
    vendorId: 1,
    datetime: 1,
    status: 1,
  },
  {
    partialFilterExpression: {
      status: { $in: ["pending", "confirmed"] },
    },
  },
); // Active bookings for availability calculation
// Compound index for time slot conflict detection (CRITICAL for booking integrity)
BookingSchema.index(
  {
    vendorId: 1,
    serviceId: 1,
    datetime: 1,
  },
  {
    partialFilterExpression: {
      status: { $in: ["pending", "confirmed"] },
    },
  },
); // Slot conflict detection — prevents double-booking

// Virtual to populate customer info
BookingSchema.virtual("customer", {
  ref: "User",
  localField: "customerId",
  foreignField: "_id",
  justOne: true,
});

// Virtual to populate vendor info
BookingSchema.virtual("vendor", {
  ref: "User",
  localField: "vendorId",
  foreignField: "_id",
  justOne: true,
});

// Virtual to populate service info
BookingSchema.virtual("service", {
  ref: "Service",
  localField: "serviceId",
  foreignField: "_id",
  justOne: true,
});

export default mongoose.models.Booking ||
  mongoose.model<IBooking>("Booking", BookingSchema);
