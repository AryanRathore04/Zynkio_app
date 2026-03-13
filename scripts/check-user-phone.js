const { MongoClient } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    const email = "aryanetsec123@gmail.com";
    console.log("🔍 Checking user:", email);
    console.log("=".repeat(50));

    const user = await db.collection("vendors").findOne({ email });

    if (!user) {
      console.log("❌ User not found");
      return;
    }

    console.log("\n📋 USER DETAILS:");
    console.log("  ID:", user._id);
    console.log("  Email:", user.email);
    console.log("  First Name:", user.firstName);
    console.log("  Last Name:", user.lastName);
    console.log("  Phone in DB:", user.phone || "(not set)");
    console.log("  Phone Verified:", user.phoneVerified);
    console.log("  Auth Provider:", user.authProvider);
    console.log("  Google ID:", user.googleId || "(not set)");
    console.log("  KYC Status:", user.kycStatus);
    console.log("  Status:", user.status);
    console.log("  Created At:", user.createdAt);

    // Check if there are other vendors with the same phone
    if (user.phone) {
      console.log("\n🔍 Checking for duplicate phone numbers...");
      const duplicates = await db
        .collection("vendors")
        .find({
          phone: user.phone,
          _id: { $ne: user._id },
        })
        .toArray();

      if (duplicates.length > 0) {
        console.log(
          `\n⚠️  FOUND ${duplicates.length} OTHER VENDOR(S) WITH SAME PHONE:`,
        );
        duplicates.forEach((dup, i) => {
          console.log(`\n  ${i + 1}. ${dup.email}`);
          console.log(`     ID: ${dup._id}`);
          console.log(`     Phone: ${dup.phone}`);
          console.log(`     Phone Verified: ${dup.phoneVerified}`);
          console.log(`     Created: ${dup.createdAt}`);
        });

        console.log("\n💡 EXPLANATION:");
        console.log(
          '   The error "already registered to another account" is because',
        );
        console.log("   another vendor account has the same phone number.");
        console.log(
          "\n   The phoneExists() check excludes YOUR account, but it still",
        );
        console.log("   finds the OTHER account with the same phone.");
      } else {
        console.log("   ✅ No duplicates found");
      }
    }

    console.log("\n" + "=".repeat(50));
    console.log("📱 What phone number are you trying to verify?");
    console.log(
      '   If it matches the "Phone in DB" above, the issue is duplicates.',
    );
    console.log("   If it's different, there may be a caching/session issue.");
  } finally {
    await client.close();
  }
})();
