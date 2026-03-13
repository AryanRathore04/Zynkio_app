const { MongoClient, ObjectId } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    const vendorIdStr = "6977abbc32f1752bb87e004c";
    console.log("Checking vendor:", vendorIdStr);

    // Try as string
    let verification = await db.collection("vendorverifications").findOne({
      vendorId: vendorIdStr,
    });

    console.log(
      "\n1. Search by string vendorId:",
      verification ? "✅ Found" : "❌ Not found",
    );

    // Try as ObjectId
    verification = await db.collection("vendorverifications").findOne({
      vendorId: new ObjectId(vendorIdStr),
    });

    console.log(
      "2. Search by ObjectId vendorId:",
      verification ? "✅ Found" : "❌ Not found",
    );

    // List all records to see what's there
    const allRecords = await db
      .collection("vendorverifications")
      .find({})
      .toArray();
    console.log("\n📊 Total VendorVerification records:", allRecords.length);

    if (allRecords.length > 0) {
      console.log("\nAll records:");
      allRecords.forEach((record, i) => {
        console.log(
          `\n${i + 1}. VendorID: ${record.vendorId} (type: ${typeof record.vendorId})`,
        );
        console.log(`   Documents: ${record.documents?.length || 0}`);
        console.log(`   Status: ${record.status}`);
        if (record.documents?.length > 0) {
          console.log(
            `   Doc types: ${record.documents.map((d) => d.type).join(", ")}`,
          );
        }
      });
    }
  } finally {
    await client.close();
  }
})();
