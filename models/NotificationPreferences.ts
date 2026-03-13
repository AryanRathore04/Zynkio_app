import mongoose, { Schema, Document } from "mongoose";

export interface INotificationPreferences extends Document {
  userId: string;
  userType: "customer" | "vendor" | "admin";

  // Channel preferences
  channels: {
    email: boolean;
    sms: boolean;
    push: boolean;
    inApp: boolean;
  };

  // Category preferences (what to be notified about)
  categories: {
    bookingConfirmations: boolean;
    bookingReminders: boolean;
    bookingCancellations: boolean;
    paymentConfirmations: boolean;
    promotionalOffers: boolean;
    newMessages: boolean;
    reviewRequests: boolean;
    systemAnnouncements: boolean;
    // Vendor-specific
    newBookingAlerts: boolean;
    customerMessages: boolean;
    payoutNotifications: boolean;
    adminMessages: boolean;
    // Admin-specific
    newVendorSignups: boolean;
    kycSubmissions: boolean;
    disputeAlerts: boolean;
    paymentIssues: boolean;
  };

  // Timing preferences
  timing: {
    quietHoursEnabled: boolean;
    quietHoursStart: string; // HH:MM format
    quietHoursEnd: string; // HH:MM format
    reminderBefore24h: boolean;
    reminderBefore2h: boolean;
    reminderBefore30m: boolean;
  };

  // Sound preferences
  soundEnabled: boolean;

  createdAt: Date;
  updatedAt: Date;
}

const NotificationPreferencesSchema = new Schema<INotificationPreferences>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userType: {
      type: String,
      enum: ["customer", "vendor", "admin"],
      required: true,
    },
    channels: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      push: { type: Boolean, default: true },
      inApp: { type: Boolean, default: true },
    },
    categories: {
      bookingConfirmations: { type: Boolean, default: true },
      bookingReminders: { type: Boolean, default: true },
      bookingCancellations: { type: Boolean, default: true },
      paymentConfirmations: { type: Boolean, default: true },
      promotionalOffers: { type: Boolean, default: false },
      newMessages: { type: Boolean, default: true },
      reviewRequests: { type: Boolean, default: true },
      systemAnnouncements: { type: Boolean, default: true },
      // Vendor-specific
      newBookingAlerts: { type: Boolean, default: true },
      customerMessages: { type: Boolean, default: true },
      payoutNotifications: { type: Boolean, default: true },
      adminMessages: { type: Boolean, default: true },
      // Admin-specific
      newVendorSignups: { type: Boolean, default: true },
      kycSubmissions: { type: Boolean, default: true },
      disputeAlerts: { type: Boolean, default: true },
      paymentIssues: { type: Boolean, default: true },
    },
    timing: {
      quietHoursEnabled: { type: Boolean, default: false },
      quietHoursStart: { type: String, default: "22:00" },
      quietHoursEnd: { type: String, default: "08:00" },
      reminderBefore24h: { type: Boolean, default: true },
      reminderBefore2h: { type: Boolean, default: false },
      reminderBefore30m: { type: Boolean, default: false },
    },
    soundEnabled: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: "notification_preferences",
  },
);

export default mongoose.models.NotificationPreferences ||
  mongoose.model<INotificationPreferences>(
    "NotificationPreferences",
    NotificationPreferencesSchema,
  );
