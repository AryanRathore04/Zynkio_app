import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import mongoose from "mongoose";
import TestingUser from "@/models/TestingUser";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";

/** Escape special regex characters to prevent ReDoS / injection */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * GET /api/admin/testing-users — List all testing users with filters, search, pagination
 */
async function getTestingUsersHandler(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 100);
    const search = searchParams.get("search")?.trim() || "";
    const filter = searchParams.get("filter") || "all"; // all, blocked, allowed, high-attempts, recent
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;

    // Build query
    const query: Record<string, unknown> = {};

    // Search by email (escape regex chars to prevent injection/ReDoS)
    if (search) {
      query.email = { $regex: escapeRegex(search.slice(0, 254)), $options: "i" };
    }

    // Apply filters
    switch (filter) {
      case "blocked":
        query.isBlocked = true;
        break;
      case "allowed":
        query.isAllowed = true;
        query.isBlocked = { $ne: true };
        break;
      case "denied":
        query.isAllowed = { $ne: true };
        query.isBlocked = { $ne: true };
        break;
      case "high-attempts":
        query.numberOfAttempts = { $gte: 5 };
        break;
      case "recent":
        query.createdAt = {
          $gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // last 24h
        };
        break;
      case "expired":
        query.accessExpiresAt = { $lt: new Date() };
        break;
      case "whitelisted":
        query.whitelisted = true;
        break;
    }

    // Validate sort field
    const allowedSorts = [
      "createdAt",
      "email",
      "numberOfAttempts",
      "lastAttemptAt",
      "accessGrantedAt",
    ];
    const sortField = allowedSorts.includes(sortBy) ? sortBy : "createdAt";

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      TestingUser.find(query)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      TestingUser.countDocuments(query),
    ]);

    return NextResponse.json({
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("[Admin Testing Users] List error:", error);
    return NextResponse.json(
      { error: "Failed to fetch testing users" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/testing-users — Bulk actions (block/unblock multiple)
 */
async function patchTestingUsersHandler(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    const { action, userIds, reason } = body;

    if (!action || !userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return NextResponse.json(
        { error: "Action and userIds are required" },
        { status: 400 }
      );
    }

    // Validate all userIds are valid ObjectIds
    const invalidIds = userIds.filter(
      (id: string) => !mongoose.Types.ObjectId.isValid(id)
    );
    if (invalidIds.length > 0) {
      return NextResponse.json(
        { error: "One or more user IDs are invalid" },
        { status: 400 }
      );
    }

    const now = new Date();

    switch (action) {
      case "block": {
        const result = await TestingUser.updateMany(
          { _id: { $in: userIds } },
          {
            $set: {
              isBlocked: true,
              isAllowed: false,
              blockReason: reason || "Blocked by admin",
              blockedAt: now,
              blockedBy: (request as any).user?.id || "admin",
            },
          }
        );
        return NextResponse.json({
          success: true,
          message: `${result.modifiedCount} user(s) blocked`,
        });
      }

      case "unblock": {
        const result = await TestingUser.updateMany(
          { _id: { $in: userIds } },
          {
            $set: {
              isBlocked: false,
              blockReason: "",
              blockedAt: null,
              blockedBy: "",
            },
          }
        );
        return NextResponse.json({
          success: true,
          message: `${result.modifiedCount} user(s) unblocked`,
        });
      }

      case "allow": {
        const result = await TestingUser.updateMany(
          { _id: { $in: userIds } },
          {
            $set: {
              isAllowed: true,
              accessGrantedAt: now,
              accessExpiresAt: new Date(
                Date.now() + 7 * 24 * 60 * 60 * 1000
              ),
            },
          }
        );
        return NextResponse.json({
          success: true,
          message: `${result.modifiedCount} user(s) allowed`,
        });
      }

      case "delete": {
        const result = await TestingUser.deleteMany({
          _id: { $in: userIds },
        });
        return NextResponse.json({
          success: true,
          message: `${result.deletedCount} user(s) deleted`,
        });
      }

      case "whitelist": {
        const result = await TestingUser.updateMany(
          { _id: { $in: userIds } },
          {
            $set: {
              whitelisted: true,
              isAllowed: true,
              isBlocked: false,
            },
          }
        );
        return NextResponse.json({
          success: true,
          message: `${result.modifiedCount} user(s) whitelisted`,
        });
      }

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error("[Admin Testing Users] Bulk action error:", error);
    return NextResponse.json(
      { error: "Failed to perform action" },
      { status: 500 }
    );
  }
}

// SECURITY: Uses requirePermission for full DB validation
export const GET = requirePermission(PERMISSIONS.MANAGE_USERS, getTestingUsersHandler);
export const PATCH = requirePermission(PERMISSIONS.MANAGE_USERS, patchTestingUsersHandler);
