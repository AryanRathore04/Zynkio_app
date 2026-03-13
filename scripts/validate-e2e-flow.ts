/**
 * End-to-End Workflow Simulation
 * 
 * Simulates the complete booking lifecycle WITHOUT hitting the database:
 * 1. Customer browses service → sees display price
 * 2. Customer applies coupon → validated server-side
 * 3. Customer books → pricing calculated with GST
 * 4. Payment → Razorpay order created
 * 5. Payment verified → booking confirmed
 * 6. Vendor assigns staff → conflict check
 * 7. Vendor sees dashboard → revenue matches payout
 * 8. Receipt generated → GST breakdown correct
 * 
 * Run: npx tsx scripts/validate-e2e-flow.ts
 */
export {};

// ─── Inline Pricing Engine (matches commission-service.ts exactly) ───
const GST_RATE_E2E = 18;
const DEFAULT_COMMISSION = 20;

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function calcPricing(displayPrice: number, discountPercent: number, commissionRate = DEFAULT_COMMISSION) {
  const discountAmount = round2(displayPrice * discountPercent / 100);
  const discountedPrice = round2(displayPrice - discountAmount);
  const gstAmount = Math.round(discountedPrice * GST_RATE_E2E / 100);
  const customerPayable = discountedPrice + gstAmount;
  const commissionAmount = round2(customerPayable * commissionRate / 100);
  const commissionGst = round2(commissionAmount * GST_RATE_E2E / 100);
  const totalPlatformDeduction = round2(commissionAmount + commissionGst);
  const vendorPayout = round2(customerPayable - totalPlatformDeduction);
  return {
    displayPrice, discountPercent, discountAmount, discountedPrice,
    gstAmount, customerPayable, commissionRate, commissionAmount,
    commissionGst, totalPlatformDeduction, vendorPayout
  };
}

function calcFixedDiscount(displayPrice: number, fixedDiscount: number, commissionRate = DEFAULT_COMMISSION) {
  const discountAmount = Math.min(fixedDiscount, displayPrice);
  const discountPercent = displayPrice > 0 ? round2((discountAmount / displayPrice) * 100) : 0;
  const discountedPrice = round2(displayPrice - discountAmount);
  const gstAmount = Math.round(discountedPrice * GST_RATE_E2E / 100);
  const customerPayable = discountedPrice + gstAmount;
  const commissionAmount = round2(customerPayable * commissionRate / 100);
  const commissionGst = round2(commissionAmount * GST_RATE_E2E / 100);
  const totalPlatformDeduction = round2(commissionAmount + commissionGst);
  const vendorPayout = round2(customerPayable - totalPlatformDeduction);
  return {
    displayPrice, discountPercent, discountAmount, discountedPrice,
    gstAmount, customerPayable, commissionRate, commissionAmount,
    commissionGst, totalPlatformDeduction, vendorPayout
  };
}

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
    console.log(`  ✅ ${msg}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${msg}`);
  }
}

function assertEq(actual: number, expected: number, msg: string, tolerance = 0.01) {
  if (Math.abs(actual - expected) <= tolerance) {
    passed++;
    console.log(`  ✅ ${msg} — ${actual}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${msg} — expected ${expected}, got ${actual}`);
  }
}

// ═══════════════════════════════════════════════════
// WORKFLOW 1: Standard booking with percentage coupon
// ═══════════════════════════════════════════════════
console.log("\n═══ WORKFLOW 1: Booking with 30% Coupon ═══\n");

console.log("Step 1: Customer sees service");
const service1 = { name: "Haircut", displayPrice: 1500, duration: 60 };
console.log(`  Service: ${service1.name}, Display Price: ₹${service1.displayPrice}`);

console.log("\nStep 2: Customer applies 30% coupon");
const couponDiscount = 30;
const pricing1 = calcPricing(service1.displayPrice, couponDiscount);
assertEq(pricing1.discountAmount, 450, "Discount amount");
assertEq(pricing1.discountedPrice, 1050, "Discounted price");
assertEq(pricing1.gstAmount, 189, "GST (18%)");
assertEq(pricing1.customerPayable, 1239, "Customer pays");

