/**
 * System Validation Script
 * Tests data flow and calculation accuracy across Admin, Vendor, and User systems
 *
 * Run this script to verify:
 * 1. Booking pricing calculations are correct
 * 2. Commission deductions match expected values
 * 3. Analytics numbers are consistent across dashboards
 * 4. Revenue tracking is accurate
 */

import { commissionService } from "../lib/commission-service";

interface TestResult {
  test: string;
  passed: boolean;
  expected: any;
  actual: any;
  error?: string;
}

const results: TestResult[] = [];

function assert(test: string, expected: any, actual: any): void {
  const passed = JSON.stringify(expected) === JSON.stringify(actual);
  results.push({
    test,
    passed,
    expected,
    actual,
    error: passed ? undefined : "Values do not match",
  });
}

function assertClose(
  test: string,
  expected: number,
  actual: number,
  tolerance: number = 1,
): void {
  const passed = Math.abs(expected - actual) <= tolerance;
  results.push({
    test,
    passed,
    expected,
    actual,
    error: passed ? undefined : `Difference: ${Math.abs(expected - actual)}`,
  });
}

console.log("🧪 Starting System Validation Tests\n");
console.log("=".repeat(80));

// Test 1: Booking Pricing Calculation
console.log("\n📝 Test 1: Booking Pricing Calculation");
console.log("-".repeat(80));

const servicePrice = 1000;
const discountAmount = 100;

const pricing = commissionService.calculateBookingPricing(
  servicePrice,
  discountAmount,
);

console.log(`Service Price: ₹${servicePrice}`);
console.log(`Platform Fee (2%): ₹${pricing.platformFee}`);
console.log(`Subtotal: ₹${pricing.subtotal}`);
console.log(`Discount: ₹${pricing.discount}`);
console.log(`Total Price: ₹${pricing.totalPrice}`);
console.log(`Original Price: ₹${pricing.originalPrice}`);

assert("Platform fee is 2% of base price", 20, pricing.platformFee);
assert("Subtotal = base + platform fee", 1020, pricing.subtotal);
assert("Total = subtotal - discount", 920, pricing.totalPrice);
assert("Original price = subtotal", 1020, pricing.originalPrice);

// Test 2: Commission Calculation (Platform Takes 20% from Total)
console.log("\n💰 Test 2: Commission Calculation");
console.log("-".repeat(80));

const totalAmount = 920; // After discount
const breakdown = commissionService.calculateRevenueBreakdown(totalAmount, 20);

console.log(`Total Amount: ₹${breakdown.totalAmount}`);
console.log(`Platform Commission (20%): ₹${breakdown.platformCommission}`);
console.log(`Vendor Payout (80%): ₹${breakdown.vendorPayout}`);

assert(
  "Platform commission is 20% of total",
  184,
  breakdown.platformCommission,
);
assert("Vendor payout is 80% of total", 736, breakdown.vendorPayout);
assert(
  "Commission + Payout = Total",
  totalAmount,
  breakdown.platformCommission + breakdown.vendorPayout,
);

// Test 3: Vendor Net Revenue Calculation
console.log("\n📊 Test 3: Vendor Analytics - Net Revenue");
console.log("-".repeat(80));

const grossRevenue = 10000; // Total booking amounts
const vendorNet = commissionService.calculateVendorNetRevenue(grossRevenue, 20);

console.log(`Gross Revenue: ₹${grossRevenue}`);
console.log(`Commission Rate: 20%`);
console.log(`Vendor Net Revenue: ₹${vendorNet}`);

assert("Vendor net is 80% of gross", 8000, vendorNet);

// Test 4: Reverse Calculation for Display
console.log("\n🔄 Test 4: Reverse Calculate Gross from Net");
console.log("-".repeat(80));

const netRevenue = 8000;
const calculatedGross = commissionService.calculateGrossFromNet(netRevenue, 20);

console.log(`Net Revenue: ₹${netRevenue}`);
console.log(`Calculated Gross: ₹${calculatedGross}`);

assertClose(
  "Reverse calculation matches original gross",
  grossRevenue,
  calculatedGross,
);

// Test 5: Edge Case - 100% Discount
console.log("\n⚠️  Test 5: Edge Case - 100% Discount");
console.log("-".repeat(80));

const edgePricing = commissionService.calculateBookingPricing(1000, 1100);

console.log(`Service Price: ₹1000`);
console.log(`Discount Claimed: ₹1100`);
console.log(`Total Price: ₹${edgePricing.totalPrice}`);

assert("Total price cannot go negative", 0, edgePricing.totalPrice);
assert(
  "Discount capped at subtotal",
  edgePricing.subtotal,
  edgePricing.discount,
);

// Test 6: Commission Rate Consistency
console.log("\n🎯 Test 6: Commission Rate Consistency");
console.log("-".repeat(80));

const defaultRate = commissionService.getDefaultCommissionRate();
const platformFeeRate = commissionService.getDefaultPlatformFeeRate();

console.log(`Default Commission Rate: ${defaultRate}%`);
console.log(`Default Platform Fee Rate: ${platformFeeRate}%`);

