/**
 * ONE-TIME MIGRATION SCRIPT
 *
 * Migrates KYC documents for vendor: aryanetsec123@gmail.com
 * FROM: cityscroll-public-uploads/kyc/{vendorId}/...
 * TO:   cityscroll-kyc-private/kyc/{vendorId}/...
 *
 * Usage:
 *   DRY_RUN=true ts-node scripts/migrate-single-vendor-kyc.ts  (test mode)
 *   ts-node scripts/migrate-single-vendor-kyc.ts               (actual migration)
 */

import {
  S3Client,
  CopyObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { config } from "dotenv";
import { MongoClient, ObjectId } from "mongodb";

// Load environment variables
config({ path: ".env.local" });

// Configuration
const VENDOR_EMAIL = "aryanetsec123@gmail.com";
const SOURCE_BUCKET = "cityscroll-public-uploads";
const DESTINATION_BUCKET = "cityscroll-kyc-private";
const DRY_RUN = process.env.DRY_RUN === "true";

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

interface MigrationResult {
  vendorId: string;
  email: string;
  documentType: string;
  sourceUri: string;
  destinationUri: string;
  sourceKey: string;
  destinationKey: string;
  status: "success" | "skipped" | "failed";
  reason?: string;
}

interface VendorVerification {
  _id: ObjectId;
  vendorId: ObjectId;
  documents?: Array<{
    type: string;
    fileName: string;
    fileUrl: string;
    uploadedAt: Date;
    verified: boolean;
  }>;
  status?: string;
}

/**
 * Parse S3 URI to extract bucket and key
 */
function parseS3Uri(uri: string): { bucket: string; key: string } | null {
  const match = uri.match(/^s3:\/\/([^\/]+)\/(.+)$/);
  if (!match) return null;
  return { bucket: match[1], key: match[2] };
}

/**
 * Check if object exists in S3
 */
async function objectExists(bucket: string, key: string): Promise<boolean> {
  try {
    await s3Client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );
    return true;
  } catch (error: any) {
    if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
      return false;
    }
    throw error;
  }
}

/**
 * Copy S3 object from source to destination with encryption
 */
async function copyS3Object(
  sourceKey: string,
  destinationKey: string,
): Promise<void> {
  const copySource = `${SOURCE_BUCKET}/${sourceKey}`;

  await s3Client.send(
    new CopyObjectCommand({
      Bucket: DESTINATION_BUCKET,
      Key: destinationKey,
      CopySource: copySource,
      ServerSideEncryption: "AES256",
      MetadataDirective: "COPY",
    }),
  );

  console.log(
    `✅ Copied: ${sourceKey} → ${DESTINATION_BUCKET}/${destinationKey}`,
  );
}

/**
 * Delete S3 object
 */
async function deleteS3Object(bucket: string, key: string): Promise<void> {
  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  console.log(`🗑️  Deleted source: ${bucket}/${key}`);
}

/**
 * Migrate a single KYC document
 */
async function migrateDocument(
  vendorId: string,
  email: string,
  documentType: string,
  s3Uri: string,
): Promise<MigrationResult> {
  const result: MigrationResult = {
    vendorId,
    email,
    documentType,
    sourceUri: s3Uri,
    destinationUri: s3Uri,
    sourceKey: "",
    destinationKey: "",
    status: "failed",
  };

  try {
    // Parse S3 URI
    const parsed = parseS3Uri(s3Uri);
    if (!parsed) {
      result.reason = "Invalid S3 URI format";
      console.error(`❌ ${documentType}: Invalid S3 URI format: ${s3Uri}`);
      return result;
    }

    result.sourceKey = parsed.key;

    // Check if already in correct bucket
    if (parsed.bucket === DESTINATION_BUCKET) {
      result.status = "skipped";
      result.reason = "Already in correct bucket";
      result.destinationUri = s3Uri;
      result.destinationKey = parsed.key;
      console.log(`⏭️  ${documentType}: Already in correct bucket`);
      return result;
    }

    // Check if source is in public bucket
    if (parsed.bucket !== SOURCE_BUCKET) {
      result.status = "skipped";
      result.reason = `Not in source bucket (found: ${parsed.bucket})`;
      console.log(
        `⏭️  ${documentType}: Not in source bucket: ${parsed.bucket}`,
      );
      return result;
    }

    // Verify source exists
    const sourceExists = await objectExists(SOURCE_BUCKET, parsed.key);
    if (!sourceExists) {
      result.reason = "Source file not found in S3";
      console.error(
        `❌ ${documentType}: Source not found: ${SOURCE_BUCKET}/${parsed.key}`,
      );
      return result;
    }

    // Use same key structure
    const destinationKey = parsed.key;
    result.destinationKey = destinationKey;
    result.destinationUri = `s3://${DESTINATION_BUCKET}/${destinationKey}`;

    // Check if destination already exists (safety check)
    const destExists = await objectExists(DESTINATION_BUCKET, destinationKey);
    if (destExists) {
      result.status = "skipped";
      result.reason = "Destination file already exists";
      result.destinationUri = `s3://${DESTINATION_BUCKET}/${destinationKey}`;
      console.log(
        `⏭️  ${documentType}: Destination already exists, skipping copy`,
      );

      // Still delete source if in dry run mode we would
      if (!DRY_RUN) {
        await deleteS3Object(SOURCE_BUCKET, parsed.key);
      } else {
        console.log(`[DRY RUN] Would delete: ${SOURCE_BUCKET}/${parsed.key}`);
      }

      return result;
    }

    // Perform migration
    if (DRY_RUN) {
      console.log(`[DRY RUN] Would copy: ${SOURCE_BUCKET}/${parsed.key}`);
      console.log(
        `[DRY RUN]         to: ${DESTINATION_BUCKET}/${destinationKey}`,
      );
      console.log(`[DRY RUN] Would delete: ${SOURCE_BUCKET}/${parsed.key}`);
      console.log(
        `[DRY RUN] Would update DB with: s3://${DESTINATION_BUCKET}/${destinationKey}`,
      );
    } else {
      // Copy to destination
      await copyS3Object(parsed.key, destinationKey);

      // Delete source
      await deleteS3Object(SOURCE_BUCKET, parsed.key);
    }

    result.status = "success";
    result.destinationUri = `s3://${DESTINATION_BUCKET}/${destinationKey}`;
    console.log(`✅ ${documentType}: Migration complete`);

    return result;
  } catch (error: any) {
    result.reason = error.message;
    console.error(`❌ ${documentType}: Migration failed:`, error.message);
    return result;
  }
}

