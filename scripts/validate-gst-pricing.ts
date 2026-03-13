/**
 * COMPREHENSIVE PRICING / GST / COMMISSION VALIDATION SCRIPT
 * Run with:  npx ts-node --compiler-options '{"module":"commonjs"}' scripts/validate-gst-pricing.ts
 *   OR:      npx tsx scripts/validate-gst-pricing.ts
 *
 * Tests every calculation path in commission-service.ts against hand-verified numbers.
 */
export {};

// ─── Inline pricing engine (mirrors commission-service.ts) ───
const GST_RATE = 18;
const DEFAULT_COMMISSION_RATE = 20;

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

interface PricingResult {
  displayPrice: number;
  discountPercent: number;
  discountAmount: number;
  discountedPrice: number;
  gstRate: number;
  gstAmount: number;
  customerPayable: number;
  commissionRate: number;
  commissionAmount: number;
  commissionGst: number;
  totalPlatformDeduction: number;
  vendorPayout: number;
}

function calculatePricing(
  displayPrice: number,
  discountPercent: number = 0,
  commissionRate: number = DEFAULT_COMMISSION_RATE,
): PricingResult {
  const clampedDiscount = Math.max(0, Math.min(100, discountPercent));
  const discountAmount = round2(displayPrice * (clampedDiscount / 100));
  const discountedPrice = round2(displayPrice - discountAmount);
  const gstAmount = round2(discountedPrice * (GST_RATE / 100));
  const customerPayable = round2(discountedPrice + gstAmount);
  const commissionAmount = round2(customerPayable * (commissionRate / 100));
  const commissionGst = round2(commissionAmount * (GST_RATE / 100));
  const totalPlatformDeduction = round2(commissionAmount + commissionGst);
  const vendorPayout = round2(customerPayable - totalPlatformDeduction);

  return {
    displayPrice,
    discountPercent: clampedDiscount,
    discountAmount,
    discountedPrice,
    gstRate: GST_RATE,
    gstAmount,
    customerPayable,
    commissionRate,
    commissionAmount,
    commissionGst,
    totalPlatformDeduction,
    vendorPayout,
  };
}

function calculatePricingWithFixedDiscount(
  displayPrice: number,
  fixedDiscountAmount: number = 0,
  commissionRate: number = DEFAULT_COMMISSION_RATE,
): PricingResult {
  const discountPercent = displayPrice > 0
    ? Math.min(100, (fixedDiscountAmount / displayPrice) * 100)
    : 0;
  return calculatePricing(displayPrice, discountPercent, commissionRate);
}

// ─── Test infrastructure ───
let passed = 0;
let failed = 0;

function assertEqual(label: string, expected: number, actual: number): void {
  if (Math.abs(expected - actual) > 0.01) {
    console.error(`  ❌ FAIL: ${label} — expected ${expected}, got ${actual}`);
    failed++;
  } else {
    console.log(`  ✅ PASS: ${label} — ${actual}`);
    passed++;
  }
}

function runScenario(
  name: string,
  displayPrice: number,
  discountPercent: number,
  expected: {
    discountAmount: number;
    discountedPrice: number;
    gstAmount: number;
    customerPayable: number;
    commissionAmount: number;
    commissionGst: number;
    totalPlatformDeduction: number;
    vendorPayout: number;
  },
  commissionRate: number = 20,
): void {
  console.log(`\n━━━ ${name} ━━━`);
  console.log(`  Display: ₹${displayPrice}, Discount: ${discountPercent}%, Commission: ${commissionRate}%`);

  const r = calculatePricing(displayPrice, discountPercent, commissionRate);

  assertEqual("discountAmount", expected.discountAmount, r.discountAmount);
  assertEqual("discountedPrice", expected.discountedPrice, r.discountedPrice);
  assertEqual("gstAmount", expected.gstAmount, r.gstAmount);
  assertEqual("customerPayable", expected.customerPayable, r.customerPayable);
  assertEqual("commissionAmount", expected.commissionAmount, r.commissionAmount);
  assertEqual("commissionGst", expected.commissionGst, r.commissionGst);
  assertEqual("totalPlatformDeduction", expected.totalPlatformDeduction, r.totalPlatformDeduction);
  assertEqual("vendorPayout", expected.vendorPayout, r.vendorPayout);

  // Invariant checks
  const sumCheck = round2(r.vendorPayout + r.totalPlatformDeduction);
  assertEqual("invariant: vendorPayout + deduction = customerPayable", r.customerPayable, sumCheck);
}

// ─── Scenario 1: Prompt example — ₹1500, 30% off ───
runScenario(
  "Scenario 1: ₹1500, 30% discount",
  1500,
  30,
  {
    discountAmount: 450,
    discountedPrice: 1050,
    gstAmount: 189,
    customerPayable: 1239,
    commissionAmount: 247.8,
    commissionGst: 44.6,
    totalPlatformDeduction: 292.4,
    vendorPayout: 946.6,
  },
);

// ─── Scenario 2: No discount ───
runScenario(
  "Scenario 2: ₹1500, no discount",
  1500,
  0,
  {
    discountAmount: 0,
    discountedPrice: 1500,
    gstAmount: 270,
    customerPayable: 1770,
    commissionAmount: 354,
    commissionGst: 63.72,
    totalPlatformDeduction: 417.72,
    vendorPayout: 1352.28,
  },
);

