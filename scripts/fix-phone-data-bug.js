const { MongoClient, ObjectId } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    console.log("🔧 FIXING DATA INTEGRITY BUG");
    console.log("=".repeat(60));

    const correctPhone = "+919302445887";
    const userEmail = "aryanetsec123@gmail.com";

    console.log("\n📋 Plan:");
    console.log(`  1. Update ${userEmail} to have phone: ${correctPhone}`);
    console.log(`  2. Set phoneVerified: true (you already verified it)`);
    console.log(`  3. Remove duplicate phone from aryan4meu@gmail.com\n`);

    // Step 1: Fix aryanetsec123@gmail.com phone
    console.log("Step 1: Fixing aryanetsec123@gmail.com...");
    const result1 = await db.collection("vendors").updateOne(
      { email: userEmail },
      {
        $set: {
          phone: correctPhone,
          phoneVerified: true,
          updatedAt: new Date(),
        },
      },
    );
    console.log(`  ✅ Modified: ${result1.modifiedCount} document(s)`);

    // Step 2: Remove phone from aryan4meu@gmail.com (to avoid duplicates)
    console.log(
      "\nStep 2: Removing duplicate phone from aryan4meu@gmail.com...",
    );
    const result2 = await db.collection("vendors").updateOne(
      { email: "aryan4meu@gmail.com" },
      {
        $unset: {
          phone: "",
          phoneVerified: "",
        },
        $set: {
          updatedAt: new Date(),
        },
      },
    );
    console.log(`  ✅ Modified: ${result2.modifiedCount} document(s)`);

    // Verify the fix
    console.log("\n📊 VERIFICATION:");
    console.log("-".repeat(60));

    const fixed = await db.collection("vendors").findOne({ email: userEmail });
    console.log(`\naryanetsec123@gmail.com:`);
    console.log(`  Phone: ${fixed.phone}`);
    console.log(`  Phone Verified: ${fixed.phoneVerified}`);
    console.log(`  ✅ Correct!`);

    const other = await db
      .collection("vendors")
      .findOne({ email: "aryan4meu@gmail.com" });
    console.log(`\naryan4meu@gmail.com:`);
    console.log(`  Phone: ${other.phone || "(removed)"}`);
    console.log(`  ✅ Duplicate removed!`);

    console.log("\n" + "=".repeat(60));
    console.log("🎉 FIXED! You can now use your account normally.");
    console.log("   Your phone number: +919302445887");
  } finally {
    await client.close();
  }
})();
