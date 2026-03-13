/**
 * Migration Script: Assign Vendor IDs to Existing Vendors
 *
 * Generates structured vendor IDs (ServiceCode + PinCode + Serial) for all
 * vendors that don't have one yet.
 *
 * Format: SAL452012001, BRD452012001, NLS452012001, SPA452012001 …
 *
 * Run with:
 *   npx ts-node -r tsconfig-paths/register scripts/migrate-vendor-ids.ts
 *
 * Or via API (admin only):
 *   POST /api/admin/vendor-id-migration
 */

import mongoose from "mongoose";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error("❌ MONGODB_URI not found in environment variables.");
  process.exit(1);
}

// ── Service code mapping ─────────────────────────────────────────────────────

const SERVICE_CODES: Record<string, string> = {
  salon: "SAL",
  spa: "SPA",
  bridal: "BRD",
  "bridal artist": "BRD",
  "bridal studio": "BRD",
  "bridal makeup": "BRD",
  "nail studio": "NLS",
  "nail art studio": "NLS",
  nails: "NLS",
  "nail salon": "NLS",
  "nail art": "NLS",
  barber: "BRB",
  barbershop: "BRB",
  beauty: "BEA",
  "beauty parlour": "BEA",
  "beauty salon": "BEA",
  wellness: "WEL",
  fitness: "FIT",
  gym: "FIT",
  massage: "MAS",
  "massage therapy": "MAS",
  skin: "SKI",
  derma: "SKI",
  dermatology: "SKI",
  "skin care": "SKI",
  tattoo: "TAT",
  "tattoo studio": "TAT",
  makeup: "MUA",
  "makeup artist": "MUA",
};

function getServiceCode(businessType?: string): string {
  if (!businessType) return "OTH";
  const normalized = businessType.toLowerCase().trim();
  if (SERVICE_CODES[normalized]) return SERVICE_CODES[normalized];
  for (const [key, code] of Object.entries(SERVICE_CODES)) {
    if (normalized.includes(key) || key.includes(normalized)) return code;
  }
  return "OTH";
}

function normalizePinCode(zipCode?: string): string {
  if (!zipCode) return "000000";
  const digits = zipCode.replace(/\D/g, "");
  if (digits.length === 6) return digits;
  if (digits.length > 6) return digits.slice(0, 6);
  return digits.padStart(6, "0");
}

// ── Main migration ────────────────────────────────────────────────────────────

async function main() {
  console.log("🔌 Connecting to MongoDB…");
  await mongoose.connect(MONGODB_URI as string);
  console.log("✅ Connected.\n");

  // Lazy-load model after connection
  const { default: Vendor } = await import("../models/Vendor");

  // Preview first
  const total = await Vendor.countDocuments({ vendorId: { $in: [null, undefined, ""] } });
  console.log(`📋 Vendors without a vendorId: ${total}\n`);

  if (total === 0) {
    console.log("✅ All vendors already have vendor IDs. Nothing to do.");
    await mongoose.disconnect();
    return;
  }

  const vendors = await Vendor.find({ vendorId: { $in: [null, undefined, ""] } })
    .select("_id businessName businessType businessAddress status")
    .sort({ status: 1, createdAt: 1 })
    .lean();

  let updated = 0;
  let failed = 0;

  for (const vendor of vendors) {
    const v = vendor as any;
    const serviceCode = getServiceCode(v.businessType);
    const pinCode = normalizePinCode(v.businessAddress?.zipCode);
    const prefix = `${serviceCode}${pinCode}`;

    try {
      // Find highest existing sequence for this prefix
      const existing = await Vendor.find({ vendorId: { $regex: `^${prefix}` } })
        .select("vendorId")
        .sort({ vendorId: -1 })
        .limit(1)
        .lean();

      let nextSeq = 1;
      if (existing.length > 0 && (existing[0] as any).vendorId) {
        const seq = parseInt(((existing[0] as any).vendorId as string).slice(prefix.length), 10);
        if (!isNaN(seq)) nextSeq = seq + 1;
      }

      const newVendorId = `${prefix}${nextSeq.toString().padStart(3, "0")}`;
      await Vendor.findByIdAndUpdate(v._id, { vendorId: newVendorId });

      console.log(`  ✅ ${v.businessName || v._id} → ${newVendorId}`);
      updated++;
    } catch (err) {
      console.error(`  ❌ ${v.businessName || v._id}: ${err instanceof Error ? err.message : err}`);
      failed++;
    }
  }

  console.log(`\n─────────────────────────────────────`);
  console.log(`Migration complete.`);
  console.log(`  Updated : ${updated}`);
  console.log(`  Failed  : ${failed}`);
  console.log(`─────────────────────────────────────\n`);

  await mongoose.disconnect();
  console.log("🔌 Disconnected.");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