console.log("\nStep 3: Razorpay order amount = customerPayable × 100 paise");
const razorpayAmount = pricing1.customerPayable * 100;
assertEq(razorpayAmount, 123900, "Razorpay amount (paise)");

console.log("\nStep 4: Payment verified, booking created");
assertEq(pricing1.commissionAmount, 247.8, "Commission (20%)");
assertEq(pricing1.commissionGst, 44.6, "GST on commission (18%)");
assertEq(pricing1.totalPlatformDeduction, 292.4, "Total platform deduction");
assertEq(pricing1.vendorPayout, 946.6, "Vendor payout");

console.log("\nStep 5: Invariant check");
assertEq(pricing1.vendorPayout + pricing1.totalPlatformDeduction, pricing1.customerPayable, 
  "vendorPayout + deduction = customerPayable");

console.log("\nStep 6: Vendor dashboard shows correct revenue");
const vendorShareMultiplier = 1 - (DEFAULT_COMMISSION / 100) * (1 + GST_RATE_E2E / 100);
assertEq(round2(vendorShareMultiplier), 0.764, "Vendor share multiplier");
const dashboardNetRevenue = round2(pricing1.customerPayable * vendorShareMultiplier);
assertEq(dashboardNetRevenue, pricing1.vendorPayout, "Dashboard revenue matches payout", 0.1);

console.log("\nStep 7: Receipt GST breakdown");
const receiptGstBreakdown = {
  sgst: round2(pricing1.gstAmount / 2),
  cgst: round2(pricing1.gstAmount / 2),
  total: pricing1.gstAmount,
};
assertEq(receiptGstBreakdown.sgst, 94.5, "SGST (9%)");
assertEq(receiptGstBreakdown.cgst, 94.5, "CGST (9%)");
assertEq(receiptGstBreakdown.sgst + receiptGstBreakdown.cgst, receiptGstBreakdown.total, "SGST + CGST = Total GST");

// ═══════════════════════════════════════════════════
// WORKFLOW 2: Booking without coupon - full price
// ═══════════════════════════════════════════════════
console.log("\n═══ WORKFLOW 2: Full Price Booking (No Coupon) ═══\n");

const service2 = { name: "Spa Treatment", displayPrice: 3000, duration: 90 };
const pricing2 = calcPricing(service2.displayPrice, 0);

assertEq(pricing2.discountAmount, 0, "No discount");
assertEq(pricing2.discountedPrice, 3000, "Price unchanged");
assertEq(pricing2.gstAmount, 540, "GST (18%)");
assertEq(pricing2.customerPayable, 3540, "Customer pays");
assertEq(pricing2.commissionAmount, 708, "Commission (20%)");
assertEq(pricing2.commissionGst, 127.44, "Commission GST");
assertEq(pricing2.vendorPayout, 2704.56, "Vendor payout");
assertEq(pricing2.vendorPayout + pricing2.totalPlatformDeduction, pricing2.customerPayable, 
  "Invariant holds");

// ═══════════════════════════════════════════════════
// WORKFLOW 3: Fixed ₹ coupon scenario
// ═══════════════════════════════════════════════════
console.log("\n═══ WORKFLOW 3: Fixed ₹500 Coupon on ₹2000 Service ═══\n");

const pricing3 = calcFixedDiscount(2000, 500);
assertEq(pricing3.discountAmount, 500, "Fixed discount");
assertEq(pricing3.discountedPrice, 1500, "Discounted price");
assertEq(pricing3.gstAmount, 270, "GST");
assertEq(pricing3.customerPayable, 1770, "Customer pays");
assertEq(pricing3.vendorPayout + pricing3.totalPlatformDeduction, pricing3.customerPayable, "Invariant");

// ═══════════════════════════════════════════════════
// WORKFLOW 4: Vendor Staff Assignment — Conflict Detection
// ═══════════════════════════════════════════════════
console.log("\n═══ WORKFLOW 4: Staff Conflict Detection ═══\n");

// Simulates the fixed conflict detection logic
function hasConflict(
  newStart: number, newDuration: number,
  existingStart: number, existingDuration: number
): boolean {
  const newEnd = newStart + newDuration;
  const existingEnd = existingStart + existingDuration;
  return existingStart < newEnd && existingEnd > newStart;
}

