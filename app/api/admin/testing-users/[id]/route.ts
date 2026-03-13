import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import mongoose from "mongoose";
import TestingUser from "@/models/TestingUser";
import { verifyAuth } from "@/lib/middleware";

/**
 * GET /api/admin/testing-users/[id] — Get single testing user details
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await verifyAuth(request);
    if (!user || user.userType !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: "Invalid user ID format" },
        { status: 400 }
      );
    }

    await connectDB();

    const testingUser = await TestingUser.findById(id).lean();
    if (!testingUser) {
      return NextResponse.json(
        { error: "Testing user not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ user: testingUser });
  } catch (error) {
    console.error("[Admin Testing Users] Get single error:", error);
    return NextResponse.json(
      { error: "Failed to fetch user" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/testing-users/[id] — Update a single testing user (block/unblock/edit)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await verifyAuth(request);
    if (!admin || admin.userType !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: "Invalid user ID format" },
        { status: 400 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { action, reason, notes, accessExpiresAt } = body;

    const testingUser = await TestingUser.findById(id);
    if (!testingUser) {
      return NextResponse.json(
        { error: "Testing user not found" },
        { status: 404 }
      );
    }

    switch (action) {
      case "block":
        testingUser.isBlocked = true;
        testingUser.isAllowed = false;
        testingUser.blockReason = reason || "Blocked by admin";
        testingUser.blockedAt = new Date();
        testingUser.blockedBy = admin.id;
        break;

      case "unblock":
        testingUser.isBlocked = false;
        testingUser.blockReason = "";
        testingUser.blockedAt = null;
        testingUser.blockedBy = "";
        break;

      case "allow":
        testingUser.isAllowed = true;
        testingUser.isBlocked = false;
        testingUser.accessGrantedAt = testingUser.accessGrantedAt || new Date();
        testingUser.accessExpiresAt = accessExpiresAt
          ? new Date(accessExpiresAt)
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        break;

      case "revoke":
        testingUser.isAllowed = false;
        testingUser.accessExpiresAt = null;
        break;

      case "extend":
        // Extend access by 7 more days from now
        testingUser.accessExpiresAt = new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000
        );
        break;

      case "whitelist":
        testingUser.whitelisted = true;
        testingUser.isAllowed = true;
        testingUser.isBlocked = false;
        testingUser.accessExpiresAt = null; // No expiry for whitelisted
        break;

      case "update-notes":
        testingUser.notes = notes || "";
        break;

      case "reset-attempts":
        testingUser.numberOfAttempts = 0;
        break;

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 }
        );
    }

    await testingUser.save();

    return NextResponse.json({
      success: true,
      user: testingUser.toObject(),
    });
  } catch (error) {
    console.error("[Admin Testing Users] Update error:", error);
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/testing-users/[id] — Delete a testing user
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await verifyAuth(request);
    if (!admin || admin.userType !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: "Invalid user ID format" },
        { status: 400 }
      );
    }

    await connectDB();

    const result = await TestingUser.findByIdAndDelete(id);
    if (!result) {
      return NextResponse.json(
        { error: "Testing user not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Testing user deleted",
    });
  } catch (error) {
    console.error("[Admin Testing Users] Delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete user" },
      { status: 500 }
    );
  }
}
