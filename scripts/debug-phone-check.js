const { MongoClient } = require("mongodb");
require("dotenv").config({ path: ".env.local" });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    await client.connect();
    const db = client.db("cityscroll");

    const phone = "+919893477356";
    console.log("Checking phone:", phone);
    console.log("\n=== ADMINS ===");
    const admins = await db.collection("admins").find({ phone }).toArray();
    console.log("Found:", admins.length);
    admins.forEach((a) =>
      console.log(`  ID: ${a._id}, Email: ${a.email}, Phone: ${a.phone}`),
    );

    console.log("\n=== VENDORS ===");
    const vendors = await db.collection("vendors").find({ phone }).toArray();
    console.log("Found:", vendors.length);
    vendors.forEach((v) =>
      console.log(
        `  ID: ${v._id}, Email: ${v.email}, Phone: ${v.phone}, GoogleId: ${v.googleId || "none"}`,
      ),
    );

    console.log("\n=== CUSTOMERS ===");
    const customers = await db
      .collection("customers")
      .find({ phone })
      .toArray();
    console.log("Found:", customers.length);
    customers.forEach((c) =>
      console.log(`  ID: ${c._id}, Email: ${c.email}, Phone: ${c.phone}`),
    );

    // Check the user from the screenshot (aryanetsec123@gmail.com)
    console.log("\n=== USER: aryanetsec123@gmail.com ===");
    const user = await db
      .collection("vendors")
      .findOne({ email: "aryanetsec123@gmail.com" });
    if (user) {
      console.log("User ID:", user._id);
      console.log("Email:", user.email);
      console.log("Phone:", user.phone);
      console.log("Phone Verified:", user.phoneVerified);
      console.log("Google ID:", user.googleId || "none");
      console.log("Auth Provider:", user.authProvider);
    } else {
      console.log("User not found");
    }
  } finally {
    await client.close();
  }
})();
