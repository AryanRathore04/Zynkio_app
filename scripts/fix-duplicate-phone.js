const { MongoClient, ObjectId } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    console.log("🔧 FIXING DUPLICATE PHONE NUMBER");
    console.log("=================================\n");

    const phone = "+919893477356";
    const keepUserEmail = "aryanetsec123@gmail.com"; // Current user
    const removeFromEmail = "aryan4meu@gmail.com"; // Other account

    console.log(`📌 Keeping phone ${phone} on: ${keepUserEmail}`);
    console.log(`🗑️  Removing phone from: ${removeFromEmail}\n`);

    // Get the other user
    const otherUser = await db
      .collection("vendors")
      .findOne({ email: removeFromEmail });

    if (!otherUser) {
      console.log("❌ User not found:", removeFromEmail);
      return;
    }

    console.log("Found user to update:");
    console.log(`  ID: ${otherUser._id}`);
    console.log(`  Email: ${otherUser.email}`);
    console.log(`  Current Phone: ${otherUser.phone}`);
    console.log(`  Phone Verified: ${otherUser.phoneVerified}`);

    // Remove phone from the other account
    const result = await db.collection("vendors").updateOne(
      { _id: otherUser._id },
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

    console.log("\n✅ UPDATE RESULT:");
    console.log(`  Matched: ${result.matchedCount}`);
    console.log(`  Modified: ${result.modifiedCount}`);

    // Verify the change
    const updatedUser = await db
      .collection("vendors")
      .findOne({ _id: otherUser._id });
    console.log("\n📊 VERIFIED:");
    console.log(`  Email: ${updatedUser.email}`);
    console.log(`  Phone: ${updatedUser.phone || "(removed)"}`);
    console.log(
      `  Phone Verified: ${updatedUser.phoneVerified || "(removed)"}`,
    );

    // Check current user still has phone
    const currentUser = await db
      .collection("vendors")
      .findOne({ email: keepUserEmail });
    console.log(`\n✅ Current user (${keepUserEmail}):`);
    console.log(`  Phone: ${currentUser.phone}`);
    console.log(`  Phone Verified: ${currentUser.phoneVerified}`);

    console.log(
      "\n🎉 DONE! You can now verify your phone number without the duplicate error.",
    );
  } finally {
    await client.close();
  }
})();