/**
 * Main migration function
 */
async function migrateVendorKYC() {
  console.log("🚀 Starting KYC Migration Script");
  console.log("=================================");
  console.log(`Mode: ${DRY_RUN ? "DRY RUN (no changes)" : "LIVE MIGRATION"}`);
  console.log(`Vendor Email: ${VENDOR_EMAIL}`);
  console.log(`Source Bucket: ${SOURCE_BUCKET}`);
  console.log(`Destination Bucket: ${DESTINATION_BUCKET}`);
  console.log("=================================\n");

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
      throw new Error(`Vendor not found with email: ${VENDOR_EMAIL}`);
    }

    const vendorId = vendor._id.toString();
    console.log(`✅ Found vendor: ${vendorId}`);
    console.log(`   Name: ${vendor.firstName || ""} ${vendor.lastName || ""}`);
    console.log(`   Business: ${vendor.businessName || "N/A"}`);
    console.log(`   KYC Status: ${vendor.kycStatus || "N/A"}\n`);

    // Find verification record
    console.log(`🔍 Finding VendorVerification record...`);
    const verification = (await verificationsCollection.findOne({
      vendorId: vendor._id,
    })) as VendorVerification | null;

    if (!verification) {
      throw new Error(
        `VendorVerification record not found for vendor: ${vendorId}`,
      );
    }

    console.log(`✅ Found VendorVerification record`);
    console.log(`   Status: ${verification.status || "N/A"}\n`);

    // Migrate documents
    const results: MigrationResult[] = [];

    const docTypeMapping: Record<string, string> = {
      identity_proof: "Government ID",
      business_license: "Business Registration",
      address_proof: "Bank Account Proof",
    };

    console.log("📄 Migrating KYC Documents");
    console.log("==========================\n");

    const documents = verification.documents || [];

    if (documents.length === 0) {
      console.log("⚠️  No documents found in VendorVerification record\n");
    }

    for (const doc of documents) {
      const docName = docTypeMapping[doc.type] || doc.type;
      const s3Uri = doc.fileUrl;

      if (!s3Uri) {
        console.log(`⏭️  ${docName}: No fileUrl, skipping\n`);
        continue;
      }

      console.log(`📄 Processing: ${docName} (${doc.type})`);
      console.log(`   Current URI: ${s3Uri}`);

      const result = await migrateDocument(
        vendorId,
        VENDOR_EMAIL,
        docName,
        s3Uri,
      );

      results.push(result);

      // Update database if migration successful
      if (result.status === "success" && result.destinationUri !== s3Uri) {
        if (DRY_RUN) {
          console.log(
            `[DRY RUN] Would update document fileUrl to: ${result.destinationUri}`,
          );
        } else {
          // Update the specific document in the array
          await verificationsCollection.updateOne(
            {
              _id: verification._id,
              "documents.type": doc.type,
            },
            {
              $set: {
                "documents.$.fileUrl": result.destinationUri,
              },
            },
          );
          console.log(`💾 Updated database: ${doc.type} fileUrl`);
        }
      }

      console.log(); // Empty line for readability
    }

    // Summary
    console.log("\n📊 Migration Summary");
    console.log("===================");

    const successful = results.filter((r) => r.status === "success").length;
    const skipped = results.filter((r) => r.status === "skipped").length;
    const failed = results.filter((r) => r.status === "failed").length;

    console.log(`✅ Successful: ${successful}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`📋 Total: ${results.length}\n`);

    // Detailed results
    if (results.length > 0) {
      console.log("Detailed Results:");
      console.log("================");
      results.forEach((r) => {
        console.log(`\n${r.documentType}:`);
        console.log(`  Status: ${r.status}`);
        if (r.reason) {
          console.log(`  Reason: ${r.reason}`);
        }
        if (r.status === "success") {
          console.log(`  From: ${r.sourceUri}`);
          console.log(`  To: ${r.destinationUri}`);
        }
      });
    }

    console.log("\n✅ Migration script completed successfully!");

    if (DRY_RUN) {
      console.log("\n⚠️  This was a DRY RUN - no actual changes were made");
      console.log("Run without DRY_RUN=true to perform actual migration");
    }
  } catch (error: any) {
    console.error("\n❌ Migration failed:", error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    if (mongoClient) {
      await mongoClient.close();
      console.log("\n📦 MongoDB connection closed");
    }
  }
}

// Run migration
migrateVendorKYC()
  .then(() => {
    console.log("\n🎉 Script finished");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n💥 Unhandled error:", error);
    process.exit(1);
  });
