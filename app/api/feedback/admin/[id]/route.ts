import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import FeedbackReport from "@/models/FeedbackReport";
import { NotificationService } from "@/lib/notification-service";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger } from "@/lib/logger";
import { findUserById } from "@/lib/user-model-utils";

interface Params {
  params: Promise<{
    id: string;
  }>;
}

/**
 * PATCH /api/feedback/admin/[id]
 * Update a feedback report (admin only)
 */
export async function PATCH(req: NextRequest, { params }: Params) {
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

    if (auth.userType !== "admin") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Admin access only" },
        { status: 403 },
      );
    }

    const admin = await findUserById(auth.id, auth.userType);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Admin user not found" },
        { status: 403 },
      );
    }

    const { id } = await params;
    const reportId = id;
    const body = await req.json();
    const { status, adminResponse } = body;

    // Find report
    const report = await FeedbackReport.findById(reportId);
    if (!report) {
      return NextResponse.json(
        { success: false, message: "Report not found" },
        { status: 404 },
      );
    }

    // Update fields
    const updates: any = {
      adminId: auth.id,
    };

    if (status) {
      const validStatuses = ["open", "in_review", "resolved"];
      if (!validStatuses.includes(status)) {
        return NextResponse.json(
          { success: false, message: "Invalid status" },
          { status: 400 },
        );
      }
      updates.status = status;

      if (status === "resolved") {
        updates.resolvedAt = new Date();
      }
    }

    if (adminResponse) {
      // Sanitize admin response
      updates.adminResponse = adminResponse
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .trim()
        .substring(0, 2000);
    }

    // Update report
    const updatedReport = await FeedbackReport.findByIdAndUpdate(
      reportId,
      { $set: updates },
      { new: true },
    );

    serverLogger.info("Feedback report updated", {
      reportId,
      adminId: auth.id,
      status: updates.status,
      hasResponse: !!updates.adminResponse,
    });

    // Notify user if there's a response or status change
    try {
      if (report.userId) {
        let notificationTitle = "Update on your feedback report";
        let notificationMessage = "";

        if (updates.status === "in_review") {
          notificationTitle = "Feedback report under review";
          notificationMessage =
            "We're reviewing your feedback and will get back to you soon.";
        } else if (updates.status === "resolved") {
          notificationTitle = "Feedback report resolved";
          notificationMessage = updates.adminResponse
            ? `Admin response: ${updates.adminResponse.substring(0, 100)}${updates.adminResponse.length > 100 ? "..." : ""}`
            : "Your feedback has been reviewed and resolved. Thank you!";
        } else if (updates.adminResponse) {
          notificationTitle = "Response to your feedback";
          notificationMessage = `Admin response: ${updates.adminResponse.substring(0, 100)}${updates.adminResponse.length > 100 ? "..." : ""}`;
        }

        if (notificationMessage) {
          await NotificationService.createNotification({
            recipientId: report.userId,
            type: "system_announcement",
            title: notificationTitle,
            message: notificationMessage,
            channels: ["in_app", "email"],
            data: {
              reportId: report._id.toString(),
              issueType: report.issueType,
              status: updates.status || report.status,
            },
            emailSubject: notificationTitle,
          });
        }
      }
    } catch (notifError) {
      serverLogger.error("Failed to send user notification", {
        error: notifError,
        reportId,
      });
      // Don't fail the request if notification fails
    }

    return NextResponse.json({
      success: true,
      message: "Report updated successfully",
      report: updatedReport,
    });
  } catch (error: any) {
    serverLogger.error("Error updating feedback report", { error });
    return NextResponse.json(
      {
        success: false,
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Failed to update report" }),
      },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/feedback/admin/[id]
 * Delete a feedback report (admin only)
 */
export async function DELETE(req: NextRequest, { params }: Params) {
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

    if (auth.userType !== "admin") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Admin access only" },
        { status: 403 },
      );
    }

    const admin = await findUserById(auth.id, auth.userType);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Admin user not found" },
        { status: 403 },
      );
    }

    const { id } = await params;
    const reportId = id;

    // Delete report
    const deletedReport = await FeedbackReport.findByIdAndDelete(reportId);

    if (!deletedReport) {
      return NextResponse.json(
        { success: false, message: "Report not found" },
        { status: 404 },
      );
    }

    serverLogger.info("Feedback report deleted", {
      reportId,
      adminId: auth.id,
    });

    return NextResponse.json({
      success: true,
      message: "Report deleted successfully",
    });
  } catch (error: any) {
    serverLogger.error("Error deleting feedback report", { error });
    return NextResponse.json(
      {
        success: false,
        ...(process.env.NODE_ENV !== "production" && { message: error.message || "Failed to delete report" }),
      },
      { status: 500 },
    );
  }
}
