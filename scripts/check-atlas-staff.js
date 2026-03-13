const mongoose = require("mongoose");

// Use the actual MongoDB URI from environment
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/cityscroll";

async function checkAndFixStaff() {
  try {
    console.log("Connecting to MongoDB Atlas...");
    await mongoose.connect(MONGODB_URI);
    console.log("✅ Connected to MongoDB\n");

    const db = mongoose.connection.db;

    // Check all staff
    console.log("👥 Checking Staff Members:");
    console.log("═".repeat(70));
    
    const staff = await db.collection("staffs").find({}).toArray();
    console.log(`Total staff members: ${staff.length}\n`);

    if (staff.length === 0) {
      console.log("⚠️  No staff members found in the database!");
      console.log("You need to add staff members through the vendor dashboard.\n");
      return;
    }

    // Check for staff with missing firstName or lastName
    const staffWithIssues = staff.filter(s => !s.firstName || !s.lastName);
    const staffWithGenderIssues = staff.filter(s => !s.gender);
    
    console.log(`Staff with name issues: ${staffWithIssues.length}`);
    console.log(`Staff with gender issues: ${staffWithGenderIssues.length}\n`);

    // Display all staff
    console.log("All Staff Members:");
    for (let i = 0; i < staff.length; i++) {
      const s = staff[i];
      const hasNameIssue = !s.firstName || !s.lastName;
      const hasGenderIssue = !s.gender;
      
      console.log(`\n${i + 1}. ID: ${s._id}`);
      console.log(`   First Name: ${s.firstName || '❌ MISSING'} ${hasNameIssue ? '⚠️' : '✅'}`);
      console.log(`   Last Name: ${s.lastName || '❌ MISSING'} ${hasNameIssue ? '⚠️' : '✅'}`);
      console.log(`   Gender: ${s.gender || '❌ MISSING'} ${hasGenderIssue ? '⚠️' : '✅'}`);
      console.log(`   Email: ${s.email || 'N/A'}`);
      console.log(`   Phone: ${s.phone || 'N/A'}`);
      console.log(`   Active: ${s.isActive}`);
      console.log(`   Vendor ID: ${s.vendorId}`);
      
      // Check if vendor exists
      const vendor = await db.collection("vendors").findOne({ _id: new mongoose.Types.ObjectId(s.vendorId) });
      if (vendor) {
        console.log(`   Vendor: ${vendor.businessName || vendor.email}`);
      } else {
        console.log(`   Vendor: ⚠️  NOT FOUND`);
      }
    }

    // Check vendors
    console.log("\n\n📍 Checking Vendors:");
    console.log("═".repeat(70));
    
    const vendors = await db.collection("vendors").find({}).toArray();
    console.log(`Total vendors: ${vendors.length}\n`);

    for (let i = 0; i < vendors.length; i++) {
      const v = vendors[i];
      const staffCount = staff.filter(s => s.vendorId.toString() === v._id.toString()).length;
      
      console.log(`${i + 1}. ${v.businessName || v.email}`);
      console.log(`   ID: ${v._id}`);
      console.log(`   Status: ${v.status}`);
      console.log(`   Staff: ${staffCount} members`);
      console.log();
    }

    // Provide recommendations
    console.log("\n💡 RECOMMENDATIONS:");
    console.log("═".repeat(70));
    
    if (staffWithIssues.length > 0) {
      console.log(`⚠️  ${staffWithIssues.length} staff members have missing names.`);
      console.log("   These staff will show as 'undefined undefined' in the app.");
      console.log("   You need to edit them through the vendor dashboard to add proper names.\n");
    }
    
    if (staffWithGenderIssues.length > 0) {
      console.log(`⚠️  ${staffWithGenderIssues.length} staff members have missing gender.`);
      console.log("   Gender filters won't work properly for these staff members.");
      console.log("   You need to edit them through the vendor dashboard to add gender.\n");
    }
    
    if (staff.length > 0 && staffWithIssues.length === 0 && staffWithGenderIssues.length === 0) {
      console.log("✅ All staff members have proper names and genders!");
      console.log("   If you're still seeing issues, the problem is in the frontend code.\n");
    }

  } catch (error) {
    console.error("❌ Error:", error);
    if (error.message && error.message.includes("authentication")) {
      console.error("\n⚠️  Database authentication failed.");
      console.error("Check your MONGODB_URI in .env.local file.");
    }
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log("\nDisconnected from MongoDB");
  }
}

checkAndFixStaff();
