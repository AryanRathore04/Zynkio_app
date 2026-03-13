/**
 * Database Index Optimization Script for Vendor Analytics
 *
 * Run this script to create indexes that optimize analytics queries
 *
 * Usage:
 * node scripts/add-analytics-indexes.js
 */

const { MongoClient } = require("mongodb");

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/cityscroll";

async function createAnalyticsIndexes() {
  const client = new MongoClient(MONGODB_URI);

  try {
    console.log("🔗 Connecting to MongoDB...");
    await client.connect();
    const db = client.db();

    console.log("📊 Creating analytics indexes...");

    // Bookings indexes for analytics queries
    const bookingsCollection = db.collection("bookings");

    await bookingsCollection.createIndex(
      { vendorId: 1, createdAt: -1 },
      { name: "vendorId_createdAt_analytics" },
    );
    console.log("✅ Created index: bookings.vendorId_createdAt");

    await bookingsCollection.createIndex(
      { vendorId: 1, status: 1, createdAt: -1 },
      { name: "vendorId_status_createdAt_analytics" },
    );
    console.log("✅ Created index: bookings.vendorId_status_createdAt");

    await bookingsCollection.createIndex(
      { vendorId: 1, serviceId: 1 },
      { name: "vendorId_serviceId_analytics" },
    );
    console.log("✅ Created index: bookings.vendorId_serviceId");

    await bookingsCollection.createIndex(
      { vendorId: 1, customerId: 1 },
      { name: "vendorId_customerId_analytics" },
    );
    console.log("✅ Created index: bookings.vendorId_customerId");

    await bookingsCollection.createIndex(
      { vendorId: 1, datetime: 1 },
      { name: "vendorId_datetime_analytics" },
    );
    console.log("✅ Created index: bookings.vendorId_datetime");

    // Reviews indexes for analytics queries
    const reviewsCollection = db.collection("reviews");

    await reviewsCollection.createIndex(
      { vendorId: 1, status: 1, createdAt: -1 },
      { name: "vendorId_status_createdAt_analytics" },
    );
    console.log("✅ Created index: reviews.vendorId_status_createdAt");

    await reviewsCollection.createIndex(
      { vendorId: 1, rating: 1 },
      { name: "vendorId_rating_analytics" },
    );
    console.log("✅ Created index: reviews.vendorId_rating");

    console.log("\n🎉 All analytics indexes created successfully!");
    console.log("\n📋 Summary:");
    console.log("   - 5 indexes on bookings collection");
    console.log("   - 2 indexes on reviews collection");
    console.log(
      "\n💡 These indexes will significantly improve analytics query performance.",
    );
  } catch (error) {
    console.error("❌ Error creating indexes:", error);
    process.exit(1);
  } finally {
    await client.close();
    console.log("\n🔌 MongoDB connection closed");
  }
}

// Run the script
createAnalyticsIndexes();
