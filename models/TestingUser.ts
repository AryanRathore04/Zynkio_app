import mongoose, { Document, Schema, Model } from "mongoose";

export interface ITestingUser extends Document {
  email: string;
  pincode: string;
  ipAddress: string;
  deviceInfo: string;
  userAgent: string;
  isBlocked: boolean;
  isAllowed: boolean;
  blockReason: string;
  blockedAt: Date | null;
  blockedBy: string;
  accessGrantedAt: Date | null;
  accessExpiresAt: Date | null;
  numberOfAttempts: number;
  lastAttemptAt: Date | null;
  lastSuccessfulAccess: Date | null;
  notes: string;
  whitelisted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TestingUserSchema = new Schema<ITestingUser>(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    pincode: {
      type: String,
      required: true,
      trim: true,
    },
    ipAddress: {
      type: String,
      default: "",
      index: true,
    },
    deviceInfo: {
      type: String,
      default: "",
    },
    userAgent: {
      type: String,
      default: "",
    },
    isBlocked: {
      type: Boolean,
      default: false,
      index: true,
    },
    isAllowed: {
      type: Boolean,
      default: false,
      index: true,
    },
    blockReason: {
      type: String,
      default: "",
    },
    blockedAt: {
      type: Date,
      default: null,
    },
    blockedBy: {
      type: String,
      default: "",
    },
    accessGrantedAt: {
      type: Date,
      default: null,
    },
    accessExpiresAt: {
      type: Date,
      default: null,
    },
    numberOfAttempts: {
      type: Number,
      default: 1,
      index: true,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    lastSuccessfulAccess: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: "",
    },
    whitelisted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for common queries
TestingUserSchema.index({ email: 1, pincode: 1 });
TestingUserSchema.index({ isBlocked: 1, isAllowed: 1 });
TestingUserSchema.index({ createdAt: -1 });
TestingUserSchema.index({ numberOfAttempts: -1 });
TestingUserSchema.index({ lastAttemptAt: -1 });

// Prevent model recompilation in development
const TestingUser: Model<ITestingUser> =
  mongoose.models.TestingUser ||
  mongoose.model<ITestingUser>("TestingUser", TestingUserSchema);

export default TestingUser;
