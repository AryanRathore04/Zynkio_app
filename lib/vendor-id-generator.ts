/**
 * Vendor ID Generator
 *
 * Generates structured vendor IDs in the format: ServiceCode + PinCode + Sequential
 * Example: SAL452012001 (Salon, pincode 452012, vendor #001)
 *
 * Service codes:
 *   SAL = Salon
 *   SPA = Spa
 *   BRD = Bridal Artist
 *   NLS = Nail Studio
 *   BRB = Barber
 *   BEA = Beauty
 *   WEL = Wellness
 *   FIT = Fitness
 *   MAS = Massage
 *   SKI = Skin/Derma
 *   TAT = Tattoo
 *   MUA = Makeup Artist
 *   OTH = Other
 */

import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

// Business type to service code mapping
const SERVICE_CODES: Record<string, string> = {
  salon: "SAL",
  "hair salon": "SAL",
  "hair studio": "SAL",
  "hair care": "SAL",
  haircut: "SAL",
  hairstyle: "SAL",
  hair: "SAL",
  spa: "SPA",
  medspa: "SPA",
  "med spa": "SPA",
  bridal: "BRD",
  "bridal artist": "BRD",
  "bridal studio": "BRD",
  "bridal makeup": "BRD",
  "nail studio": "NLS",
  "nail art studio": "NLS",
  nails: "NLS",
  "nail salon": "NLS",
  "nail art": "NLS",
  manicure: "NLS",
  pedicure: "NLS",
  barber: "BRB",
  barbershop: "BRB",
  grooming: "BRB",
  "mens salon": "BRB",
  "men salon": "BRB",
  "men's grooming": "BRB",
  beauty: "BEA",
  "beauty parlour": "BEA",
  "beauty parlor": "BEA",
  "beauty salon": "BEA",
  parlour: "BEA",
  parlor: "BEA",
  threading: "BEA",
  waxing: "BEA",
  wellness: "WEL",
  yoga: "WEL",
  meditation: "WEL",
  fitness: "FIT",
  gym: "FIT",
  pilates: "FIT",
  "personal trainer": "FIT",
  "personal training": "FIT",
  massage: "MAS",
  "massage therapy": "MAS",
  skin: "SKI",
  derma: "SKI",
  dermatology: "SKI",
  "skin care": "SKI",
  "skin clinic": "SKI",
  tattoo: "TAT",
  "tattoo studio": "TAT",
  makeup: "MUA",
  "makeup artist": "MUA",
};

/**
 * Get 3-letter service code from business type
 */
function getServiceCode(businessType?: string): string {
  if (!businessType) return "OTH";

  const normalized = businessType.toLowerCase().trim();

  // Exact match first
  if (SERVICE_CODES[normalized]) {
    return SERVICE_CODES[normalized];
  }

  // Partial match
  for (const [key, code] of Object.entries(SERVICE_CODES)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return code;
    }
  }

  return "OTH";
}

/**
 * Normalize pincode to 6 digits (Indian format)
 * If invalid/missing, uses "000000"
 */
function normalizePinCode(zipCode?: string): string {
  if (!zipCode) return "000000";

  // Extract only digits
  const digits = zipCode.replace(/\D/g, "");

  if (digits.length === 6) return digits;
  if (digits.length > 6) return digits.slice(0, 6);

  // Pad with zeros
  return digits.padStart(6, "0");
}

/**
 * Generate the next sequential vendor ID for a given prefix (ServiceCode + PinCode)
 * businessName is used as a fallback if businessType is missing.
 */
export async function generateVendorId(
  businessType?: string,
  zipCode?: string,
  businessName?: string,
): Promise<string> {
  await connectDB();
  const Vendor = (await import("@/models/Vendor")).default;

  // Try businessType first; fall back to businessName as a hint for the service code
  const serviceCode =
    getServiceCode(businessType) !== "OTH"
      ? getServiceCode(businessType)
      : getServiceCode(businessName);
  const pinCode = normalizePinCode(zipCode);
  const prefix = `${serviceCode}${pinCode}`;

  // Find the highest existing sequence for this prefix
  const existingVendors = await Vendor.find({
    vendorId: { $regex: `^${prefix}` },
  })
    .select("vendorId")
    .sort({ vendorId: -1 })
    .limit(1)
    .lean();

  let nextSequence = 1;

  if (existingVendors.length > 0 && existingVendors[0].vendorId) {
    // Extract the numeric sequence part (last 3+ characters after prefix)
    const existingId = existingVendors[0].vendorId as string;
    const sequencePart = existingId.slice(prefix.length);
    const currentSequence = parseInt(sequencePart, 10);

    if (!isNaN(currentSequence)) {
      nextSequence = currentSequence + 1;
    }
  }

  // Format sequence with leading zeros (3 digits, expandable)
  const sequenceStr = nextSequence.toString().padStart(3, "0");
  const vendorId = `${prefix}${sequenceStr}`;

  logger.info("Generated vendor ID", {
    vendorId,
    serviceCode,
    pinCode,
    sequence: nextSequence,
    businessType,
    businessName,
  });

  return vendorId;
}

/**
 * Parse a vendor ID into its components
 */
export function parseVendorId(vendorId: string): {
  serviceCode: string;
  pinCode: string;
  sequence: number;
} | null {
  if (!vendorId || vendorId.length < 12) return null;

  const serviceCode = vendorId.slice(0, 3);
  const pinCode = vendorId.slice(3, 9);
  const sequencePart = vendorId.slice(9);
  const sequence = parseInt(sequencePart, 10);

  if (isNaN(sequence)) return null;

  return { serviceCode, pinCode, sequence };
}
