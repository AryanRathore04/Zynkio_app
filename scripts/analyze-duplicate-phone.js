const { MongoClient, ObjectId } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    console.log("🔍 DUPLICATE PHONE NUMBER ISSUE");
    console.log("================================\n");

    const phone = "+919893477356";
    const currentUserEmail = "aryanetsec123@gmail.com";
    const otherUserEmail = "aryan4meu@gmail.com";

    console.log("Phone in question:", phone);
    console.log("Current user:", currentUserEmail);
    console.log("Other user:", otherUserEmail);

    // Get both vendors
    const currentUser = await db
      .collection("vendors")
      .findOne({ email: currentUserEmail });
    const otherUser = await db
      .collection("vendors")
      .findOne({ email: otherUserEmail });

    console.log("\n📊 CURRENT SITUATION:");
    console.log(`\n1. ${currentUserEmail}`);
    console.log(`   ID: ${currentUser._id}`);
    console.log(`   Phone: ${currentUser.phone}`);
    console.log(`   Phone Verified: ${currentUser.phoneVerified}`);
    console.log(`   Created: ${currentUser.createdAt}`);

    console.log(`\n2. ${otherUserEmail}`);
    console.log(`   ID: ${otherUser._id}`);
    console.log(`   Phone: ${otherUser.phone}`);
    console.log(`   Phone Verified: ${otherUser.phoneVerified}`);
    console.log(`   Created: ${otherUser.createdAt}`);

    console.log("\n⚠️  PROBLEM: Both accounts have the same phone number!");
    console.log("\n🔧 SOLUTION OPTIONS:");
    console.log("   A. Remove phone from aryan4meu@gmail.com (older account)");
    console.log(
      "   B. Remove phone from aryanetsec123@gmail.com (current account)",
    );
    console.log(
      "   C. Keep both (not recommended - violates unique constraint)",
    );

    console.log("\n❓ Which account should keep this phone number?");
    console.log(
      "   Recommendation: Keep it on aryanetsec123@gmail.com (the one you are using)",
    );

    // Show command to fix
    console.log("\n📝 To fix this, run:");
    console.log("   node scripts/fix-duplicate-phone.js");
  } finally {
    await client.close();
  }
})();