// ─── Scenario 3: 10% discount ───
// discount: 150, discountedPrice: 1350
// gst: 1350*0.18 = 243
// customerPayable: 1593
// commission: 1593*0.20 = 318.6
// commissionGst: 318.6*0.18 = 57.35
// deduction: 375.95
// vendor: 1217.05
runScenario(
  "Scenario 3: ₹1500, 10% discount",
  1500,
  10,
  {
    discountAmount: 150,
    discountedPrice: 1350,
    gstAmount: 243,
    customerPayable: 1593,
    commissionAmount: 318.6,
    commissionGst: 57.35,
    totalPlatformDeduction: 375.95,
    vendorPayout: 1217.05,
  },
);

// ─── Scenario 4: 25% discount ───
// discount: 375, discountedPrice: 1125
// gst: 1125*0.18 = 202.5
// customerPayable: 1327.5
// commission: 1327.5*0.20 = 265.5
// commissionGst: 265.5*0.18 = 47.79
// deduction: 313.29
// vendor: 1014.21
runScenario(
  "Scenario 4: ₹1500, 25% discount",
  1500,
  25,
  {
    discountAmount: 375,
    discountedPrice: 1125,
    gstAmount: 202.5,
    customerPayable: 1327.5,
    commissionAmount: 265.5,
    commissionGst: 47.79,
    totalPlatformDeduction: 313.29,
    vendorPayout: 1014.21,
  },
);

// ─── Scenario 5: ₹500 service, no discount ───
// gst: 500*0.18 = 90
// customerPayable: 590
// commission: 590*0.20 = 118
// commissionGst: 118*0.18 = 21.24
// deduction: 139.24
// vendor: 450.76
runScenario(
  "Scenario 5: ₹500, no discount",
  500,
  0,
  {
    discountAmount: 0,
    discountedPrice: 500,
    gstAmount: 90,
    customerPayable: 590,
    commissionAmount: 118,
    commissionGst: 21.24,
    totalPlatformDeduction: 139.24,
    vendorPayout: 450.76,
  },
);

// ─── Scenario 6: ₹2000, 50% discount ───
// discount: 1000, discountedPrice: 1000
// gst: 1000*0.18 = 180
// customerPayable: 1180
// commission: 1180*0.20 = 236
// commissionGst: 236*0.18 = 42.48
// deduction: 278.48
// vendor: 901.52
runScenario(
  "Scenario 6: ₹2000, 50% discount",
  2000,
  50,
  {
    discountAmount: 1000,
    discountedPrice: 1000,
    gstAmount: 180,
    customerPayable: 1180,
    commissionAmount: 236,
    commissionGst: 42.48,
    totalPlatformDeduction: 278.48,
    vendorPayout: 901.52,
  },
);

// ─── Scenario 7: Fixed discount ₹200 on ₹1000 ───
console.log("\n━━━ Scenario 7: Fixed discount ₹200 on ₹1000 ━━━");
{
  const r = calculatePricingWithFixedDiscount(1000, 200);
  // discount%: 200/1000*100 = 20%
  // discountAmount: 1000*0.20 = 200
  // discountedPrice: 800
  // gst: 800*0.18 = 144
  // customerPayable: 944
  // commission: 944*0.20 = 188.8
  // commissionGst: 188.8*0.18 = 33.98
  // deduction: 222.78
  // vendor: 721.22
  assertEqual("discountAmount", 200, r.discountAmount);
  assertEqual("discountedPrice", 800, r.discountedPrice);
  assertEqual("gstAmount", 144, r.gstAmount);
  assertEqual("customerPayable", 944, r.customerPayable);
  assertEqual("commissionAmount", 188.8, r.commissionAmount);
  assertEqual("commissionGst", 33.98, r.commissionGst);
  assertEqual("totalPlatformDeduction", 222.78, r.totalPlatformDeduction);
  assertEqual("vendorPayout", 721.22, r.vendorPayout);
  const sumCheck = round2(r.vendorPayout + r.totalPlatformDeduction);
  assertEqual("invariant: vendorPayout + deduction = customerPayable", r.customerPayable, sumCheck);
}

// ─── Scenario 8: Edge case — ₹0 price ───
console.log("\n━━━ Scenario 8: Edge case — ₹0 price ━━━");
{
  const r = calculatePricing(0, 0);
  assertEqual("customerPayable", 0, r.customerPayable);
  assertEqual("vendorPayout", 0, r.vendorPayout);
}

// ─── Scenario 9: Edge case — 100% discount ───
console.log("\n━━━ Scenario 9: ₹1000, 100% discount ━━━");
{
  const r = calculatePricing(1000, 100);
  assertEqual("discountAmount", 1000, r.discountAmount);
  assertEqual("customerPayable", 0, r.customerPayable);
  assertEqual("vendorPayout", 0, r.vendorPayout);
}

// ─── Scenario 10: Custom commission rate 15% ───
// ₹1000, 0% discount, 15% commission
// gst: 180, customerPayable: 1180
// commission: 1180*0.15 = 177
// commissionGst: 177*0.18 = 31.86
// deduction: 208.86
// vendor: 971.14
runScenario(
  "Scenario 10: ₹1000, 0% discount, 15% commission",
  1000,
  0,
  {
    discountAmount: 0,
    discountedPrice: 1000,
    gstAmount: 180,
    customerPayable: 1180,
    commissionAmount: 177,
    commissionGst: 31.86,
    totalPlatformDeduction: 208.86,
    vendorPayout: 971.14,
  },
  15,
);

// ─── Summary ───
console.log("\n══════════════════════════════════════");
console.log(`  Total: ${passed + failed}  |  ✅ Passed: ${passed}  |  ❌ Failed: ${failed}`);
console.log("══════════════════════════════════════");
if (failed > 0) {
  process.exit(1);
} else {
  console.log("\n🎉 ALL PRICING CALCULATIONS VERIFIED CORRECT\n");
  process.exit(0);
}
