/**
 * Vendor Conversion Insights API
 * 
 * GET — Get conversion prediction and insights for the authenticated vendor
 * 
 * Vendor/Admin only.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/lib/middleware";
import { ConversionOptimizer } from "@/lib/algorithms/conversion-optimizer";
import { ExplainabilityEngine } from "@/lib/algorithms/explainability";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || (user.userType !== "vendor" && user.userType !== "admin")) {
      return NextResponse.json({ error: "Vendor access required" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const vendorId = user.userType === "admin"
      ? (searchParams.get("vendorId") || user.id)
      : user.id;

    const prediction = await ConversionOptimizer.predictConversion(vendorId);
    const explanation = ExplainabilityEngine.explainConversionPrediction(prediction);

    return NextResponse.json({
      success: true,
      data: {
        prediction,
        explanation,
      },
    });
  } catch (error) {
    logger.error("Conversion insights error", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
