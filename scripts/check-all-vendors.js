const mongoose = require("mongoose");

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/cityscroll";

async function checkAllVendorCollections() {
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log("✅ Connected to MongoDB\n");

    const db = mongoose.connection.db;

    // Check vendors collection
    console.log("📍 VENDORS Collection:");
    console.log("═".repeat(60));
    const vendorsCount = await db.collection("vendors").countDocuments();
    console.log(`Total: ${vendorsCount} vendors\n`);
    
    const vendors = await db.collection("vendors").find({}).toArray();
    vendors.forEach((v, i) => {
      console.log(`${i + 1}. ${v.businessName || 'No Business Name'}`);
      console.log(`   ID: ${v._id}`);
      console.log(`   Email: ${v.email}`);
      console.log(`   Status: ${v.status}`);
      console.log(`   Has Staff: ${v.hasStaff || 'unknown'}`);
      console.log();
    });

    // Check users collection for vendors
    console.log("\n👤 USERS Collection (vendors only):");
    console.log("═".repeat(60));
    const usersVendors = await db.collection("users").find({ userType: "vendor" }).toArray();
    console.log(`Total: ${usersVendors.length} vendor users\n`);
    
    if (usersVendors.length > 0) {
      usersVendors.forEach((v, i) => {
        console.log(`${i + 1}. ${v.businessName || v.email}`);
        console.log(`   ID: ${v._id}`);
        console.log(`   Email: ${v.email}`);
        console.log(`   Status: ${v.status}`);
        console.log(`   User Type: ${v.userType}`);
        console.log();
      });
    }

    // Check what staff are linked to
    console.log("\n👥 STAFF Collection - Vendor Linkage:");
    console.log("═".repeat(60));
    const staff = await db.collection("staffs").find({}).toArray();
    console.log(`Total: ${staff.length} staff members\n`);
    
    // Group staff by vendorId
    const staffByVendor = {};
    staff.forEach(s => {
      const vendorId = s.vendorId.toString();
      if (!staffByVendor[vendorId]) {
        staffByVendor[vendorId] = [];
      }
      staffByVendor[vendorId].push(s);
    });

    console.log("Staff distribution by Vendor ID:");
    for (const [vendorId, staffList] of Object.entries(staffByVendor)) {
      // Try to find vendor in both collections
      const vendor = await db.collection("vendors").findOne({ _id: new mongoose.Types.ObjectId(vendorId) });
      const userVendor = await db.collection("users").findOne({ _id: new mongoose.Types.ObjectId(vendorId) });
      
      const vendorName = vendor?.businessName || userVendor?.businessName || vendorId;
      console.log(`\n📍 ${vendorName} (${vendorId}):`);
      console.log(`   ${staffList.length} staff members`);
      staffList.forEach(s => {
        console.log(`   - ${s.firstName} ${s.lastName} (${s.gender})`);
      });
    }

  } catch (error) {
    console.error("❌ Error:", error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("\n\nDisconnected from MongoDB");
  }
}

checkAllVendorCollections();
