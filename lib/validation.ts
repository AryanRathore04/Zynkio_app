import { z } from "zod";
import { serverLogger as logger } from "./logger";
import mongoose from "mongoose";

// ============================================================
// Phone number validation: EXACTLY 10 digits (Indian mobile)
// Accepts: "9876543210", "+919876543210", "919876543210"
// Strips country code prefix before validating 10 digits
// ============================================================
export const phoneSchema = z
  .string()
  .transform((val) => {
    // Strip whitespace, dashes, dots, and parentheses
    let cleaned = val.replace(/[\s\-\.\(\)]/g, "");
    // Strip leading + and country code "91" if present
    if (cleaned.startsWith("+91")) cleaned = cleaned.slice(3);
    else if (cleaned.startsWith("91") && cleaned.length === 12) cleaned = cleaned.slice(2);
    else if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
    return cleaned;
  })
  .refine((val) => /^\d{10}$/.test(val), {
    message: "Phone number must be exactly 10 digits",
  });

// Optional phone schema (same validation, but allows empty/undefined)
export const optionalPhoneSchema = z
  .string()
  .optional()
  .transform((val) => {
    if (!val) return val;
    let cleaned = val.replace(/[\s\-\.\(\)]/g, "");
    if (cleaned.startsWith("+91")) cleaned = cleaned.slice(3);
    else if (cleaned.startsWith("91") && cleaned.length === 12) cleaned = cleaned.slice(2);
    else if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
    return cleaned;
  })
  .refine((val) => !val || /^\d{10}$/.test(val), {
    message: "Phone number must be exactly 10 digits",
  });

// MongoDB ObjectId validation schema
export const mongoIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid MongoDB ObjectId format",
  });

// Query parameter validation for staff endpoint
export const staffQuerySchema = z.object({
  vendorId: mongoIdSchema.optional(),
  serviceId: mongoIdSchema.optional(),
  isActive: z.enum(["true", "false"]).optional(),
  gender: z.enum(["male", "female"]).optional(),
});

