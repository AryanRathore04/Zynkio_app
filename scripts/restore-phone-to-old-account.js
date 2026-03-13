const { MongoClient } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    console.log("🔄 RESTORING PHONE TO aryan4meu@gmail.com");
    console.log("=".repeat(60));

    const phone = "+919893477356";
    const email = "aryan4meu@gmail.com";

    console.log(`\nRestoring phone ${phone} to ${email}...\n`);

    const result = await db.collection("vendors").updateOne(
      { email: email },
      {
        $set: {
          phone: phone,
          phoneVerified: true,
          updatedAt: new Date(),
        },
      },
    );

    console.log(`✅ Modified: ${result.modifiedCount} document(s)`);

    // Verify
    const user = await db.collection("vendors").findOne({ email });
    console.log(`\n📊 Current Status for ${email}:`);
    console.log(`  Phone: ${user.phone}`);
    console.log(`  Phone Verified: ${user.phoneVerified}`);

    console.log("\n✅ DONE!");
  } finally {
    await client.close();
  }
})();
