import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import FeedbackReport from "@/models/FeedbackReport";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger } from "@/lib/logger";
import { findUserById } from "@/lib/user-model-utils";

/**
 * GET /api/feedback/admin/reports
 * Get all feedback reports (admin only)
 */
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    // Authenticate admin using correct model lookup
    const auth = await verifyAuth(req);
    if (!auth || !auth.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    // Use userType from JWT to find user in the correct collection
    if (auth.userType !== "admin") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Admin access only" },
        { status: 403 },
      );
    }

    const user = await findUserById(auth.id, auth.userType);
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Admin user not found" },
        { status: 403 },
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const role = searchParams.get("role");
    const issueType = searchParams.get("issueType");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const skip = (page - 1) * limit;

    // Build query
    let query: any = {};
    if (status) query.status = status;
    if (role) query.role = role;
    if (issueType) query.issueType = issueType;

    // Fetch reports with user details
    const reports = await FeedbackReport.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Fetch user details for reports
    // Search across all user collections (Admin, Vendor, Customer)
    const userIds = reports
      .filter((r: any) => r.userId)
      .map((r: any) => r.userId);

    const userMap = new Map();
    if (userIds.length > 0) {
      const Admin = (await import("@/models/Admin")).default;
      const Vendor = (await import("@/models/Vendor")).default;
      const Customer = (await import("@/models/Customer")).default;

      const [admins, vendors, customers] = await Promise.all([
        Admin.find({ _id: { $in: userIds } }).select("firstName lastName email").lean(),
        Vendor.find({ _id: { $in: userIds } }).select("firstName lastName email businessName").lean(),
        Customer.find({ _id: { $in: userIds } }).select("firstName lastName email").lean(),
      ]);

      [...admins, ...vendors, ...customers].forEach((u: any) => {
        userMap.set(u._id.toString(), u);
      });
    }

    const enrichedReports = reports.map((report: any) => {
      if (report.userId) {
        const reportUser: any = userMap.get(report.userId.toString());
        return {
          ...report,
          userName: reportUser
            ? `${reportUser.firstName || ""} ${reportUser.lastName || ""}`.trim() ||
              "Unknown User"
            : "Unknown User",
          userEmail: reportUser?.email || report.email,
        };
      }
      return {
        ...report,
        userName: "Anonymous",
        userEmail: report.email,
      };
    });

    const totalReports = await FeedbackReport.countDocuments(query);

    // Get status counts
    const statusCounts = await FeedbackReport.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    return NextResponse.json({
      success: true,
      reports: enrichedReports,
      pagination: {
        page,
        limit,
        totalReports,
        totalPages: Math.ceil(totalReports / limit),
      },
      statusCounts: statusCounts.reduce(
        (acc: any, item: any) => {
          acc[item._id] = item.count;
          return acc;
        },
        { open: 0, in_review: 0, resolved: 0 },
      ),
    });
  } catch (error: any) {
    serverLogger.error("Error fetching admin feedback reports", { error });
    return NextResponse.json(
      {
        success: false,
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Failed to fetch reports" }),
      },
      { status: 500 },
    );
  }
}
