import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import FeedbackReport from "@/models/FeedbackReport";
import User from "@/models/User";
import { NotificationService } from "@/lib/notification-service";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger } from "@/lib/logger";
import mongoose from "mongoose";

/**
 * POST /api/feedback/report
 * Submit a new feedback report or problem ticket
 * Available to: Vendors, Customers, Anonymous users
 */
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    // Parse request body
    const body = await req.json();
    const { issueType, message, email, relatedBookingId } = body;

    // Validation
    if (!issueType || !message || !email) {
      return NextResponse.json(
        { success: false, message: "Missing required fields" },
        { status: 400 },
      );
    }

    // Validate issue type
    const validIssueTypes = [
      "technical_issue",
      "booking_problem",
      "payment_issue",
      "app_feedback",
      "other",
    ];
    if (!validIssueTypes.includes(issueType)) {
      return NextResponse.json(
        { success: false, message: "Invalid issue type" },
        { status: 400 },
      );
    }

    // Try to authenticate user (optional)
    let userAuth = null;
    let role: "vendor" | "customer" | "anonymous" = "anonymous";
    let userId: string | undefined = undefined;

    try {
      userAuth = await verifyAuth(req);
      if (userAuth && userAuth.id) {
        userId = userAuth.id;

        // Fetch user to determine role
        const user = await User.findById(userId);
        if (user) {
          role = user.role === "vendor" ? "vendor" : "customer";
        }
      }
    } catch (error) {
      // User not authenticated - anonymous report
      serverLogger.info("Anonymous feedback report");
    }

    // Sanitize message (prevent XSS)
    const sanitizedMessage = message
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .trim()
      .substring(0, 2000);

    // Create feedback report
    const report = await FeedbackReport.create({
      role,
      userId,
      email: email.toLowerCase().trim(),
      issueType,
      message: sanitizedMessage,
      relatedBookingId: relatedBookingId || undefined,
      status: "open",
    });

    serverLogger.info("Feedback report created", {
      reportId: report._id.toString(),
      role,
      issueType,
    });

    // Notify admin about new report
    try {
      // Find all admin users
      const admins = await User.find({ role: "admin" }).select("_id");

      // Create notification for each admin
      await Promise.all(
        admins.map((admin) =>
          NotificationService.createNotification({
            recipientId: admin._id.toString(),
            type: "system_announcement",
            title: `New ${role === "anonymous" ? "Anonymous" : role.charAt(0).toUpperCase() + role.slice(1)} Feedback Report`,
            message: `${issueType.replace(/_/g, " ").toUpperCase()}: ${sanitizedMessage.substring(0, 100)}${sanitizedMessage.length > 100 ? "..." : ""}`,
            channels: ["in_app"],
            data: {
              reportId: report._id.toString(),
              role,
              issueType,
              email,
            },
          }),
        ),
      );

      serverLogger.info("Admin notifications sent for new report", {
        reportId: report._id.toString(),
        adminCount: admins.length,
      });
    } catch (notifError) {
      serverLogger.error("Failed to send admin notifications", {
        error: notifError,
        reportId: report._id.toString(),
      });
      // Don't fail the request if notifications fail
    }

    return NextResponse.json(
      {
        success: true,
        message: "Report submitted successfully",
        reportId: report._id.toString(),
      },
      { status: 201 },
    );
  } catch (error: any) {
    serverLogger.error("Error creating feedback report", { error });
    return NextResponse.json(
      {
        success: false,
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Failed to submit report" }),
      },
      { status: 500 },
    );
  }
}

/**
 * GET /api/feedback/report
 * Get feedback reports for the authenticated user
 * Admins see all reports, vendors/customers see only their own
 */
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    // Authenticate user
    const auth = await verifyAuth(req);
    if (!auth || !auth.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    // Fetch user to determine role
    const user = await User.findById(auth.id);
    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    // Build query based on role
    let query: any = {};

    if (user.role === "admin") {
      // Admin sees all reports
      if (status) {
        query.status = status;
      }
    } else {
      // Vendors and customers see only their own reports
      query.userId = auth.id;
      if (status) {
        query.status = status;
      }
    }

    // Fetch reports
    const reports = await FeedbackReport.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const totalReports = await FeedbackReport.countDocuments(query);

    return NextResponse.json({
      success: true,
      reports,
      pagination: {
        page,
        limit,
        totalReports,
        totalPages: Math.ceil(totalReports / limit),
      },
    });
  } catch (error: any) {
    serverLogger.error("Error fetching feedback reports", { error });
    return NextResponse.json(
      {
        success: false,
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Failed to fetch reports" }),
      },
      { status: 500 },
    );
  }
}
