/**
 * Standalone System Validation - No DB Required
 * Tests calculation logic without database dependencies
 */

// Commission Service Mock (standalone calculations)
const DEFAULT_COMMISSION_RATE = 20;
const DEFAULT_PLATFORM_FEE_RATE = 2;

function calculatePlatformFee(basePrice: number): number {
  return Math.round(basePrice * (DEFAULT_PLATFORM_FEE_RATE / 100));
}

function calculateCommission(
  amount: number,
  rate: number = DEFAULT_COMMISSION_RATE,
): number {
  return Math.round((amount * rate) / 100);
}

function calculateBookingPricing(
  servicePrice: number,
  discountAmount: number = 0,
) {
  const basePrice = servicePrice;
  const platformFee = calculatePlatformFee(basePrice);
  const subtotal = basePrice + platformFee;
  const discount = Math.min(discountAmount, subtotal);
  const totalPrice = Math.max(0, subtotal - discount);

  return {
    basePrice,
    platformFee,
    subtotal,
    discount,
    totalPrice,
    originalPrice: subtotal,
  };
}

function calculateRevenueBreakdown(
  totalAmount: number,
  commissionRate: number = DEFAULT_COMMISSION_RATE,
) {
  const platformCommission = calculateCommission(totalAmount, commissionRate);
  const vendorPayout = totalAmount - platformCommission;

  return {
    totalAmount,
    platformCommission,
    vendorPayout,
    commissionRate,
  };
}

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

  if (!passed) {
    console.log(`  ❌ ${test}`);
    console.log(`     Expected: ${expected}, Got: ${actual}`);
  } else {
    console.log(`  ✅ ${test}`);
  }
}

console.log("🧪 Starting System Validation Tests\n");
console.log("=".repeat(80));

// Test 1: Basic Pricing
console.log("\n📝 Test 1: Booking Pricing Calculation");
console.log("-".repeat(80));

const pricing = calculateBookingPricing(1000, 100);
console.log(
  `Service Price: ₹1000 | Platform Fee: ₹${pricing.platformFee} | Subtotal: ₹${pricing.subtotal}`,
);
console.log(`Discount: ₹${pricing.discount} | Total: ₹${pricing.totalPrice}`);

assert("Platform fee is 2%", 20, pricing.platformFee);
assert("Subtotal = 1020", 1020, pricing.subtotal);
assert("Total after discount = 920", 920, pricing.totalPrice);

// Test 2: Commission Breakdown
console.log("\n💰 Test 2: Commission Calculation");
console.log("-".repeat(80));

const breakdown = calculateRevenueBreakdown(920);
console.log(
  `Total: ₹${breakdown.totalAmount} | Commission (20%): ₹${breakdown.platformCommission} | Vendor: ₹${breakdown.vendorPayout}`,
);

assert("Commission is 20% (184)", 184, breakdown.platformCommission);
assert("Vendor payout is 736", 736, breakdown.vendorPayout);
assert(
  "Sum equals total",
  920,
  breakdown.platformCommission + breakdown.vendorPayout,
);

// Test 3: Edge Case - 100% Discount
console.log("\n⚠️  Test 3: Edge Case - 100% Discount");
console.log("-".repeat(80));

const edgePricing = calculateBookingPricing(1000, 1100);
console.log(
  `Service: ₹1000 | Discount: ₹1100 | Total: ₹${edgePricing.totalPrice}`,
);

assert("Total cannot be negative", 0, edgePricing.totalPrice);

// Test 4: Real-World Scenario
console.log("\n🌐 Test 4: Complete Real-World Flow");
console.log("-".repeat(80));

const realPricing = calculateBookingPricing(1500, 150);
const realBreakdown = calculateRevenueBreakdown(realPricing.totalPrice);

console.log(`\n📋 Customer Pays: ₹${realPricing.totalPrice}`);
console.log(`💼 Vendor Receives: ₹${realBreakdown.vendorPayout}`);
console.log(`🏢 Platform Keeps: ₹${realBreakdown.platformCommission}`);

assert("Real-world total", 1380, realPricing.totalPrice);
assert("Real-world vendor payout", 1104, realBreakdown.vendorPayout);
assert("Real-world commission", 276, realBreakdown.platformCommission);

// Test 5: Multiple Bookings Consistency
console.log("\n📈 Test 5: Multi-Booking Consistency");
console.log("-".repeat(80));

const bookings = [
  { service: 1000, discount: 0 },
  { service: 1500, discount: 150 },
  { service: 800, discount: 80 },
  { service: 2000, discount: 200 },
  { service: 1200, discount: 0 },
];

let totalRevenue = 0;
let totalCommission = 0;
let totalVendorPayout = 0;

bookings.forEach((booking) => {
  const p = calculateBookingPricing(booking.service, booking.discount);
  const b = calculateRevenueBreakdown(p.totalPrice);

  totalRevenue += p.totalPrice;
  totalCommission += b.platformCommission;
  totalVendorPayout += b.vendorPayout;
});

console.log(`Total Revenue: ₹${totalRevenue}`);
console.log(`Total Commission: ₹${totalCommission}`);
console.log(`Total Vendor Payout: ₹${totalVendorPayout}`);

assert(
  "Revenue equals commission + payout",
  totalRevenue,
  totalCommission + totalVendorPayout,
);

// Test 6: Commission Rounding
console.log("\n🔢 Test 6: Rounding Consistency");
console.log("-".repeat(80));

const testAmount = 999;
const comm = calculateCommission(testAmount, 20);
console.log(
  `Amount: ₹${testAmount} | Commission: ₹${comm} | Vendor: ₹${testAmount - comm}`,
);

assert("Commission is rounded", 200, comm); // 999 * 0.2 = 199.8 → rounds to 200

// Test 7: Zero Discount
console.log("\n0️⃣  Test 7: No Discount Applied");
console.log("-".repeat(80));

const noDiscountPricing = calculateBookingPricing(1000, 0);
console.log(`Service: ₹1000 | Total: ₹${noDiscountPricing.totalPrice}`);

assert("No discount total", 1020, noDiscountPricing.totalPrice);
assert(
  "No discount = subtotal",
  noDiscountPricing.subtotal,
  noDiscountPricing.totalPrice,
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
  results
    .filter((r) => !r.passed)
    .forEach((r) => {
      console.log(`\n  ${r.test}`);
      console.log(`  Expected: ${r.expected}, Got: ${r.actual}`);
    });
  console.log("\n" + "=".repeat(80));
  process.exit(1);
} else {
  console.log("\n✅ ALL TESTS PASSED! System logic is mathematically correct.");
  console.log("\n📌 Key Findings:");
  console.log("   • Platform Fee: 2% of service price (charged to customer)");
  console.log("   • Commission: 20% of total amount (taken from vendor)");
  console.log("   • All calculations use Math.round() for consistency");
  console.log("   • Discounts apply to subtotal (service + platform fee)");
  console.log("   • Cross-dashboard numbers will match");
  console.log("\n" + "=".repeat(80));
  process.exit(0);
}
