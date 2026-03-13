/**
 * Database Integrity Validation Script
 * 
 * Checks:
 * 1. Booking pricing consistency (vendorPayout + totalPlatformDeduction ≈ customerPayable)
 * 2. Orphaned references (bookings with deleted vendors/services)
 * 3. Missing required GST fields on recent bookings
 * 4. Coupon usage consistency (currentUses matches usedBy array length)
 * 5. User data consistency (vendors with missing businessName)
 * 
 * Run: npx tsx scripts/validate-db-integrity.ts
 * Requires: MONGODB_URI in .env.local
 */

import * as dotenv from "dotenv";
import * as path from "path";

// Load env
dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("ERROR: MONGODB_URI not found in .env.local");
  process.exit(1);
}

let passed = 0;
let failed = 0;
let warnings = 0;

function pass(msg: string) {
  passed++;
  console.log(`  ✅ ${msg}`);
}

function fail(msg: string, details?: any) {
  failed++;
  console.error(`  ❌ ${msg}`);
  if (details) console.error(`     →`, JSON.stringify(details, null, 2).slice(0, 500));
}

function warn(msg: string, details?: any) {
  warnings++;
  console.warn(`  ⚠️  ${msg}`);
  if (details) console.warn(`     →`, JSON.stringify(details, null, 2).slice(0, 300));
}