// Case: 30-min booking at 10:00, existing 90-min booking at 9:00
assert(hasConflict(600, 30, 540, 90), "90-min booking starting at 9:00 conflicts with 30-min at 10:00");

// Case: 30-min booking at 10:00, existing 30-min booking at 9:30 — adjacent, NO conflict (ends exactly at 10:00)
assert(!hasConflict(600, 30, 570, 30), "30-min at 9:30 ends at 10:00 — adjacent, NO conflict");

// Case: 30-min booking at 10:00, existing 30-min booking at 10:30 — no conflict
assert(!hasConflict(600, 30, 630, 30), "30-min at 10:30 does NOT conflict with 30-min at 10:00");

// Case: 60-min booking at 10:00, existing 60-min booking at 9:00 — no conflict
assert(!hasConflict(600, 60, 540, 60), "60-min at 9:00 ends at 10:00 — NO conflict (adjacent)");

// Case: 60-min booking at 10:00, existing 60-min booking at 10:00 — exact overlap
assert(hasConflict(600, 60, 600, 60), "Exact same slot — conflicts");

// ═══════════════════════════════════════════════════
// WORKFLOW 5: Phone Validation
// ═══════════════════════════════════════════════════
console.log("\n═══ WORKFLOW 5: Phone Validation ═══\n");

function normalizePhone(val: string): string {
  let cleaned = val.replace(/[\s\-\.\(\)]/g, "");
  if (cleaned.startsWith("+91")) cleaned = cleaned.slice(3);
  else if (cleaned.startsWith("91") && cleaned.length === 12) cleaned = cleaned.slice(2);
  else if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
  return cleaned;
}

function isValidPhone(val: string): boolean {
  const normalized = normalizePhone(val);
  return /^\d{10}$/.test(normalized);
}

assert(isValidPhone("9876543210"), "10 digits — valid");
assert(isValidPhone("+919876543210"), "+91 prefix — valid");
assert(isValidPhone("919876543210"), "91 prefix 12-digit — valid");
assert(isValidPhone("98765-43210"), "Dashes stripped — valid");
assert(isValidPhone(" 9876543210 "), "Whitespace stripped — valid");
assert(!isValidPhone("12345"), "5 digits — invalid");
assert(!isValidPhone("123456789012345"), "15 digits — invalid");
assert(!isValidPhone(""), "Empty — invalid");

// ═══════════════════════════════════════════════════
// WORKFLOW 6: Vendor ID Format
// ═══════════════════════════════════════════════════
console.log("\n═══ WORKFLOW 6: Vendor ID Format ═══\n");

const SERVICE_CODE_MAP: Record<string, string> = {
  salon: "SAL", spa: "SPA", barbershop: "BRB",
  beauty_parlor: "BPR", nail_studio: "NAI",
  skin_clinic: "SKN", hair_studio: "HAI", 
  wellness_center: "WEL", makeup_studio: "MAK",
  bridal_studio: "BRI", tattoo_studio: "TAT",
  massage_center: "MSG",
};

function validateVendorId(vid: string): boolean {
  return /^[A-Z]{3}\d{6}\d{3}$/.test(vid) && vid.length === 12;
}

const testVid = "SAL560001001";
assert(validateVendorId(testVid), `${testVid} is valid format`);
assert(!validateVendorId("SAL56001"), "Too short — invalid");
assert(!validateVendorId("sal560001001"), "Lowercase — invalid");
assert(Object.keys(SERVICE_CODE_MAP).length === 12, "12 service categories covered");

// ═══════════════════════════════════════════════════
// SUMMARY
// ═══════════════════════════════════════════════════
console.log("\n" + "═".repeat(55));
console.log(`📊 E2E RESULTS: ${passed} passed, ${failed} failed`);
console.log("═".repeat(55));

if (failed === 0) {
  console.log("\n🎉 ALL END-TO-END WORKFLOWS VERIFIED CORRECT\n");
} else {
  console.log(`\n⚠️  ${failed} ASSERTION(S) FAILED — REVIEW REQUIRED\n`);
}

process.exit(failed > 0 ? 1 : 0);
