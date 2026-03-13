// Script to manually create VendorVerification record for existing vendor
// who uploaded KYC documents but record wasn't created due to schema validation issue

const mongoose = require('mongoose');

// MongoDB connection string
const MONGODB_URI = "mongodb+srv://zerbade:cityscroll@cityscrolldb.mg9wqas.mongodb.net/cityscroll?retryWrites=true&w=majority&appName=cityscrolldb";

// Vendor email to fix
const VENDOR_EMAIL = "aryanetsec@gmail.com";

// Cloudinary URLs for the documents (get these from Cloudinary dashboard)
// Replace these with the actual URLs from your Cloudinary account
const KYC_DOCUMENTS = {
  governmentId: "YOUR_GOVERNMENT_ID_URL_FROM_CLOUDINARY",
  businessProof: "YOUR_BUSINESS_PROOF_URL_FROM_CLOUDINARY",
  bankProof: "YOUR_BANK_PROOF_URL_FROM_CLOUDINARY"
};

async function fixVendorKYC() {
  try {
    console.log("🔵 Connecting to MongoDB...");
    await mongoose.connect(MONGODB_URI);
    console.log("🟢 Connected to MongoDB");

    // Import models
    const User = require('../models/User').default;
    const VendorVerification = require('../models/VendorVerification').default;

    // Find the vendor
    console.log(`🔵 Finding vendor with email: ${VENDOR_EMAIL}...`);
    const vendor = await User.findOne({ 
      email: VENDOR_EMAIL.toLowerCase(),
      userType: 'vendor'
    });

    if (!vendor) {
      console.error("🔴 Vendor not found!");
      process.exit(1);
    }

    console.log("🟢 Vendor found:", {
      id: vendor._id.toString(),
      email: vendor.email,
      name: `${vendor.firstName} ${vendor.lastName}`,
      businessName: vendor.businessName || "N/A",
      businessType: vendor.businessType || "N/A",
    });

    // Check if VendorVerification already exists
    console.log("🔵 Checking for existing VendorVerification record...");
    const existingVerification = await VendorVerification.findOne({ 
      vendorId: vendor._id 
    });

    if (existingVerification) {
      console.log("⚠️ VendorVerification record already exists!");
      console.log("Documents:", existingVerification.documents.map(d => ({
        type: d.type,
        url: d.url,
        status: d.status
      })));
      
      console.log("\n💡 If you want to update the documents, delete the existing record first:");
      console.log(`   db.vendorverifications.deleteOne({ vendorId: ObjectId("${vendor._id.toString()}") })`);
      process.exit(0);
    }

    // Create documents array
    const documents = [
      {
        type: "government_id",
        url: KYC_DOCUMENTS.governmentId,
        status: "pending",
        uploadedAt: new Date(),
      },
      {
        type: "business_registration",
        url: KYC_DOCUMENTS.businessProof,
        status: "pending",
        uploadedAt: new Date(),
      },
      {
        type: "bank_details",
        url: KYC_DOCUMENTS.bankProof,
        status: "pending",
        uploadedAt: new Date(),
      },
    ].filter(doc => doc.url && doc.url !== "YOUR_GOVERNMENT_ID_URL_FROM_CLOUDINARY");

    if (documents.length === 0) {
      console.error("🔴 No valid Cloudinary URLs provided!");
      console.error("   Please edit this script and replace the placeholder URLs with actual Cloudinary URLs");
      process.exit(1);
    }

    // Create VendorVerification record
    console.log("🔵 Creating VendorVerification record...");
    const verification = new VendorVerification({
      vendorId: vendor._id,
      businessName: vendor.businessName || "N/A",
      businessType: vendor.businessType || "N/A",
      businessAddress: {
        street: vendor.businessAddress || "N/A",
        city: vendor.city || "N/A",
        state: "N/A",
        zipCode: "N/A",
        country: "US",
      },
      contactPerson: {
        name: `${vendor.firstName} ${vendor.lastName}`,
        title: "Owner",
        phone: vendor.phone || "N/A",
        email: vendor.email.toLowerCase(),
      },
      documents,
      status: "pending",
      submittedAt: new Date(),
    });

    await verification.save();
    console.log("🟢 VendorVerification record created successfully!");
    console.log({
      verificationId: verification._id.toString(),
      vendorId: vendor._id.toString(),
      documentsCount: documents.length,
      documentTypes: documents.map(d => d.type),
    });

    // Update vendor's KYC status
    console.log("🔵 Updating vendor's KYC status...");
    vendor.kycStatus = "pending";
    await vendor.save();
    console.log("🟢 Vendor KYC status updated to 'pending'");

    console.log("\n✅ Fix completed! The vendor should now see their KYC documents in the admin dashboard.");

  } catch (error) {
    console.error("🔴 Error:", error.message);
    console.error(error);
  } finally {
    await mongoose.disconnect();
    console.log("🔵 Disconnected from MongoDB");
  }
}

// Run the script
fixVendorKYC();
