const { MongoClient } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    console.log("Checking vendor: 6977abbc32f1752bb87e004c\n");

    const verification = await db.collection("vendorverifications").findOne({
      vendorId: "6977abbc32f1752bb87e004c",
    });

    console.log("Vendor KYC Verification:");
    console.log("Documents count:", verification?.documents?.length || 0);

    if (verification?.documents?.length > 0) {
      console.log("\nDocument details:");
      verification.documents.forEach((doc, i) => {
        console.log(`  ${i + 1}. Type: ${doc.type}`);
        console.log(`     File: ${doc.fileName}`);
        console.log(`     URL: ${doc.fileUrl?.substring(0, 60)}...`);
      });
    }

    console.log(
      "\nRequired types: identity_proof, business_license, address_proof",
    );
    const required = ["identity_proof", "business_license", "address_proof"];
    const has = required.filter((t) =>
      verification?.documents?.some((d) => d.type === t),
    );
    console.log("Has all required:", has.length === 3 ? "✅ YES" : "❌ NO");

    if (has.length < 3) {
      const missing = required.filter((t) => !has.includes(t));
      console.log("Missing:", missing.join(", "));
    }
  } finally {
    await client.close();
  }
})();