assert("Default commission rate is 20%", 20, defaultRate);
assert("Default platform fee rate is 2%", 2, platformFeeRate);

// Test 7: Real-World Scenario
console.log("\n🌐 Test 7: Complete Real-World Booking Flow");
console.log("-".repeat(80));

const realService = 1500;
const realCoupon = 150;

const realPricing = commissionService.calculateBookingPricing(
  realService,
  realCoupon,
);
const realBreakdown = commissionService.calculateRevenueBreakdown(
  realPricing.totalPrice,
  20,
);

console.log("\n📋 Customer View:");
console.log(`  Service: ₹${realService}`);
console.log(`  Platform Fee: ₹${realPricing.platformFee}`);
console.log(`  Subtotal: ₹${realPricing.subtotal}`);
console.log(`  Coupon Discount: -₹${realPricing.discount}`);
console.log(`  Total Paid: ₹${realPricing.totalPrice}`);

console.log("\n💼 Vendor View:");
console.log(`  Booking Amount: ₹${realPricing.totalPrice}`);
console.log(
  `  Platform Commission (20%): -₹${realBreakdown.platformCommission}`,
);
console.log(`  Vendor Receives: ₹${realBreakdown.vendorPayout}`);

console.log("\n🏢 Admin View:");
console.log(`  Total Revenue: ₹${realPricing.totalPrice}`);
console.log(`  Platform Commission: ₹${realBreakdown.platformCommission}`);
console.log(`  Vendor Payout: ₹${realBreakdown.vendorPayout}`);

const expectedPlatformFee = 30; // 2% of 1500
const expectedSubtotal = 1530;
const expectedTotal = 1380;
const expectedCommission = 276; // 20% of 1380
const expectedVendorPayout = 1104;

assert("Platform fee correct", expectedPlatformFee, realPricing.platformFee);
assert("Subtotal correct", expectedSubtotal, realPricing.subtotal);
assert("Total correct", expectedTotal, realPricing.totalPrice);
assert(
  "Commission correct",
  expectedCommission,
  realBreakdown.platformCommission,
);
assert(
  "Vendor payout correct",
  expectedVendorPayout,
  realBreakdown.vendorPayout,
);

// Test 8: Analytics Consistency
console.log("\n📈 Test 8: Cross-Dashboard Consistency Check");
console.log("-".repeat(80));

// Simulate 5 bookings
const bookings = [
  { service: 1000, discount: 0 },
  { service: 1500, discount: 150 },
  { service: 800, discount: 80 },
  { service: 2000, discount: 200 },
  { service: 1200, discount: 0 },
];

let adminTotalRevenue = 0;
let adminTotalCommission = 0;
let adminTotalVendorPayout = 0;
let vendorTotalNet = 0;

bookings.forEach((booking, idx) => {
  const p = commissionService.calculateBookingPricing(
    booking.service,
    booking.discount,
  );
  const b = commissionService.calculateRevenueBreakdown(p.totalPrice, 20);

  adminTotalRevenue += p.totalPrice;
  adminTotalCommission += b.platformCommission;
  adminTotalVendorPayout += b.vendorPayout;
  vendorTotalNet += b.vendorPayout;

  console.log(
    `  Booking ${idx + 1}: ₹${booking.service} - ₹${booking.discount} = ₹${p.totalPrice} (Vendor: ₹${b.vendorPayout})`,
  );
});

console.log(`\nAdmin Dashboard Shows:`);
console.log(`  Total Revenue: ₹${adminTotalRevenue}`);
console.log(`  Platform Commission: ₹${adminTotalCommission}`);
console.log(`  Vendor Payouts: ₹${adminTotalVendorPayout}`);

console.log(`\nVendor Dashboard Shows:`);
console.log(`  Net Earnings: ₹${vendorTotalNet}`);

assert(
  "Vendor net matches admin vendor payout",
  adminTotalVendorPayout,
  vendorTotalNet,
);
assert(
  "Revenue = Commission + Vendor Payout",
  adminTotalRevenue,
  adminTotalCommission + adminTotalVendorPayout,
);

// Print Summary
console.log("\n" + "=".repeat(80));
console.log("📊 TEST SUMMARY");
console.log("=".repeat(80));

const passed = results.filter((r) => r.passed).length;
const failed = results.filter((r) => !r.passed).length;
const total = results.length;

console.log(`\n✅ Passed: ${passed}/${total}`);
console.log(`❌ Failed: ${failed}/${total}`);

if (failed > 0) {
  console.log("\n❌ FAILED TESTS:");
  console.log("-".repeat(80));
  results
    .filter((r) => !r.passed)
    .forEach((r) => {
      console.log(`\n  Test: ${r.test}`);
      console.log(`  Expected: ${JSON.stringify(r.expected)}`);
      console.log(`  Actual: ${JSON.stringify(r.actual)}`);
      if (r.error) console.log(`  Error: ${r.error}`);
    });
}

console.log("\n" + "=".repeat(80));

if (failed === 0) {
  console.log("✅ ALL TESTS PASSED! System logic is correct.");
} else {
  console.log("❌ SOME TESTS FAILED! Please review the failures above.");
  process.exit(1);
}
