import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import { connectDB } from "@/lib/mongodb";
import Admin from "@/models/Admin";
import Vendor from "@/models/Vendor";
import Customer from "@/models/Customer";

async function getUsersHandler(request: NextRequest) {
  try {
    await connectDB();

    // Fetch all users from all three collections
    const [admins, vendors, customers] = await Promise.all([
      Admin.find({})
        .select("firstName lastName email phone createdAt status verified")
        .sort({ createdAt: -1 })
        .lean(),
      Vendor.find({})
        .select(
          "firstName lastName email phone createdAt status verified businessName vendorId",
        )
        .sort({ createdAt: -1 })
        .lean(),
      Customer.find({})
        .select("firstName lastName email phone createdAt status verified")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    // Combine and add userType field
    const users = [
      ...admins.map((u: any) => ({ ...u, userType: "admin" })),
      ...vendors.map((u: any) => ({ ...u, userType: "vendor" })),
      ...customers.map((u: any) => ({ ...u, userType: "customer" })),
    ].sort(
      (a: any, b: any) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return NextResponse.json({
      users,
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      {
        message: "Failed to fetch users",
        ...(process.env.NODE_ENV !== "production" && { error: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}

// SECURITY: Uses requirePermission which does full DB validation (user exists + not suspended)
export const GET = requirePermission(PERMISSIONS.MANAGE_USERS, getUsersHandler);
