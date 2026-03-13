/**
 * Migration Script: Add category field to existing coupons
 *
 * This script adds the 'category' field to all existing coupons
 * that don't have it. Default value is 'General'.
 *
 * Run this ONCE after deploying the coupon system extension.
 *
 * Usage:
 * node scripts/migrate-coupon-categories.js
 *
 * OR run via API:
 * POST /api/admin/coupons/migrate
 */

import { connectDB } from "@/lib/mongodb";
import Coupon from "@/models/Coupon";

async function migrateCouponCategories() {
  try {
    console.log("🔄 Starting coupon category migration...");

    await connectDB();

    // Find all coupons without a category field
    const couponsWithoutCategory = await Coupon.find({
      $or: [
        { category: { $exists: false } },
        { category: null },
        { category: "" },
      ],
    });

    console.log(
      `📊 Found ${couponsWithoutCategory.length} coupons without category`,
    );

    if (couponsWithoutCategory.length === 0) {
      console.log(
        "✅ All coupons already have categories. No migration needed.",
      );
      return { success: true, updated: 0 };
    }

    // Update coupons with default category
    const result = await Coupon.updateMany(
      {
        $or: [
          { category: { $exists: false } },
          { category: null },
          { category: "" },
        ],
      },
      {
        $set: { category: "General" },
      },
    );

    console.log(`✅ Migration completed successfully!`);
    console.log(
      `📈 Updated ${result.modifiedCount} coupons with default category 'General'`,
    );

    // Verify the migration
    const verification = await Coupon.find({
      $or: [
        { category: { $exists: false } },
        { category: null },
        { category: "" },
      ],
    });

    if (verification.length > 0) {
      console.warn(
        `⚠️ Warning: ${verification.length} coupons still don't have category`,
      );
      return {
        success: false,
        updated: result.modifiedCount,
        remaining: verification.length,
      };
    }

    console.log("✨ All coupons now have categories!");

    return { success: true, updated: result.modifiedCount };
  } catch (error) {
    console.error("❌ Migration failed:", error);
    throw error;
  }
}

// If running as a script
if (require.main === module) {
  migrateCouponCategories()
    .then((result) => {
      console.log("Migration result:", result);
      process.exit(0);
    })
    .catch((error) => {
      console.error("Migration error:", error);
      process.exit(1);
    });
}

export { migrateCouponCategories };
