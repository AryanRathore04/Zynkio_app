// Test Cloudinary Connection and Account Status
// Run: node test-cloudinary.js

require('dotenv').config({ path: '.env.local' });
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

console.log('🔍 Testing Cloudinary Configuration...\n');

// Test 1: Check credentials
console.log('1️⃣ Credentials:');
console.log(`   Cloud Name: ${process.env.CLOUDINARY_CLOUD_NAME}`);
console.log(`   API Key: ${process.env.CLOUDINARY_API_KEY ? '✅ Set' : '❌ Missing'}`);
console.log(`   API Secret: ${process.env.CLOUDINARY_API_SECRET ? '✅ Set' : '❌ Missing'}\n`);

// Test 2: Ping API
console.log('2️⃣ Testing API Connection...');
cloudinary.api.ping()
  .then(result => {
    console.log('   ✅ API Connection Successful\n');
    console.log('   Status:', result.status);
    
    // Test 3: Get account usage
    console.log('\n3️⃣ Checking Account Status...');
    return cloudinary.api.usage();
  })
  .then(usage => {
    console.log('   ✅ Account is Active\n');
    console.log('   Plan:', usage.plan);
    console.log('   Credits Used:', usage.credits?.used || 0);
    console.log('   Storage Used:', Math.round(usage.storage.used_percent || 0) + '%');
    
    // Test 4: List recent uploads
    console.log('\n4️⃣ Recent Uploads in kyc_documents:');
    return cloudinary.api.resources({
      type: 'upload',
      prefix: 'kyc_documents',
      max_results: 5,
    });
  })
  .then(result => {
    if (result.resources.length === 0) {
      console.log('   ℹ️  No files found in kyc_documents folder\n');
    } else {
      console.log(`   Found ${result.resources.length} files:\n`);
      result.resources.forEach((file, i) => {
        console.log(`   ${i + 1}. ${file.public_id}`);
        console.log(`      URL: ${file.secure_url}`);
        console.log(`      Type: ${file.resource_type}`);
        console.log(`      Size: ${Math.round(file.bytes / 1024)}KB\n`);
      });
    }
    
    console.log('✅ All Tests Passed!\n');
    console.log('⚠️  If you still see "untrusted customer" error:');
    console.log('   1. Check your email for Cloudinary verification');
    console.log('   2. Go to https://console.cloudinary.com/settings/account');
    console.log('   3. Complete any pending verification steps');
    console.log('   4. Or contact support@cloudinary.com\n');
  })
  .catch(error => {
    console.error('❌ Error:', error.message);
    if (error.error && error.error.message) {
      console.error('   Details:', error.error.message);
    }
    console.log('\n💡 Troubleshooting:');
    console.log('   - Verify credentials in .env.local');
    console.log('   - Check if account needs verification');
    console.log('   - Contact Cloudinary support if issue persists\n');
  });