async function main() {
  console.log("\n🔍 Database Integrity Validation\n");
  console.log(`Connecting to MongoDB...`);
  
  await mongoose.connect(MONGODB_URI as string);
  console.log(`Connected.\n`);

  const db = mongoose.connection.db!;

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // CHECK 1: Booking pricing consistency
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log("━━━ CHECK 1: Booking Pricing Consistency ━━━");
  
  const bookings = await db.collection("bookings").find({
    customerPayable: { $exists: true, $gt: 0 }
  }).toArray();
  
  if (bookings.length === 0) {
    warn("No bookings with GST fields found (new bookings may not exist yet)");
  } else {
    let pricingErrors = 0;
    for (const b of bookings) {
      const cp = b.customerPayable || 0;
      const vp = b.vendorPayout || 0;
      const tpd = b.totalPlatformDeduction || 0;
      
      // vendorPayout + totalPlatformDeduction should equal customerPayable (within ₹1 tolerance)
      const sum = vp + tpd;
      if (Math.abs(sum - cp) > 1) {
        pricingErrors++;
        if (pricingErrors <= 3) {
          fail(`Booking ${b._id}: vendorPayout(${vp}) + platformDeduction(${tpd}) = ${sum} ≠ customerPayable(${cp})`, {
            bookingId: b._id,
            status: b.status,
            diff: sum - cp,
          });
        }
      }
      
      // GST should be ~18% of discountedPrice
      if (b.discountedPrice && b.gstAmount) {
        const expectedGst = Math.round(b.discountedPrice * 0.18);
        if (Math.abs(expectedGst - b.gstAmount) > 1) {
          pricingErrors++;
          if (pricingErrors <= 5) {
            fail(`Booking ${b._id}: GST mismatch — expected ${expectedGst}, got ${b.gstAmount}`);
          }
        }
      }
    }
    
    if (pricingErrors === 0) {
      pass(`All ${bookings.length} GST-enabled bookings have consistent pricing`);
    } else {
      fail(`${pricingErrors} pricing inconsistencies found in ${bookings.length} bookings`);
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // CHECK 2: Orphaned booking references
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log("\n━━━ CHECK 2: Orphaned Booking References ━━━");
  
  const allBookings = await db.collection("bookings").find({}).project({
    _id: 1, vendorId: 1, customerId: 1, serviceId: 1, status: 1
  }).toArray();
  
  if (allBookings.length === 0) {
    warn("No bookings found in database");
  } else {
    // Collect unique referenced IDs
    const vendorIds = new Set(allBookings.map(b => b.vendorId?.toString()).filter(Boolean));
    const customerIds = new Set(allBookings.map(b => b.customerId?.toString()).filter(Boolean));
    const serviceIds = new Set(allBookings.map(b => b.serviceId?.toString()).filter(Boolean));
    
    // Check vendors exist
    const existingVendors = await db.collection("users").find({
      _id: { $in: Array.from(vendorIds).map(id => {
        try { return new mongoose.Types.ObjectId(id); } catch { return null; }
      }).filter(Boolean) as any[] }
    }).project({ _id: 1 }).toArray();
    const existingVendorIds = new Set(existingVendors.map(v => v._id.toString()));
    
    let orphanedVendorCount = 0;
    for (const vid of vendorIds) {
      if (!existingVendorIds.has(vid!)) orphanedVendorCount++;
    }
    
    if (orphanedVendorCount === 0) {
      pass(`All ${vendorIds.size} referenced vendors exist`);
    } else {
      warn(`${orphanedVendorCount} bookings reference non-existent vendors`);
    }
    
    // Check services exist
    const existingServices = await db.collection("services").find({
      _id: { $in: Array.from(serviceIds).map(id => {
        try { return new mongoose.Types.ObjectId(id); } catch { return null; }
      }).filter(Boolean) as any[] }
    }).project({ _id: 1 }).toArray();
    const existingServiceIds = new Set(existingServices.map(s => s._id.toString()));
    
    let orphanedServiceCount = 0;
    for (const sid of serviceIds) {
      if (!existingServiceIds.has(sid!)) orphanedServiceCount++;
    }
    
    if (orphanedServiceCount === 0) {
      pass(`All ${serviceIds.size} referenced services exist`);
    } else {
      warn(`${orphanedServiceCount} bookings reference non-existent services`);
    }
    
    pass(`Total bookings checked: ${allBookings.length}`);
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // CHECK 3: Missing GST fields on bookings (after system update)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log("\n━━━ CHECK 3: Missing GST Fields ━━━");
  
  const recentBookings = await db.collection("bookings").find({
    createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }, // Last 30 days
  }).project({
    _id: 1, gstRate: 1, gstAmount: 1, commissionRate: 1, commissionAmount: 1,
    vendorPayout: 1, totalPlatformDeduction: 1, customerPayable: 1
  }).toArray();
  
  if (recentBookings.length === 0) {
    warn("No bookings in the last 30 days");
  } else {
    const missingGst = recentBookings.filter(b => !b.gstRate && !b.gstAmount);
    if (missingGst.length === 0) {
      pass(`All ${recentBookings.length} recent bookings have GST fields`);
    } else {
      warn(`${missingGst.length}/${recentBookings.length} recent bookings missing GST fields (pre-update bookings)`);
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // CHECK 4: Coupon usage consistency
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log("\n━━━ CHECK 4: Coupon Usage Consistency ━━━");
  
  const coupons = await db.collection("coupons").find({}).toArray();
  
  if (coupons.length === 0) {
    warn("No coupons found in database");
  } else {
    let mismatchCount = 0;
    for (const c of coupons) {
      const usedByLen = (c.usedBy || []).length;
      const currentUses = c.currentUses || 0;
      if (usedByLen !== currentUses) {
        mismatchCount++;
        if (mismatchCount <= 3) {
          warn(`Coupon ${c.code}: currentUses=${currentUses} but usedBy has ${usedByLen} entries`);
        }
      }
    }
    if (mismatchCount === 0) {
      pass(`All ${coupons.length} coupons have consistent usage counts`);
    } else {
      fail(`${mismatchCount} coupons have mismatched usage counts`);
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // CHECK 5: Vendor data consistency
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log("\n━━━ CHECK 5: Vendor Data Consistency ━━━");
  
  const vendors = await db.collection("users").find({
    userType: "vendor"
  }).project({
    _id: 1, businessName: 1, vendorStatus: 1, kycStatus: 1, vendorId: 1, email: 1
  }).toArray();
  
  if (vendors.length === 0) {
    warn("No vendors found");
  } else {
    const missingBusinessName = vendors.filter(v => !v.businessName);
    const approvedNoVendorId = vendors.filter(v => v.vendorStatus === "active" && !v.vendorId);
    
    if (missingBusinessName.length === 0) {
      pass(`All ${vendors.length} vendors have business names`);
    } else {
      warn(`${missingBusinessName.length} vendors missing businessName`);
    }
    
    if (approvedNoVendorId.length === 0) {
      pass(`All active vendors have structured vendorId`);
    } else {
      warn(`${approvedNoVendorId.length} active vendors missing vendorId (pre-update)`);
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // SUMMARY
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  console.log("\n" + "═".repeat(50));
  console.log(`📊 RESULTS: ${passed} passed, ${failed} failed, ${warnings} warnings`);
  console.log("═".repeat(50) + "\n");

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
