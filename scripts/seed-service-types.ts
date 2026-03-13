/**
 * SEED SERVICE TYPES SCRIPT
 *
 * Randomly assigns serviceType to all approved vendors and their services
 * that don't already have a serviceType set.
 *
 * Vendor distribution:
 *   - 30% in_store
 *   - 30% home
 *   - 40% both
 *
 * Service distribution (matches vendor or random):
 *   - 30% instore
 *   - 30% home
 *   - 40% both
 *
 * Safe to run multiple times — only updates records without a serviceType.
 *
 * Usage:
 *   npx ts-node --compiler-options "{\"module\":\"commonjs\"}" scripts/seed-service-types.ts
 *
 * Dry run (preview changes without writing):
 *   set DRY_RUN=true && npx ts-node --compiler-options "{\"module\":\"commonjs\"}" scripts/seed-service-types.ts
 */

import { config } from "dotenv";
import { MongoClient } from "mongodb";

// Load environment variables
config({ path: ".env.local" });

const DRY_RUN = process.env.DRY_RUN === "true";

type ServiceType = "home" | "in_store" | "both";
type SvcServiceType = "home" | "instore" | "both";

/**
 * Weighted random selection for vendors.
 * 30% in_store, 30% home, 40% both
 */
function getRandomServiceType(): ServiceType {
  const rand = Math.random();
  if (rand < 0.3) return "in_store";
  if (rand < 0.6) return "home";
  return "both";
}

/**
 * Weighted random selection for services.
 * 30% instore, 30% home, 40% both
 */
function getRandomSvcServiceType(): SvcServiceType {
  const rand = Math.random();
  if (rand < 0.3) return "instore";
  if (rand < 0.6) return "home";
  return "both";
}

async function seedServiceTypes() {
  console.log("========================================");
  console.log("  Vendor Service Type Seeding Script");
  console.log("========================================\n");

  if (DRY_RUN) {
    console.log("[DRY RUN] No changes will be written to the database.\n");
  }

  let client: MongoClient | null = null;

  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error(
        "MONGODB_URI not configured. Ensure .env.local has MONGODB_URI set."
      );
    }

    console.log("Connecting to MongoDB...");
    client = new MongoClient(mongoUri);
    await client.connect();
    console.log("Connected.\n");

    const db = client.db();
    const vendorsCollection = db.collection("vendors");

    // Find all approved vendors that don't have serviceType set (or it's null)
    const vendorsToUpdate = await vendorsCollection
      .find({
        status: "approved",
        $or: [
          { serviceType: { $exists: false } },
          { serviceType: null },
          { serviceType: "" },
        ],
      })
      .project({ _id: 1, businessName: 1 })
      .toArray();

    console.log(
      `Found ${vendorsToUpdate.length} approved vendors without serviceType.\n`
    );

    if (vendorsToUpdate.length === 0) {
      console.log("Nothing to update. All vendors already have a serviceType.");
      return;
    }

    // Prepare bulk operations
    const bulkOps: any[] = [];
    const summary: Record<ServiceType, number> = {
      home: 0,
      in_store: 0,
      both: 0,
    };

    for (const vendor of vendorsToUpdate) {
      const serviceType = getRandomServiceType();
      summary[serviceType]++;

      if (DRY_RUN) {
        console.log(
          `  [DRY RUN] ${vendor.businessName || vendor._id} -> ${serviceType}`
        );
      }

      bulkOps.push({
        updateOne: {
          filter: { _id: vendor._id },
          update: { $set: { serviceType } },
        },
      });
    }

    console.log("\nDistribution:");
    console.log(`  in_store : ${summary.in_store} vendors`);
    console.log(`  both     : ${summary.both} vendors`);
    console.log(`  home     : ${summary.home} vendors`);
    console.log(`  total    : ${vendorsToUpdate.length} vendors\n`);

    if (!DRY_RUN) {
      console.log("Writing to database...");
      const result = await vendorsCollection.bulkWrite(bulkOps);
      console.log(`Updated ${result.modifiedCount} vendors successfully.`);
    } else {
      console.log("[DRY RUN] Skipped database writes.");
    }

    // Show final state
    if (!DRY_RUN) {
      const finalCounts = await vendorsCollection
        .aggregate([
          { $match: { status: "approved" } },
          { $group: { _id: "$serviceType", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray();

      console.log("\nFinal vendor database state (all approved vendors):");
      for (const row of finalCounts) {
        console.log(`  ${row._id || "(unset)"} : ${row.count} vendors`);
      }
    }

    // --- Seed Services ---
    console.log("\n--- Seeding Services ---\n");
    const servicesCollection = db.collection("services");

    const servicesToUpdate = await servicesCollection
      .find({
        $or: [
          { serviceType: { $exists: false } },
          { serviceType: null },
          { serviceType: "" },
        ],
      })
      .project({ _id: 1, name: 1 })
      .toArray();

    console.log(
      `Found ${servicesToUpdate.length} services without serviceType.\n`
    );

    if (servicesToUpdate.length > 0) {
      const svcBulkOps: any[] = [];
      const svcSummary: Record<SvcServiceType, number> = {
        home: 0,
        instore: 0,
        both: 0,
      };

      for (const svc of servicesToUpdate) {
        const serviceType = getRandomSvcServiceType();
        svcSummary[serviceType]++;
        const homeServiceAvailable = serviceType === "home" || serviceType === "both";

        if (DRY_RUN) {
          console.log(
            `  [DRY RUN] ${svc.name || svc._id} -> ${serviceType}`
          );
        }

        svcBulkOps.push({
          updateOne: {
            filter: { _id: svc._id },
            update: { $set: { serviceType, homeServiceAvailable } },
          },
        });
      }

      console.log("\nService Distribution:");
      console.log(`  instore : ${svcSummary.instore} services`);
      console.log(`  home    : ${svcSummary.home} services`);
      console.log(`  both    : ${svcSummary.both} services`);
      console.log(`  total   : ${servicesToUpdate.length} services\n`);

      if (!DRY_RUN) {
        console.log("Writing services to database...");
        const svcResult = await servicesCollection.bulkWrite(svcBulkOps);
        console.log(`Updated ${svcResult.modifiedCount} services successfully.`);
      } else {
        console.log("[DRY RUN] Skipped service database writes.");
      }
    }

    console.log("\nDone.");
  } catch (error) {
    console.error(
      "Error:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  } finally {
    if (client) {
      await client.close();
      console.log("MongoDB connection closed.");
    }
  }
}

seedServiceTypes();
