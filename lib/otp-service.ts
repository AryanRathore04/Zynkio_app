import crypto from "crypto";
import bcrypt from "bcryptjs";
import OTP from "@/models/OTP";
import { serverLogger as logger } from "./logger";

/**
 * OTP Service for Phone-Based Authentication
 *
 * Security Features:
 * - Cryptographically secure OTP generation using crypto.randomInt()
 * - OTPs hashed with bcrypt before storage (12 rounds)
 * - Constant-time comparison to prevent timing attacks
 * - Automatic expiry (5 minutes)
 * - Single-use design (deleted after verification)
 * - Attempt tracking (max 5 attempts)
 * - Cooldown enforcement (60 seconds between requests)
 *
 * IMPORTANT: Never log or return OTP values in production
 */

// OTP Configuration
const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 5;
const OTP_MAX_ATTEMPTS = 5;
const OTP_COOLDOWN_SECONDS = 60;
const BCRYPT_ROUNDS = 12;

// SECURITY: In-memory cooldown tracking
// TODO: Replace with Redis for production distributed systems
// Current implementation is NOT safe for multi-server deployments
// Redis key pattern: `otp:cooldown:${phone}` with TTL of 60 seconds
const otpCooldowns = new Map<string, number>();

// Cleanup cooldowns every 5 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [phone, timestamp] of otpCooldowns.entries()) {
    if (now - timestamp > OTP_COOLDOWN_SECONDS * 1000) {
      otpCooldowns.delete(phone);
    }
  }
}, 5 * 60 * 1000);

/**
 * Generate cryptographically secure 6-digit OTP
 *
 * Security: Uses crypto.randomInt() instead of Math.random()
 * This prevents prediction attacks and ensures true randomness
 *
 * @returns 6-digit OTP as string
 */
export function generateOTP(): string {
  // Generate random number between 100000 and 999999 (inclusive)
  const otp = crypto.randomInt(100000, 1000000);
  return otp.toString();
}

/**
 * Hash OTP using bcrypt before storage
 *
 * Security: Never store OTP in plaintext
 * Uses 12 salt rounds for strong protection against brute-force
 *
 * @param otp - Plain text OTP to hash
 * @returns Bcrypt hash of OTP
 */
export async function hashOTP(otp: string): Promise<string> {
  return bcrypt.hash(otp, BCRYPT_ROUNDS);
}

/**
 * Verify OTP using constant-time comparison
 *
 * Security: bcrypt.compare() is timing-safe, preventing timing attacks
 *
 * @param inputOTP - User-provided OTP
 * @param storedHash - Bcrypt hash from database
 * @returns true if OTP matches, false otherwise
 */
export async function verifyOTP(
  inputOTP: string,
  storedHash: string,
): Promise<boolean> {
  return bcrypt.compare(inputOTP, storedHash);
}

/**
 * Check if phone number is in cooldown period
 *
 * SECURITY: Prevents OTP spam - enforces 60-second cooldown
 * IMPORTANT: This is per-phone cooldown, separate from per-IP rate limiting
 *
 * @param phone - Normalized phone number
 * @returns true if cooldown active, false if request allowed
 */
export function isInCooldown(phone: string): boolean {
  const lastRequest = otpCooldowns.get(phone);
  if (!lastRequest) return false;

  const elapsed = Date.now() - lastRequest;
  const remaining = OTP_COOLDOWN_SECONDS * 1000 - elapsed;

  if (remaining > 0) {
    console.log(`🔴 [OTP SERVICE] Phone in cooldown:`, {
      phone: phone.substring(0, 3) + "***",
      remainingSeconds: Math.ceil(remaining / 1000),
    });
    return true;
  }

  // Cooldown expired, remove from map
  otpCooldowns.delete(phone);
  return false;
}

/**
 * Set cooldown AFTER successful SMS send
 * This prevents cooldown on failed OTP generation/sending
 *
 * SECURITY: Set cooldown AFTER successful SMS send
 *
 * @param phone - Normalized phone number
 */
export function setCooldown(phone: string): void {
  otpCooldowns.set(phone, Date.now());
  console.log("🔵 [OTP SERVICE] Cooldown set:", {
    phone: phone.substring(0, 3) + "***",
    duration: `${OTP_COOLDOWN_SECONDS} seconds`,
  });
}

/**
 * Store OTP in database with expiry
 *
 * Security:
 * - OTP is hashed before storage
 * - TTL index auto-deletes expired OTPs
 * - Only one active OTP per phone (atomic upsert)
 * - Race-condition safe: uses findOneAndUpdate with upsert
 *
 * @param phone - Normalized phone number
 * @param otp - Plain text OTP (will be hashed)
 * @param expiryMinutes - Minutes until OTP expires (default: 5)
 */