// Query parameter validation for bookings
export const bookingQuerySchema = z.object({
  userId: mongoIdSchema.optional(),
  vendorId: mongoIdSchema.optional(),
  status: z.enum(["pending", "confirmed", "cancelled", "completed"]).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

// Query parameter validation for services
export const serviceQuerySchema = z.object({
  vendorId: mongoIdSchema.optional(),
  category: z.string().max(50).optional(),
  isActive: z.enum(["true", "false"]).optional(),
});

// Enhanced user registration schema with stronger validation
export const registerSchema = z.object({
  email: z.string().email("Invalid email address").max(100),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(128, "Password must be less than 128 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
      "Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character",
    ),
  userType: z.enum(["customer", "vendor"]), // Remove admin from public registration
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(50, "First name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "First name can only contain letters, spaces, apostrophes, and hyphens",
    ),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(50, "Last name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "Last name can only contain letters, spaces, apostrophes, and hyphens",
    ),
  businessName: z.string().max(100).optional(),
  businessType: z.string().max(50).optional(),
  businessAddress: z.string().max(200).optional(),
  city: z.string().max(50).optional(),
  description: z.string().max(1000).optional(),
  phone: optionalPhoneSchema,
  kycDocuments: z
    .object({
      governmentId: z.string().url("Invalid government ID URL").optional(),
      businessProof: z.string().url("Invalid business proof URL").optional(),
      bankProof: z.string().url("Invalid bank proof URL").optional(),
    })
    .optional(),
});
// Note: Business details are collected during the onboarding wizard after signup.
// This two-phase approach provides better UX with a simpler initial signup flow.

// User signin schema
export const signinSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

// Phone OTP request schema
export const phoneOTPRequestSchema = z.object({
  phone: phoneSchema,
});

// Phone OTP verification schema (sign in)
export const phoneOTPVerifySchema = z.object({
  phone: phoneSchema,
  otp: z
    .string()
    .length(6, "OTP must be exactly 6 digits")
    .regex(/^\d{6}$/, "OTP must contain only digits"),
  // Optional fields for new user signup
  firstName: z
    .string()
    .min(1, "First name is required for new users")
    .max(50, "First name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "First name can only contain letters, spaces, apostrophes, and hyphens",
    )
    .optional(),
  lastName: z
    .string()
    .min(1, "Last name is required for new users")
    .max(50, "Last name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "Last name can only contain letters, spaces, apostrophes, and hyphens",
    )
    .optional(),
});

// Phone linking schema
export const phoneLinkingSchema = z.object({
  action: z.enum(["request", "verify"]),
  phone: phoneSchema,
  otp: z
    .string()
    .length(6, "OTP must be exactly 6 digits")
    .regex(/^\d{6}$/, "OTP must contain only digits")
    .optional(),
});

// Vendor approval schema
export const vendorApprovalSchema = z.object({
  vendorId: mongoIdSchema,
  action: z.enum(["approve", "reject"]),
  reason: z.string().max(500).optional(),
});

// Profile update schema
export const profileUpdateSchema = z.object({
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
  businessName: z.string().max(100).optional(),
  businessType: z.string().max(50).optional(),
  serviceType: z.enum(["home", "in_store", "both"]).optional(),
  businessAddress: z
    .object({
      street: z.string().max(200).optional(),
      area: z.string().max(100).optional(),
      city: z.string().max(50).optional(),
      state: z.string().max(50).optional(),
      zipCode: z.string().max(10).optional(),
      country: z.string().max(60).optional(),
      coordinates: z
        .object({
          latitude: z.number().optional(),
          longitude: z.number().optional(),
        })
        .optional(),
    })
    .optional(),
  phone: optionalPhoneSchema,
  description: z.string().max(1000).optional(),
  amenities: z.array(z.string()).optional(),
});

// Service creation schema
export const serviceSchema = z.object({
  name: z.string().min(1, "Service name is required").max(100),
  description: z.string().max(1000),
  price: z.number().min(0, "Price must be positive"),
  duration: z.number().min(15, "Minimum duration is 15 minutes").max(480),
  category: z.string().min(1, "Category is required"),
  isActive: z.boolean().default(true).optional(),
  active: z.boolean().optional(), // Frontend uses 'active', backend uses 'isActive'
  homeServiceAvailable: z.boolean().optional(),
  serviceType: z.enum(["instore", "home", "both"]).optional(),
});

// Booking schema
export const bookingSchema = z.object({
  serviceId: z.string().min(1, "Service ID is required"),
  vendorId: z.string().min(1, "Vendor ID is required"),
  datetime: z.string().datetime("Invalid datetime format"),
  notes: z.string().max(500).optional(),
});

// Generic error response
export const errorResponseSchema = z.object({
  error: z.string(),
  message: z.string().optional(),
  details: z.any().optional(),
});

// Success response
export const successResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  data: z.any().optional(),
});

// Enhanced validation helper with logging and sanitization
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
): { success: true; data: T } | { success: false; error: string } {
  try {
    const result = schema.parse(data);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.warn("Validation failed", {
        errors: error.issues,
        receivedData:
          typeof data === "object" ? Object.keys(data as object) : typeof data,
      });

      const errorMessages = error.issues.map((issue) => issue.message);
      return {
        success: false,
        error: errorMessages.join(", "),
      };
    }
    logger.error("Unexpected validation error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: "Validation failed" };
  }
}

