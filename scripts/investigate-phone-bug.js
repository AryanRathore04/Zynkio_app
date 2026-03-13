const { MongoClient } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    console.log("🔍 INVESTIGATING DATA INTEGRITY ISSUE");
    console.log("=".repeat(60));

    // Check for the phone number the user actually used during verification
    const correctPhone1 = "+919302445887";
    const correctPhone2 = "9302445887";
    const wrongPhone = "+919893477356";

    console.log(
      "\n1️⃣ Looking for correct phone: 9302445887 (the one used during verification)",
    );
    console.log("-".repeat(60));

    const vendorsWithCorrectPhone = await db
      .collection("vendors")
      .find({
        $or: [{ phone: correctPhone1 }, { phone: correctPhone2 }],
      })
      .toArray();

    console.log(
      `Found ${vendorsWithCorrectPhone.length} vendor(s) with phone 9302445887:`,
    );
    vendorsWithCorrectPhone.forEach((v) => {
      console.log(`  - ${v.email} (ID: ${v._id})`);
      console.log(`    Phone: ${v.phone}`);
      console.log(`    Phone Verified: ${v.phoneVerified}`);
      console.log(`    Created: ${v.createdAt}`);
    });

    console.log("\n2️⃣ Looking for wrong phone: 9893477356 (from old account)");
    console.log("-".repeat(60));

    const vendorsWithWrongPhone = await db
      .collection("vendors")
      .find({
        phone: wrongPhone,
      })
      .toArray();

    console.log(
      `Found ${vendorsWithWrongPhone.length} vendor(s) with phone 9893477356:`,
    );
    vendorsWithWrongPhone.forEach((v) => {
      console.log(`  - ${v.email} (ID: ${v._id})`);
      console.log(`    Phone: ${v.phone}`);
      console.log(`    Phone Verified: ${v.phoneVerified}`);
      console.log(`    Auth Provider: ${v.authProvider}`);
      console.log(`    Google ID: ${v.googleId || "none"}`);
      console.log(`    Created: ${v.createdAt}`);
    });

    console.log("\n3️⃣ Current situation for aryanetsec123@gmail.com:");
    console.log("-".repeat(60));

    const currentUser = await db.collection("vendors").findOne({
      email: "aryanetsec123@gmail.com",
    });

    if (currentUser) {
      console.log("  Email:", currentUser.email);
      console.log("  Phone in DB:", currentUser.phone);
      console.log("  ❌ EXPECTED:", "+919302445887");
      console.log("  ❌ ACTUAL:", currentUser.phone);
      console.log("  🔴 MISMATCH:", currentUser.phone !== "+919302445887");
      console.log("\n  Phone Verified:", currentUser.phoneVerified);
      console.log("  KYC Status:", currentUser.kycStatus);
      console.log("  Auth Provider:", currentUser.authProvider);
      console.log("  Created:", currentUser.createdAt);
      console.log("  Updated:", currentUser.updatedAt);
    }

    console.log("\n4️⃣ Old account aryan4meu@gmail.com:");
    console.log("-".repeat(60));

    const oldUser = await db.collection("vendors").findOne({
      email: "aryan4meu@gmail.com",
    });

    if (oldUser) {
      console.log("  Email:", oldUser.email);
      console.log("  Phone:", oldUser.phone);
      console.log("  Phone Verified:", oldUser.phoneVerified);
      console.log("  Auth Provider:", oldUser.authProvider);
      console.log("  Created:", oldUser.createdAt);
    }

    console.log("\n" + "=".repeat(60));
    console.log("🔴 CRITICAL BUG IDENTIFIED:");
    console.log("   aryanetsec123@gmail.com should have phone 9302445887");
    console.log("   but it has 9893477356 (from the old account!)");
    console.log("\n💡 POSSIBLE CAUSES:");
    console.log("   1. Phone verification endpoint saved wrong phone");
    console.log("   2. OAuth login merged data incorrectly");
    console.log("   3. Manual database edit went wrong");
    console.log("\n🔧 SOLUTION: Update the phone number to the correct one");
  } finally {
    await client.close();
  }
})();
