const { S3Client, ListObjectsV2Command } = require("@aws-sdk/client-s3");
require("dotenv").config({ path: ".env.local" });

const vendorId = "6977a19ba5096d59f18d56a5";

const client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

(async () => {
  console.log("🔍 Checking S3 Buckets for Vendor:", vendorId);
  console.log("=".repeat(60));

  console.log("\n📦 PUBLIC BUCKET (cityscroll-public-uploads):");
  try {
    const pubResult = await client.send(
      new ListObjectsV2Command({
        Bucket: "cityscroll-public-uploads",
        Prefix: `kyc/${vendorId}/`,
      }),
    );

    const pubCount = pubResult.Contents?.length || 0;
    console.log(`   Found: ${pubCount} file(s)`);

    if (pubResult.Contents && pubResult.Contents.length > 0) {
      pubResult.Contents.forEach((f) => {
        console.log(`   ✅ ${f.Key}`);
        console.log(`      Size: ${(f.Size / 1024).toFixed(2)} KB`);
        console.log(`      Modified: ${f.LastModified?.toISOString()}`);
      });
    }
  } catch (e) {
    console.log(`   ❌ Error: ${e.message}`);
  }

  console.log("\n🔒 PRIVATE BUCKET (cityscroll-kyc-private):");
  try {
    const privResult = await client.send(
      new ListObjectsV2Command({
        Bucket: "cityscroll-kyc-private",
        Prefix: `kyc/${vendorId}/`,
      }),
    );

    const privCount = privResult.Contents?.length || 0;
    console.log(`   Found: ${privCount} file(s)`);

    if (privResult.Contents && privResult.Contents.length > 0) {
      privResult.Contents.forEach((f) => {
        console.log(`   ✅ ${f.Key}`);
        console.log(`      Size: ${(f.Size / 1024).toFixed(2)} KB`);
        console.log(`      Modified: ${f.LastModified?.toISOString()}`);
      });
    }
  } catch (e) {
    console.log(`   ❌ Error: ${e.message}`);
  }

  console.log("\n" + "=".repeat(60));
})();