// Enhanced sanitization with comprehensive XSS protection
export function sanitizeString(input: string): string {
  if (typeof input !== "string") {
    return "";
  }

  return input
    .replace(/[<>&]/g, (char) => {
      // HTML entity encode angle brackets and ampersands (XSS vectors in HTML context)
      // NOTE: Single/double quotes are NOT encoded here — names allow apostrophes
      // (O'Brien), and React/Next.js JSX auto-escapes both ' and " on output anyway.
      const entities: Record<string, string> = {
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
      };
      return entities[char] || char;
    })
    .replace(/javascript:/gi, "") // Remove javascript: protocols
    .replace(/data:/gi, "") // Remove data: URIs (prevent data:text/html attacks)
    .replace(/vbscript:/gi, "") // Remove vbscript: protocols
    .replace(/on\w+\s*=/gi, "") // Remove event handlers
    .replace(/expression\s*\(/gi, "") // Remove CSS expressions
    .replace(/url\s*\(/gi, "") // Remove CSS url() functions
    .trim()
    .substring(0, 1000); // Limit length
}

// Deep sanitize object recursively with proper type handling and depth limit
export function sanitizeObject(obj: any, _depth: number = 0): any {
  // SECURITY: Limit nesting depth to prevent stack overflow via deeply nested payloads
  const MAX_DEPTH = 10;
  if (_depth >= MAX_DEPTH) {
    return undefined;
  }

  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === "string") {
    return sanitizeString(obj);
  }

  if (typeof obj === "number" || typeof obj === "boolean") {
    return obj;
  }

  if (obj instanceof Date) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeObject(item, _depth + 1)).slice(0, 100); // Limit array size
  }

  if (typeof obj === "object") {
    const sanitized: any = {};
    let propertyCount = 0;

    for (const [key, value] of Object.entries(obj)) {
      if (propertyCount >= 50) break; // Limit object properties

      const sanitizedKey = sanitizeString(key);
      // Strip MongoDB operator injection keys (NoSQL injection prevention)
      if (sanitizedKey && !sanitizedKey.startsWith("$")) {
        sanitized[sanitizedKey] = sanitizeObject(value, _depth + 1);
        propertyCount++;
      }
    }
    return sanitized;
  }

  return obj;
}

// Break time schema for staff schedule
const breakTimeSchema = z.object({
  startTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  endTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
});

// Day schedule schema
const dayScheduleSchema = z.object({
  isAvailable: z.boolean().default(true),
  startTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  endTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  breaks: z.array(breakTimeSchema).default([]),
});

// Staff creation schema - matches Staff model structure
export const staffCreationSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(50, "First name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "First name can only contain letters, spaces, apostrophes, and hyphens",
    ),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(50, "Last name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "Last name can only contain letters, spaces, apostrophes, and hyphens",
    ),
  email: z
    .string()
    .email("Invalid email address")
    .max(100, "Email must be less than 100 characters")
    .optional(),
  phone: optionalPhoneSchema,
  gender: z.enum(["male", "female"]),
  specialization: z.array(z.string()).default([]),
  services: z.array(z.string()).default([]), // Array of service IDs
  schedule: z
    .object({
      monday: dayScheduleSchema.optional(),
      tuesday: dayScheduleSchema.optional(),
      wednesday: dayScheduleSchema.optional(),
      thursday: dayScheduleSchema.optional(),
      friday: dayScheduleSchema.optional(),
      saturday: dayScheduleSchema.optional(),
      sunday: dayScheduleSchema.optional(),
    })
    .optional(),
  avatar: z.string().max(500).optional(),
  bio: z.string().max(1000).optional(),
  experience: z.number().min(0).max(50).optional(),
  hourlyRate: z.number().min(0).optional(),
  commission: z.number().min(0).max(100).optional(),
  vendorId: z.string().min(1).optional(), // Optional for admin use
});

// Staff update schema (all fields optional)
export const staffUpdateSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(50, "First name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "First name can only contain letters, spaces, apostrophes, and hyphens",
    )
    .optional(),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(50, "Last name must be less than 50 characters")
    .regex(
      /^[A-Za-z\s'-]+$/,
      "Last name can only contain letters, spaces, apostrophes, and hyphens",
    )
    .optional(),
  email: z
    .string()
    .email("Invalid email address")
    .max(100, "Email must be less than 100 characters")
    .optional(),
  phone: optionalPhoneSchema,
  gender: z.enum(["male", "female"]).optional(),
  specialization: z.array(z.string()).optional(),
  services: z.array(z.string()).optional(),
  schedule: staffCreationSchema.shape.schedule.optional(),
  isActive: z.boolean().optional(),
  avatar: z.string().max(500).optional(),
  bio: z.string().max(1000).optional(),
  experience: z.number().min(0).max(50).optional(),
  hourlyRate: z.number().min(0).optional(),
  commission: z.number().min(0).max(100).optional(),
});

