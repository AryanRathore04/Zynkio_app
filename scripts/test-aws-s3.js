// Test AWS S3 Configuration
// Run: node scripts/test-aws-s3.js

require("dotenv").config({ path: ".env.local" });

console.log("🔍 Testing AWS S3 Configuration...\n");

// Check environment variables
console.log("📋 Environment Variables:");
console.log(
  `   AWS_ACCESS_KEY_ID: ${process.env.AWS_ACCESS_KEY_ID ? "✅ Set" : "❌ Missing"}`,
);
console.log(
  `   AWS_SECRET_ACCESS_KEY: ${process.env.AWS_SECRET_ACCESS_KEY ? "✅ Set" : "❌ Missing"}`,
);
console.log(`   AWS_REGION: ${process.env.AWS_REGION || "❌ Missing"}`);
console.log(
  `   AWS_KYC_BUCKET_NAME: ${process.env.AWS_KYC_BUCKET_NAME || "❌ Missing"}`,
);
console.log(
  `   AWS_S3_BUCKET_NAME: ${process.env.AWS_S3_BUCKET_NAME || "❌ Missing"}\n`,
);

// Check if all required vars are set
const allSet =
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY &&
  process.env.AWS_REGION &&
  process.env.AWS_KYC_BUCKET_NAME &&
  process.env.AWS_S3_BUCKET_NAME;

if (!allSet) {
  console.error("❌ Missing required environment variables!");
  console.error(
    "   Please check .env.local and ensure all AWS variables are set.\n",
  );
  process.exit(1);
}

// Try to import S3 client
let S3Client, ListBucketsCommand;
try {
  const sdk = require("@aws-sdk/client-s3");
  S3Client = sdk.S3Client;
  ListBucketsCommand = sdk.ListBucketsCommand;
  console.log("✅ AWS SDK installed correctly\n");
} catch (error) {
  console.error("❌ AWS SDK not installed!");
  console.error(
    "   Run: npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner\n",
  );
  process.exit(1);
}

// Test connection
console.log("🔗 Testing AWS Connection...");

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

async function testConnection() {
  try {
    const command = new ListBucketsCommand({});
    const response = await s3Client.send(command);

    console.log("✅ Successfully connected to AWS!\n");
    console.log("📦 Your S3 Buckets:");

    const kycBucket = process.env.AWS_KYC_BUCKET_NAME;
    const mainBucket = process.env.AWS_S3_BUCKET_NAME;

    let kycFound = false;
    let mainFound = false;

    response.Buckets.forEach((bucket) => {
      const marker =
        bucket.Name === kycBucket
          ? "🔒 (KYC - Private)"
          : bucket.Name === mainBucket
            ? "🌍 (Main - Public)"
            : "";
      console.log(`   - ${bucket.Name} ${marker}`);

      if (bucket.Name === kycBucket) kycFound = true;
      if (bucket.Name === mainBucket) mainFound = true;
    });

    console.log("\n");

    // Check if configured buckets exist
    if (!kycFound) {
      console.warn(`⚠️  Warning: KYC bucket "${kycBucket}" not found!`);
      console.warn("   You need to create this bucket in AWS S3 console.");
    } else {
      console.log(`✅ KYC bucket "${kycBucket}" found!`);
    }

    if (!mainFound) {
      console.warn(`⚠️  Warning: Main bucket "${mainBucket}" not found!`);
      console.warn("   You need to create this bucket in AWS S3 console.");
    } else {
      console.log(`✅ Main bucket "${mainBucket}" found!`);
    }

    console.log("\n");

    if (kycFound && mainFound) {
      console.log("🎉 AWS S3 is configured correctly!");
      console.log("   You can now start uploading files.\n");

      console.log("📚 Next Steps:");
      console.log(
        '   1. Ensure KYC bucket has "Block all public access" enabled',
      );
      console.log("   2. Ensure Main bucket allows public read access");
      console.log("   3. Test file uploads in your application");
      console.log("   4. Check S3 console to verify uploads\n");
    } else {
      console.log("⚠️  Some buckets are missing.");
      console.log("   Please create them in AWS S3 console.");
      console.log(
        "   See: AWS_S3_KYC_SETUP.md or CLOUDINARY_TO_S3_MIGRATION.md\n",
      );
    }
  } catch (error) {
    console.error("❌ Failed to connect to AWS!");
    console.error(`   Error: ${error.message}\n`);

    if (error.name === "InvalidAccessKeyId") {
      console.error("   → Check your AWS_ACCESS_KEY_ID");
    } else if (error.name === "SignatureDoesNotMatch") {
      console.error("   → Check your AWS_SECRET_ACCESS_KEY");
    } else {
      console.error("   → Verify your AWS credentials and region");
    }

    console.error("\n   Troubleshooting:");
    console.error("   1. Verify credentials in .env.local");
    console.error("   2. Check IAM user has ListBucket permission");
    console.error("   3. Ensure region is correct\n");

    process.exit(1);
  }
}

testConnection();
