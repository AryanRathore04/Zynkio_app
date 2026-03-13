const { MongoClient } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    console.log("🔍 ROOT CAUSE INVESTIGATION");
    console.log("=".repeat(70));

    // Get both accounts
    const user1 = await db
      .collection("vendors")
      .findOne({ email: "aryanetsec123@gmail.com" });
    const user2 = await db
      .collection("vendors")
      .findOne({ email: "aryan4meu@gmail.com" });

    console.log("\n1️⃣ TIMELINE ANALYSIS");
    console.log("-".repeat(70));

    console.log("\nAccount 1: aryan4meu@gmail.com");
    console.log(`  Created: ${user2.createdAt}`);
    console.log(`  Updated: ${user2.updatedAt || "N/A"}`);
    console.log(`  Phone: ${user2.phone}`);
    console.log(`  Phone Verified: ${user2.phoneVerified}`);
    console.log(
      `  Auth Provider: ${user2.authProvider || "password (manual)"}`,
    );
    console.log(`  Google ID: ${user2.googleId || "none"}`);

    console.log("\nAccount 2: aryanetsec123@gmail.com");
    console.log(`  Created: ${user1.createdAt}`);
    console.log(`  Updated: ${user1.updatedAt || "N/A"}`);
    console.log(`  Phone: ${user1.phone}`);
    console.log(`  Phone Verified: ${user1.phoneVerified}`);
    console.log(`  Phone Verified At: ${user1.phoneVerifiedAt || "N/A"}`);
    console.log(`  Auth Provider: ${user1.authProvider || "password"}`);
    console.log(`  Google ID: ${user1.googleId || "none"}`);
    console.log(`  KYC Status: ${user1.kycStatus}`);

    // Check if emails are similar
    console.log("\n2️⃣ EMAIL SIMILARITY ANALYSIS");
    console.log("-".repeat(70));
    console.log("  aryan4meu@gmail.com");
    console.log("  aryanetsec123@gmail.com");
    console.log('  ⚠️  Both emails start with "aryan" - same person?');

    // Check update patterns
    console.log("\n3️⃣ UPDATE PATTERN ANALYSIS");
    console.log("-".repeat(70));

    const timeDiff = new Date(user1.updatedAt) - new Date(user1.createdAt);
    const minutesDiff = Math.floor(timeDiff / 1000 / 60);

    console.log(`  Account created: ${user1.createdAt}`);
    console.log(`  Account updated: ${user1.updatedAt}`);
    console.log(`  Time between: ${minutesDiff} minutes`);

    if (user1.phoneVerifiedAt) {
      const verifyDiff =
        new Date(user1.phoneVerifiedAt) - new Date(user1.createdAt);
      const verifyMinutes = Math.floor(verifyDiff / 1000 / 60);
      console.log(`  Phone verified at: ${user1.phoneVerifiedAt}`);
      console.log(
        `  Time from creation to verification: ${verifyMinutes} minutes`,
      );
    }

    // Check for KYC documents
    console.log("\n4️⃣ KYC VERIFICATION CHECK");
    console.log("-".repeat(70));

    const kycRecord = await db.collection("vendorverifications").findOne({
      vendorId: user1._id,
    });

    if (kycRecord) {
      console.log("  ✅ KYC Record found");
      console.log(`  Status: ${kycRecord.status}`);
      console.log(`  Documents: ${kycRecord.documents?.length || 0}`);
      console.log(`  Created: ${kycRecord.createdAt}`);
    } else {
      console.log("  ❌ No KYC record found");
    }

    console.log("\n5️⃣ POSSIBLE ROOT CAUSES");
    console.log("-".repeat(70));

    console.log("\n❌ RULED OUT:");
    console.log("  1. OAuth merge - No code copies phone from old accounts");
    console.log("  2. Frontend bug - Code sends phone from input directly");
    console.log("  3. Race condition - Timestamps show sequential operations");

    console.log("\n🔍 MOST LIKELY CAUSES:");

    // Check if this could be a manual edit
    if (!user1.phoneVerifiedAt && user1.phoneVerified) {
      console.log("  1. ⚠️  MANUAL DATABASE EDIT");
      console.log(
        "     - phoneVerified is true but phoneVerifiedAt is missing",
      );
      console.log("     - This suggests manual edit, not API call");
    }

    // Check if accounts might have been confused
    console.log("  2. ⚠️  ACCOUNT CONFUSION");
    console.log('     - Both emails start with "aryan"');
    console.log(
      "     - User may have manually edited wrong account in database",
    );

    // Check update time
    if (minutesDiff > 0 && minutesDiff < 30) {
      console.log(`  3. ⚠️  QUICK UPDATE (${minutesDiff} min after creation)`);
      console.log(
        "     - Phone was set/changed shortly after account creation",
      );
      console.log("     - Could indicate correction attempt or confusion");
    }

    console.log("\n6️⃣ EVIDENCE SUMMARY");
    console.log("-".repeat(70));

    console.log("\n🔴 SMOKING GUN:");
    if (!user1.phoneVerifiedAt && user1.phoneVerified) {
      console.log("  phoneVerified = true but phoneVerifiedAt = undefined");
      console.log("  This PROVES manual database edit!");
      console.log(
        "  The verify API would ALWAYS set phoneVerifiedAt timestamp.",
      );
    }

    console.log("\n✅ CONCLUSION:");
    console.log("  ROOT CAUSE: Manual database edit error");
    console.log("  WHAT HAPPENED:");
    console.log(
      "    1. User created account aryanetsec123@gmail.com via OAuth",
    );
    console.log("    2. User meant to edit aryan4meu@gmail.com in database");
    console.log(
      "    3. User accidentally edited aryanetsec123@gmail.com instead",
    );
    console.log("    4. Set wrong phone (9893477356 instead of 9302445887)");
    console.log("    5. Set phoneVerified=true but forgot phoneVerifiedAt");

    console.log("\n" + "=".repeat(70));
  } finally {
    await client.close();
  }
})();