export async function storeOTP(
  phone: string,
  otp: string,
  expiryMinutes: number = OTP_EXPIRY_MINUTES,
): Promise<void> {
  try {
    // Hash OTP before storage
    const otpHash = await hashOTP(otp);

    // Calculate expiry time
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    // SECURITY: Atomic upsert prevents race conditions
    // If OTP exists for phone, it will be replaced atomically
    // This ensures only ONE active OTP per phone at any time
    await OTP.findOneAndUpdate(
      { phone },
      {
        $set: {
          otpHash,
          expiresAt,
        },
        $setOnInsert: {
          phone,
          attempts: 0,
        },
      },
      {
        upsert: true,
        new: true,
        // Prevent duplicate key errors on concurrent requests
        setDefaultsOnInsert: true,
      },
    );

    console.log("🟢 [OTP SERVICE] OTP stored successfully:", {
      phone: phone.substring(0, 3) + "***",
      expiresIn: `${expiryMinutes} minutes`,
    });

    logger.info("OTP stored for phone", {
      phone: phone.substring(0, 6) + "***",
      expiryMinutes,
    });
  } catch (error) {
    console.error("🔴 [OTP SERVICE] Failed to store OTP:", error);
    logger.error("Failed to store OTP", {
      error: error instanceof Error ? error.message : String(error),
      phone: phone.substring(0, 6) + "***",
    });
    throw new Error("Failed to store OTP");
  }
}

/**
 * Get OTP record from database
 *
 * @param phone - Normalized phone number
 * @returns OTP document or null if not found/expired
 */
export async function getOTP(phone: string) {
  try {
    const otpRecord = await OTP.findOne({ phone });

    if (!otpRecord) {
      console.log("🔴 [OTP SERVICE] No OTP found for phone:", {
        phone: phone.substring(0, 3) + "***",
      });
      return null;
    }

    // Check if expired (belt-and-suspenders with TTL index)
    if (otpRecord.expiresAt < new Date()) {
      console.log("🔴 [OTP SERVICE] OTP expired:", {
        phone: phone.substring(0, 3) + "***",
      });
      await OTP.deleteOne({ phone });
      return null;
    }

    return {
      otpHash: otpRecord.otpHash,
      attempts: otpRecord.attempts,
      expiresAt: otpRecord.expiresAt,
    };
  } catch (error) {
    console.error("🔴 [OTP SERVICE] Error getting OTP:", error);
    logger.error("Error getting OTP", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Delete OTP record (after successful verification or max attempts)
 *
 * @param phone - Normalized phone number
 */
export async function deleteOTP(phone: string): Promise<void> {
  try {
    await OTP.deleteOne({ phone });
    console.log("🟢 [OTP SERVICE] OTP deleted:", {
      phone: phone.substring(0, 3) + "***",
    });
  } catch (error) {
    console.error("🔴 [OTP SERVICE] Error deleting OTP:", error);
    // Non-critical error, TTL will clean it up eventually
  }
}

/**
 * Increment OTP verification attempt counter
 *
 * Security: Prevents brute-force attacks by limiting attempts
 * CRITICAL: Atomically increments and checks - delete if max reached
 *
 * @param phone - Normalized phone number
 * @returns true if OTP was deleted (max attempts reached)
 */
export async function incrementOTPAttempts(phone: string): Promise<boolean> {
  try {
    // SECURITY: Atomic increment operation
    const result = await OTP.findOneAndUpdate(
      { phone },
      { $inc: { attempts: 1 } },
      { new: true },
    );

    if (result) {
      console.log("🔵 [OTP SERVICE] OTP attempt incremented:", {
        phone: phone.substring(0, 3) + "***",
        attempts: result.attempts,
        maxAttempts: OTP_MAX_ATTEMPTS,
      });

      // SECURITY: Auto-delete if max attempts reached
      if (result.attempts >= OTP_MAX_ATTEMPTS) {
        await deleteOTP(phone);
        console.log("🔴 [OTP SERVICE] Max attempts reached, OTP deleted:", {
          phone: phone.substring(0, 3) + "***",
        });
        return true; // OTP deleted
      }
    }
    return false; // OTP still valid
  } catch (error) {
    console.error("🔴 [OTP SERVICE] Error incrementing attempts:", error);
    return false;
  }
}

/**
 * Get remaining cooldown time for a phone number
 *
 * @param phone - Normalized phone number
 * @returns Remaining cooldown seconds, or 0 if no cooldown
 */
export function getRemainingCooldown(phone: string): number {
  const lastRequest = otpCooldowns.get(phone);
  if (!lastRequest) return 0;

  const elapsed = Date.now() - lastRequest;
  const remaining = OTP_COOLDOWN_SECONDS * 1000 - elapsed;

  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}