// Combined sanitization and validation function
export function sanitizeAndValidate<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
): { success: true; data: T } | { success: false; error: string } {
  try {
    // First sanitize the input data
    const sanitizedData = sanitizeObject(data);

    // Then validate with schema
    return validateInput(schema, sanitizedData);
  } catch (error) {
    logger.error("Sanitization error", {
      error: error instanceof Error ? error.message : String(error),
      dataType: typeof data,
    });
    return { success: false, error: "Data processing failed" };
  }
}

// Validation helper that works with Next.js API routes
export function validateRequest<T>(schema: z.ZodSchema<T>, data: unknown): T {
  const result = schema.parse(data);
  return result;
}

// Schedule validation helper for staff schedules
export function validateStaffSchedule(schedule: any): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!schedule || typeof schedule !== "object") {
    return { isValid: true, errors: [] }; // Schedule is optional
  }

  const days = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
  ];

  for (const day of days) {
    const daySchedule = schedule[day];

    if (!daySchedule || !daySchedule.isAvailable) {
      continue; // Skip unavailable days
    }

    const { startTime, endTime, breaks } = daySchedule;

    // Validate time format and range
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(startTime)) {
      errors.push(`${day}: Invalid start time format (${startTime})`);
      continue;
    }
    if (!timeRegex.test(endTime)) {
      errors.push(`${day}: Invalid end time format (${endTime})`);
      continue;
    }

    // Convert to minutes for comparison
    const parseTime = (time: string): number => {
      const [hours, minutes] = time.split(":").map(Number);
      return hours * 60 + minutes;
    };

    const startMinutes = parseTime(startTime);
    const endMinutes = parseTime(endTime);

    // Check if end time is after start time
    if (endMinutes <= startMinutes) {
      errors.push(
        `${day}: End time (${endTime}) must be after start time (${startTime})`,
      );
      continue;
    }

    // Check if shift is reasonable (not more than 16 hours)
    const shiftDuration = endMinutes - startMinutes;
    if (shiftDuration > 16 * 60) {
      errors.push(
        `${day}: Shift duration cannot exceed 16 hours (current: ${Math.round(
          shiftDuration / 60,
        )} hours)`,
      );
    }

    // Validate breaks if present
    if (breaks && Array.isArray(breaks)) {
      for (let i = 0; i < breaks.length; i++) {
        const breakTime = breaks[i];
        if (!breakTime.startTime || !breakTime.endTime) {
          errors.push(`${day}: Break ${i + 1} is missing time values`);
          continue;
        }

        if (
          !timeRegex.test(breakTime.startTime) ||
          !timeRegex.test(breakTime.endTime)
        ) {
          errors.push(`${day}: Break ${i + 1} has invalid time format`);
          continue;
        }

        const breakStart = parseTime(breakTime.startTime);
        const breakEnd = parseTime(breakTime.endTime);

        if (breakEnd <= breakStart) {
          errors.push(
            `${day}: Break ${i + 1} end time must be after start time`,
          );
        }

        // Check if break is within shift hours
        if (breakStart < startMinutes || breakEnd > endMinutes) {
          errors.push(`${day}: Break ${i + 1} must be within shift hours`);
        }

        // Check for overlapping breaks
        for (let j = i + 1; j < breaks.length; j++) {
          const otherBreak = breaks[j];
          const otherStart = parseTime(otherBreak.startTime);
          const otherEnd = parseTime(otherBreak.endTime);

          if (
            (breakStart <= otherStart && breakEnd > otherStart) ||
            (otherStart <= breakStart && otherEnd > breakStart)
          ) {
            errors.push(`${day}: Break ${i + 1} overlaps with break ${j + 1}`);
          }
        }
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
