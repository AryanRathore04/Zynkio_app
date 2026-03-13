import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";

const JWT_SECRET = process.env.JWT_SECRET!;
const HEARTBEAT_THRESHOLD = 2 * 60 * 1000; // 2 minutes in milliseconds

export async function POST(req: NextRequest) {
  try {
    // Verify authentication
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET) as {
        id: string;
        userType: string;
      };
    } catch (error) {
      return NextResponse.json(
        { success: false, message: "Invalid token" },
        { status: 401 },
      );
    }

    // Only vendors can send heartbeats
    if (decoded.userType !== "vendor") {
      return NextResponse.json(
        { success: false, message: "Only vendors can send heartbeats" },
        { status: 403 },
      );
    }

    await connectDB();

    // Update vendor's heartbeat timestamp
    const now = new Date();
    const vendor = await Vendor.findByIdAndUpdate(
      decoded.id,
      {
        $set: {
          lastHeartbeat: now,
          lastSeen: now,
          isOnline: true,
        },
      },
      { new: true },
    ).select("lastHeartbeat isOnline lastSeen businessName");

    if (!vendor) {
      return NextResponse.json(
        { success: false, message: "Vendor not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Heartbeat recorded",
      data: {
        lastHeartbeat: vendor.lastHeartbeat,
        isOnline: vendor.isOnline,
        lastSeen: vendor.lastSeen,
      },
    });
  } catch (error: any) {
    console.error("[Vendor Heartbeat] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to record heartbeat",
        ...(process.env.NODE_ENV !== "production" && { error: error.message }),
      },
      { status: 500 },
    );
  }
}

// GET endpoint to check vendor online status
export async function GET(req: NextRequest) {
  try {
    // Verify authentication (admins or vendors can check status)
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET) as {
        id: string;
        userType: string;
      };
    } catch (error) {
      return NextResponse.json(
        { success: false, message: "Invalid token" },
        { status: 401 },
      );
    }

    await connectDB();

    // Get vendor ID from query params (for admins checking other vendors)
    const { searchParams } = new URL(req.url);
    const vendorId = searchParams.get("vendorId") || decoded.id;

    // Only admins can check other vendors' status
    if (vendorId !== decoded.id && decoded.userType !== "admin") {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 },
      );
    }

    const vendor = await Vendor.findById(vendorId).select(
      "lastHeartbeat isOnline lastSeen businessName",
    );

    if (!vendor) {
      return NextResponse.json(
        { success: false, message: "Vendor not found" },
        { status: 404 },
      );
    }

    // Check if vendor is actually online (heartbeat within threshold)
    const now = Date.now();
    const lastHeartbeatTime = vendor.lastHeartbeat
      ? new Date(vendor.lastHeartbeat).getTime()
      : 0;
    const isActuallyOnline = now - lastHeartbeatTime < HEARTBEAT_THRESHOLD;

    // Update isOnline if it's stale
    if (vendor.isOnline !== isActuallyOnline) {
      vendor.isOnline = isActuallyOnline;
      await vendor.save();
    }

    return NextResponse.json({
      success: true,
      data: {
        vendorId: vendor._id,
        businessName: vendor.businessName,
        isOnline: isActuallyOnline,
        lastHeartbeat: vendor.lastHeartbeat,
        lastSeen: vendor.lastSeen,
      },
    });
  } catch (error: any) {
    console.error("[Vendor Heartbeat Status] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to check status",
        ...(process.env.NODE_ENV !== "production" && { error: error.message }),
      },
      { status: 500 },
    );
  }
}
