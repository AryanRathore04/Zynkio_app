/**
 * PRE-MIGRATION CHECK SCRIPT
 *
 * Checks the current state of KYC documents for vendor: aryanetsec123@gmail.com
 * Run this BEFORE the migration to see what needs to be migrated.
 */

import { config } from "dotenv";
import { MongoClient } from "mongodb";

// Load environment variables
config({ path: ".env.local" });

const VENDOR_EMAIL = "aryanetsec123@gmail.com";

async function checkVendorKYCStatus() {
  console.log("🔍 Pre-Migration Status Check");
  console.log("==============================\n");

  let mongoClient: MongoClient | null = null;

  try {
    // Connect to MongoDB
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

    const vendorId = vendor._id.toString();
    console.log(`✅ Found vendor:\n`);
    console.log(`   ID: ${vendorId}`);
    console.log(`   Name: ${vendor.firstName || ""} ${vendor.lastName || ""}`);
    console.log(`   Email: ${vendor.email}`);
    console.log(`   Business Name: ${vendor.businessName || "N/A"}`);
    console.log(`   Phone: ${vendor.phone || "N/A"}`);
    console.log(`   Phone Verified: ${vendor.phoneVerified || false}`);
    console.log(`   KYC Status: ${vendor.kycStatus || "N/A"}`);
    console.log(
      `   KYC Submitted: ${vendor.kycSubmittedAt ? new Date(vendor.kycSubmittedAt).toISOString() : "N/A"}`,
    );
    console.log(`   Vendor Status: ${vendor.status || "N/A"}\n`);

    // Find verification record
    console.log(`🔍 Finding VendorVerification record...`);
    const verification = await verificationsCollection.findOne({
      vendorId: vendor._id,
    });

    if (!verification) {
      console.log(`❌ VendorVerification record not found\n`);
      return;
    }

    console.log(`✅ Found VendorVerification:\n`);
    console.log(`   Verification ID: ${verification._id.toString()}`);
    console.log(`   Status: ${verification.status || "N/A"}`);
    console.log(
      `   Submitted: ${verification.submittedAt ? new Date(verification.submittedAt).toISOString() : "N/A"}\n`,
    );

    // Check documents
    console.log("📄 KYC Documents Status:");
    console.log("========================\n");

    // Map to friendly names
    const docTypeNames: Record<string, string> = {
      identity_proof: "Government ID",
      business_license: "Business Registration",
      address_proof: "Bank Account Proof",
    };

    let needsMigration = 0;
    let alreadyCorrect = 0;
    let missing = 0;

    const expectedTypes = [
      "identity_proof",
      "business_license",
      "address_proof",
    ];

    for (const docType of expectedTypes) {
      const docName = docTypeNames[docType];
      const doc = verification.documents?.find((d: any) => d.type === docType);

      console.log(`${docName}:`);

      if (!doc || !doc.fileUrl) {
        console.log(`   ❌ Not uploaded\n`);
        missing++;
        continue;
      }

      console.log(`   URI: ${doc.fileUrl}`);
      console.log(`   File: ${doc.fileName || "N/A"}`);

      if (doc.fileUrl.includes("cityscroll-public-uploads")) {
        console.log(`   ⚠️  NEEDS MIGRATION (in public bucket)\n`);
        needsMigration++;
      } else if (doc.fileUrl.includes("cityscroll-kyc-private")) {
        console.log(`   ✅ Already in correct private bucket\n`);
        alreadyCorrect++;
      } else {
        console.log(`   ❓ Unknown bucket location\n`);
      }
    }

    // Summary
    console.log("\n📊 Summary:");
    console.log("===========");
    console.log(`⚠️  Needs Migration: ${needsMigration}`);
    console.log(`✅ Already Correct: ${alreadyCorrect}`);
    console.log(`❌ Missing: ${missing}`);

    if (needsMigration > 0) {
      console.log(
        `\n⚠️  Action Required: Run the migration script to fix ${needsMigration} document(s)`,
      );
      console.log(
        `   Command: npx ts-node scripts/migrate-single-vendor-kyc.ts`,
      );
    } else if (alreadyCorrect > 0 && missing === 0) {
      console.log(`\n✅ All documents are already in the correct bucket!`);
    }
  } catch (error: any) {
    console.error("\n❌ Check failed:", error.message);
    console.error(error.stack);
  } finally {
    if (mongoClient) {
      await mongoClient.close();
      console.log("\n📦 MongoDB connection closed");
    }
  }
}

// Run check
checkVendorKYCStatus()
  .then(() => {
    console.log("\n✅ Check complete");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n💥 Unhandled error:", error);
    process.exit(1);
  });
