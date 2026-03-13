const mongoose = require("mongoose");

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/cityscroll";

async function checkDatabase() {
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log("✅ Connected to MongoDB\n");

    const db = mongoose.connection.db;

    // Get all collections
    const collections = await db.listCollections().toArray();
    console.log("📊 Database Collections:");
    console.log("═".repeat(50));
    
    for (const collection of collections) {
      const count = await db.collection(collection.name).countDocuments();
      console.log(`${collection.name.padEnd(20)} → ${count} documents`);
    }

    console.log("\n📍 Checking Vendors:");
    console.log("═".repeat(50));
    const vendors = await db.collection("vendors").find({}).limit(5).toArray();
    console.log(`Total vendors: ${vendors.length}`);
    vendors.forEach((vendor, index) => {
      console.log(`\n${index + 1}. ${vendor.businessName || vendor.email}`);
      console.log(`   ID: ${vendor._id}`);
      console.log(`   Email: ${vendor.email}`);
      console.log(`   Status: ${vendor.status}`);
    });

    console.log("\n👥 Checking Staff:");
    console.log("═".repeat(50));
    const staff = await db.collection("staffs").find({}).limit(10).toArray();
    console.log(`Total staff: ${await db.collection("staffs").countDocuments()}`);
    
    if (staff.length === 0) {
      console.log("⚠️  No staff members found in database!");
    } else {
      staff.forEach((s, index) => {
        console.log(`\n${index + 1}. ${s.firstName} ${s.lastName}`);
        console.log(`   ID: ${s._id}`);
        console.log(`   Gender: ${s.gender}`);
        console.log(`   Vendor ID: ${s.vendorId}`);
        console.log(`   Active: ${s.isActive}`);
      });
    }

    console.log("\n💼 Checking Services:");
    console.log("═".repeat(50));
    const servicesCount = await db.collection("services").countDocuments();
    console.log(`Total services: ${servicesCount}`);

    console.log("\n👤 Checking Customers:");
    console.log("═".repeat(50));
    const customersCount = await db.collection("customers").countDocuments();
    console.log(`Total customers: ${customersCount}`);

    // Check users collection
    console.log("\n🔑 Checking Users Collection:");
    console.log("═".repeat(50));
    const usersCount = await db.collection("users").countDocuments();
    console.log(`Total users: ${usersCount}`);
    
    if (usersCount > 0) {
      const users = await db.collection("users").find({}).limit(5).toArray();
      users.forEach((user, index) => {
        console.log(`\n${index + 1}. ${user.email || user.firstName}`);
        console.log(`   User Type: ${user.userType}`);
        console.log(`   ID: ${user._id}`);
      });
    }

  } catch (error) {
    console.error("❌ Error:", error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("\nDisconnected from MongoDB");
  }
}

checkDatabase();
