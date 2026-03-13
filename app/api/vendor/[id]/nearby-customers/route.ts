import { NextRequest, NextResponse } from "next/server";
import { GeolocationService } from "@/lib/geolocation-service";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await verifyAuth(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const radius = parseInt(searchParams.get("radius") || "10");

    // Next provides params as a Promise in the generated types
    const paramsObj = await context.params;
    const vendorId = paramsObj.id;

    // IDOR guard: only the vendor themselves or an admin can query nearby customers
    if (user.userType !== "admin" && user.id !== vendorId) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    const results = await GeolocationService.getNearbyCustomers(
      vendorId,
      radius,
    );

    return NextResponse.json({
      success: true,
      data: results,
    });
  } catch (error) {
    logger.error("Error getting nearby customers", {
      error,
    });
    return NextResponse.json(
      {
        success: false,
        error: "Failed to get nearby customers",
        ...(process.env.NODE_ENV !== ("production" as string) && { message: error instanceof Error ? error.message : "Unknown error" }),
      },
      { status: 500 },
    );
  }
}
