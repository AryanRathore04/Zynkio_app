/**
 * Verify the ACTUAL commission-service.ts produces correct results.
 * This imports the real module and confirms it matches expected values.
 */

// Direct import of the pricing engine
import { CommissionService } from "../lib/commission-service";

const cs = CommissionService.getInstance();

let passed = 0;
let failed = 0;

function check(label: string, expected: number, actual: number): void {
  if (Math.abs(expected - actual) > 0.01) {
    console.error(`  ❌ ${label}: expected ${expected}, got ${actual}`);
    failed++;
  } else {
    passed++;
  }
}

// Scenario 1: ₹1500, 30% discount (prompt example)
console.log("Testing real CommissionService.calculateFullPricing...\n");

const s1 = cs.calculateFullPricing(1500, 30, 20);
console.log("Scenario 1 result:", JSON.stringify(s1, null, 2));
check("s1.discountAmount", 450, s1.discountAmount);
check("s1.discountedPrice", 1050, s1.discountedPrice);
check("s1.gstAmount", 189, s1.gstAmount);
check("s1.customerPayable", 1239, s1.customerPayable);
check("s1.commissionAmount", 247.8, s1.commissionAmount);
check("s1.commissionGst", 44.6, s1.commissionGst);
check("s1.totalPlatformDeduction", 292.4, s1.totalPlatformDeduction);
check("s1.vendorPayout", 946.6, s1.vendorPayout);

// Scenario 2: No discount
const s2 = cs.calculateFullPricing(1500, 0, 20);
check("s2.customerPayable", 1770, s2.customerPayable);
check("s2.vendorPayout", 1352.28, s2.vendorPayout);

// Scenario 3: Fixed discount
const s3 = cs.calculateFullPricingWithFixedDiscount(1000, 200, 20);
check("s3.discountAmount", 200, s3.discountAmount);
check("s3.customerPayable", 944, s3.customerPayable);
check("s3.vendorPayout", 721.22, s3.vendorPayout);

// Scenario 4: backward compat wrapper
const s4 = cs.calculateBookingPricing(1500, 450);
check("s4.totalPrice", 1239, s4.totalPrice);
check("s4.vendorPayout", 946.6, s4.vendorPayout);
check("s4.platformFee", 0, s4.platformFee);
check("s4.gstAmount", 189, s4.gstAmount);

// Scenario 5: calculateRevenueBreakdown (on customerPayable=1239)
const s5 = cs.calculateRevenueBreakdown(1239, 20);
check("s5.platformCommission", 247.8, s5.platformCommission);
check("s5.commissionGst", 44.6, s5.commissionGst);
check("s5.totalPlatformDeduction", 292.4, s5.totalPlatformDeduction);
check("s5.vendorPayout", 946.6, s5.vendorPayout);

// Scenario 6: getVendorShareMultiplier
const multiplier = cs.getVendorShareMultiplier(20);
// expected: 1 - (0.20 + 0.20*0.18) = 1 - 0.236 = 0.764
check("vendorShareMultiplier", 0.764, multiplier);

// calculateVendorNetRevenue
const net = cs.calculateVendorNetRevenue(1239, 20);
// 1239 * 0.764 = 946.596 → 946.6
check("vendorNetRevenue", 946.6, net);

console.log(`\n✅ Passed: ${passed}  ❌ Failed: ${failed}`);
if (failed > 0) process.exit(1);
else { console.log("🎉 Real commission-service.ts verified correct!\n"); process.exit(0); }
