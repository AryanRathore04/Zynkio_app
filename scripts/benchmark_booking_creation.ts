import { connectDB } from "../lib/mongodb";
import mongoose from "mongoose";
import Booking from "../models/Booking";
import Staff from "../models/Staff";
import User from "../models/User";
import Vendor from "../models/Vendor";
import Service from "../models/Service";

// Helper to measure execution time
async function measure<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  const result = await fn();
  const end = performance.now();
  console.log(`⏱️  ${name}: ${(end - start).toFixed(2)}ms`);
  return result;
}

async function benchmark() {
  console.log("🚀 Starting Booking Creation Benchmark...");

  await connectDB();
  console.log("✅ Connected to MongoDB");

  const session = await mongoose.startSession();

  try {
    // 1. Setup Test Data
    const prefix = `bench_${Date.now()}`;

    // Create Vendor
    const vendor = await Vendor.create({
        firstName: "Benchmark",
        lastName: "Vendor",
        email: `${prefix}_vendor@example.com`,
        password: "password123",
        userType: "vendor",
        businessName: "Benchmark Spa",
        status: "active"
    });

    // Create Service
    const service = await Service.create({
        vendorId: vendor._id,
        name: "Benchmark Massage",
        price: 100,
        duration: 60,
        description: "Test Service"
    });

    // Create 20 Staff Members
    const staffCount = 20;
    const staffMembers = [];
    for (let i = 0; i < staffCount; i++) {
        staffMembers.push({
            vendorId: vendor._id,
            firstName: `Staff`,
            lastName: `${i}`,
            gender: "female",
            services: [service._id],
            isActive: true,
            // Simple 9-5 schedule
            schedule: {
                monday: { isAvailable: true, startTime: "09:00", endTime: "17:00", breaks: [] },
                tuesday: { isAvailable: true, startTime: "09:00", endTime: "17:00", breaks: [] },
                wednesday: { isAvailable: true, startTime: "09:00", endTime: "17:00", breaks: [] },
                thursday: { isAvailable: true, startTime: "09:00", endTime: "17:00", breaks: [] },
                friday: { isAvailable: true, startTime: "09:00", endTime: "17:00", breaks: [] },
                saturday: { isAvailable: true, startTime: "09:00", endTime: "17:00", breaks: [] },
                sunday: { isAvailable: true, startTime: "09:00", endTime: "17:00", breaks: [] }
            }
        });
    }
    const createdStaff = await Staff.insertMany(staffMembers);

    // Target Booking Time: Next Monday 10:00 AM
    const now = new Date();
    const nextMonday = new Date(now);
    nextMonday.setDate(now.getDate() + (1 + 7 - now.getDay()) % 7);
    nextMonday.setHours(10, 0, 0, 0); // 10:00 AM

    // Create Conflicts for the first 15 staff members (so only last 5 are available)
    // This forces the loop to run 16 times in the N+1 scenario
    const conflictCount = 15;
    const bookings = [];
    for (let i = 0; i < conflictCount; i++) {
        bookings.push({
            vendorId: vendor._id,
            serviceId: service._id,
            staffId: createdStaff[i]._id,
            customerId: vendor._id, // Just reuse vendor as customer for simplicity
            datetime: nextMonday, // Exact overlap
            duration: 60,
            status: "confirmed",
            totalPrice: 100
        });
    }
    await Booking.insertMany(bookings);

    console.log(`✅ Setup Complete: 1 Vendor, 1 Service, ${staffCount} Staff, ${conflictCount} Conflicting Bookings`);

    // Define search params
    const bookingDate = nextMonday;
    const serviceDuration = 60;
    const endTime = new Date(bookingDate.getTime() + serviceDuration * 60000);

    // --- Scenario 1: N+1 Query (Current Implementation) ---
    await measure("Old Implementation (N+1)", async () => {
        let assignedStaff = null;
        let checks = 0;

        for (const staffMember of createdStaff) {
            checks++;
            // Emulate the exact query from route.ts
            const conflictingBooking = await Booking.findOne({
                staffId: staffMember._id,
                status: { $in: ["pending", "confirmed"] },
                $or: [
                  {
                    datetime: { $lte: bookingDate },
                    $expr: {
                      $gte: [
                        { $add: ["$datetime", { $multiply: ["$duration", 60000] }] },
                        bookingDate,
                      ],
                    },
                  },
                  {
                    datetime: { $gte: bookingDate, $lt: endTime },
                  },
                ],
            });

            if (!conflictingBooking) {
                assignedStaff = staffMember;
                break;
            }
        }
        console.log(`   -> Found staff after ${checks} checks: ${assignedStaff ? assignedStaff._id : 'None'}`);
    });

    // --- Scenario 2: Optimized (Bulk Fetch) ---
    await measure("New Implementation (Bulk Fetch)", async () => {
        const staffIds = createdStaff.map(s => s._id);

        // Single Query
        const conflicts = await Booking.find({
            staffId: { $in: staffIds },
            status: { $in: ["pending", "confirmed"] },
            $or: [
              {
                datetime: { $lte: bookingDate },
                $expr: {
                  $gte: [
                    { $add: ["$datetime", { $multiply: ["$duration", 60000] }] },
                    bookingDate,
                  ],
                },
              },
              {
                datetime: { $gte: bookingDate, $lt: endTime },
              },
            ],
        });

        // Create a Set of busy staff IDs
        // Note: Booking.find returns Mongoose documents, _id is an object.
        const busyStaffIds = new Set(conflicts.map(b => b.staffId.toString()));

        let assignedStaff = null;
        let checks = 0;

        for (const staffMember of createdStaff) {
            checks++;
            if (!busyStaffIds.has(staffMember._id.toString())) {
                assignedStaff = staffMember;
                break;
            }
        }
        console.log(`   -> Found staff after ${checks} checks: ${assignedStaff ? assignedStaff._id : 'None'}`);
    });

    // Cleanup
    console.log("🧹 Cleaning up...");
    await Booking.deleteMany({ vendorId: vendor._id });
    await Staff.deleteMany({ vendorId: vendor._id });
    await Service.deleteMany({ vendorId: vendor._id });
    await Vendor.deleteOne({ _id: vendor._id });

    console.log("✅ Cleanup Complete");

  } catch (error) {
    console.error("❌ Benchmark Error:", error);
  } finally {
    session.endSession();
    await mongoose.connection.close();
  }
}

benchmark();
