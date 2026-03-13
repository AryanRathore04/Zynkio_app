import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import TestingUser from "@/models/TestingUser";
import { verifyAuth } from "@/lib/middleware";

/**
 * GET /api/admin/testing-users/export — Export testing users as CSV
 */
export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || user.userType !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const filter = searchParams.get("filter") || "all";

    // Build query based on filter
    const query: Record<string, unknown> = {};
    switch (filter) {
      case "blocked":
        query.isBlocked = true;
        break;
      case "allowed":
        query.isAllowed = true;
        break;
      case "denied":
        query.isAllowed = { $ne: true };
        query.isBlocked = { $ne: true };
        break;
    }

    const users = await TestingUser.find(query)
      .sort({ createdAt: -1 })
      .limit(10000) // Safety cap to prevent OOM on huge datasets
      .lean();

    // Generate CSV
    const headers = [
      "Email",
      "Pincode",
      "IP Address",
      "Device",
      "Status",
      "Blocked",
      "Block Reason",
      "Attempts",
      "Access Granted",
      "Access Expires",
      "Last Attempt",
      "Created At",
      "Notes",
    ];

    const rows = users.map((u) => [
      u.email,
      u.pincode,
      u.ipAddress || "",
      u.deviceInfo || "",
      u.isAllowed ? "Allowed" : u.isBlocked ? "Blocked" : "Pending",
      u.isBlocked ? "Yes" : "No",
      u.blockReason || "",
      u.numberOfAttempts,
      u.accessGrantedAt
        ? new Date(u.accessGrantedAt).toISOString()
        : "",
      u.accessExpiresAt
        ? new Date(u.accessExpiresAt).toISOString()
        : "",
      u.lastAttemptAt
        ? new Date(u.lastAttemptAt).toISOString()
        : "",
      new Date(u.createdAt).toISOString(),
      (u.notes || "").replace(/"/g, '""'),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="testing-users-${new Date().toISOString().split("T")[0]}.csv"`,
      },
    });
  } catch (error) {
    console.error("[Admin Testing Users Export] Error:", error);
    return NextResponse.json(
      { error: "Failed to export users" },
      { status: 500 }
    );
  }
}
