/**
 * Reset Vendor KYC Status
 *
 * This script resets the KYC status for vendor aryanetsec123@gmail.com
 * so they can re-upload their KYC documents.
 *
 * What it does:
 * 1. Sets kycStatus back to "not_started"
 * 2. Clears kycSubmittedAt timestamp
 * 3. Keeps phoneVerified = true (so they can still access KYC upload)
 * 4. Keeps VendorVerification record but clears documents array
 */

import { config } from "dotenv";
import { MongoClient, ObjectId } from "mongodb";

config({ path: ".env.local" });

const VENDOR_EMAIL = "aryanetsec123@gmail.com";

async function resetVendorKYC() {
  console.log("🔄 Resetting Vendor KYC Status");
  console.log("==============================\n");

  let mongoClient: MongoClient | null = null;

  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error("MONGODB_URI not configured");
    }

    console.log("📦 Connecting to MongoDB...");
    mongoClient = new MongoClient(mongoUri);
    await mongoClient.connect();
    console.log("✅ Connected to MongoDB\n");

    const db = mongoClient.db();
    const vendorsCollection = db.collection("vendors");
    const verificationsCollection = db.collection("vendorverifications");

    // Find vendor
    console.log(`🔍 Finding vendor: ${VENDOR_EMAIL}`);
    const vendor = await vendorsCollection.findOne({ email: VENDOR_EMAIL });

    if (!vendor) {
      console.log(`❌ Vendor not found with email: ${VENDOR_EMAIL}`);
      return;
    }

    console.log(`✅ Found vendor: ${vendor._id.toString()}\n`);

    // Update vendor record
    console.log("📝 Updating Vendor record:");
    const vendorUpdate = await vendorsCollection.updateOne(
      { _id: vendor._id },
      {
        $set: {
          kycStatus: "not_started",
        },
        $unset: {
          kycSubmittedAt: "",
        },
      },
    );

    if (vendorUpdate.modifiedCount > 0) {
      console.log("   ✅ Vendor.kycStatus set to 'not_started'");
      console.log("   ✅ Vendor.kycSubmittedAt cleared");
    } else {
      console.log("   ℹ️  No changes needed to Vendor record");
    }

    // Update VendorVerification record
    console.log("\n📝 Updating VendorVerification record:");
    const verification = await verificationsCollection.findOne({
      vendorId: vendor._id,
    });

    if (verification) {
      const verificationUpdate = await verificationsCollection.updateOne(
        { _id: verification._id },
        {
          $set: {
            documents: [],
            status: "pending",
          },
          $unset: {
            submittedAt: "",
          },
        },
      );

      if (verificationUpdate.modifiedCount > 0) {
        console.log("   ✅ Documents array cleared");
        console.log("   ✅ Status reset to 'pending'");
        console.log("   ✅ submittedAt cleared");
      } else {
        console.log("   ℹ️  No changes needed to VendorVerification record");
      }
    } else {
      console.log(
        "   ℹ️  No VendorVerification record found (will be created on upload)",
      );
    }

    // Show current status
    const updatedVendor = await vendorsCollection.findOne({ _id: vendor._id });

    if (updatedVendor) {
      console.log("\n✅ Reset Complete!");
      console.log("==================");
      console.log(`📊 Current Status:`);
      console.log(`   Email: ${updatedVendor.email}`);
      console.log(
        `   Phone Verified: ${updatedVendor.phoneVerified ? "✅ Yes" : "❌ No"}`,
      );
      console.log(`   KYC Status: ${updatedVendor.kycStatus}`);
      console.log(`   Vendor Status: ${updatedVendor.status}`);

      console.log("\n✅ Vendor can now:");
      console.log("   1. Go to /vendor/kyc-upload");
      console.log("   2. Upload KYC documents");
      console.log("   3. Documents will be saved to cityscroll-kyc-private");
      console.log("   4. Database will be properly updated\n");
    }
  } catch (error: any) {
    console.error("\n❌ Reset failed:", error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    if (mongoClient) {
      await mongoClient.close();
      console.log("📦 MongoDB connection closed\n");
    }
  }
}

resetVendorKYC()
  .then(() => {
    console.log("✅ Script completed successfully");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n💥 Unhandled error:", error);
    process.exit(1);
  });
