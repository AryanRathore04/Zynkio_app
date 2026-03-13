import mongoose, { Schema, Document } from "mongoose";

export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface IWorkingHours {
  isOpen: boolean;
  startTime: string; // "09:00"
  endTime: string; // "18:00"
  breaks: Array<{ startTime: string; endTime: string }>;
}

export interface IBlockedSlot {
  date: string; // "YYYY-MM-DD"
  slots: string[]; // ["09:00", "09:30", "10:00"] — specific blocked times
  allDay: boolean; // true = entire day blocked
  reason?: string; // optional reason for blocking
}

export interface IRecurringBlock {
  dayOfWeek: DayOfWeek; // "monday", "sunday", etc.
  isBlocked: boolean; // true = this day is always blocked (weekly off)
}

export interface IDateRangeBlock {
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"
  reason?: string; // e.g. "Holiday", "Renovation"
}

export interface IVendorAvailability extends Document {
  vendorId: string;
  workingHours: Record<DayOfWeek, IWorkingHours>;
  blockedSlots: IBlockedSlot[];
  recurringBlocks: IRecurringBlock[];
  dateRangeBlocks: IDateRangeBlock[];
  slotInterval: number; // slot interval in minutes (default 30)
  createdAt: Date;
  updatedAt: Date;
}

const WorkingHoursSchema = new Schema<IWorkingHours>(
  {
    isOpen: { type: Boolean, default: true },
    startTime: { type: String, default: "09:00" },
    endTime: { type: String, default: "18:00" },
    breaks: [
      {
        startTime: { type: String, required: true },
        endTime: { type: String, required: true },
      },
    ],
  },
  { _id: false },
);

const BlockedSlotSchema = new Schema<IBlockedSlot>(
  {
    date: { type: String, required: true }, // "YYYY-MM-DD"
    slots: [{ type: String }], // specific slot times
    allDay: { type: Boolean, default: false },
    reason: { type: String, maxlength: 200 },
  },
  { _id: false },
);

const RecurringBlockSchema = new Schema<IRecurringBlock>(
  {
    dayOfWeek: {
      type: String,
      enum: [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
      ],
      required: true,
    },
    isBlocked: { type: Boolean, default: false },
  },
  { _id: false },
);

const DateRangeBlockSchema = new Schema<IDateRangeBlock>(
  {
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    reason: { type: String, maxlength: 200 },
  },
  { _id: false },
);

const defaultWorkingDay: IWorkingHours = {
  isOpen: true,
  startTime: "09:00",
  endTime: "18:00",
  breaks: [{ startTime: "13:00", endTime: "14:00" }],
};

const defaultSunday: IWorkingHours = {
  isOpen: false,
  startTime: "09:00",
  endTime: "18:00",
  breaks: [],
};

const VendorAvailabilitySchema = new Schema<IVendorAvailability>(
  {
    vendorId: {
      type: String,
      required: true,
      unique: true,
      ref: "Vendor",
    },
    workingHours: {
      monday: { type: WorkingHoursSchema, default: () => ({ ...defaultWorkingDay }) },
      tuesday: { type: WorkingHoursSchema, default: () => ({ ...defaultWorkingDay }) },
      wednesday: { type: WorkingHoursSchema, default: () => ({ ...defaultWorkingDay }) },
      thursday: { type: WorkingHoursSchema, default: () => ({ ...defaultWorkingDay }) },
      friday: { type: WorkingHoursSchema, default: () => ({ ...defaultWorkingDay }) },
      saturday: { type: WorkingHoursSchema, default: () => ({ ...defaultWorkingDay }) },
      sunday: { type: WorkingHoursSchema, default: () => ({ ...defaultSunday }) },
    },
    blockedSlots: { type: [BlockedSlotSchema], default: [] },
    recurringBlocks: { type: [RecurringBlockSchema], default: [] },
    dateRangeBlocks: { type: [DateRangeBlockSchema], default: [] },
    slotInterval: { type: Number, default: 30, min: 15, max: 120 },
  },
  {
    timestamps: true,
  },
);

VendorAvailabilitySchema.index({ vendorId: 1 }, { unique: true });

export default mongoose.models.VendorAvailability ||
  mongoose.model<IVendorAvailability>("VendorAvailability", VendorAvailabilitySchema);
