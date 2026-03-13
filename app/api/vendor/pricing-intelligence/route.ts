/**
 * Vendor Pricing Intelligence API
 * 
 * GET — Get pricing dashboard for the authenticated vendor
 * 
 * Vendor only.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/lib/middleware";
import { PricingIntelligence } from "@/lib/algorithms/pricing-intelligence";
import { ExplainabilityEngine } from "@/lib/algorithms/explainability";
import PricingInsight from "@/models/PricingInsight";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || (user.userType !== "vendor" && user.userType !== "admin")) {
      return NextResponse.json({ error: "Vendor access required" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    // Admin can query for any vendor; vendor can only see their own
    const vendorId = user.userType === "admin"
      ? (searchParams.get("vendorId") || user.id)
      : user.id;

    // Check for cached insight (valid for 24h)
    await connectDB();
    const cachedInsight = await PricingInsight.findOne({
      vendorId,
      generatedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    })
      .sort({ generatedAt: -1 })
      .lean();

    if (cachedInsight) {
      return NextResponse.json({
        success: true,
        data: cachedInsight,
        cached: true,
      });
    }

    // Generate fresh dashboard
    const dashboard = await PricingIntelligence.generateDashboard(vendorId);

    // Add explanations to suggestions
    const explanations = dashboard.suggestions.map(s =>
      ExplainabilityEngine.explainPricingSuggestion(s)
    );

    // Persist for caching
    await PricingInsight.findOneAndUpdate(
      { vendorId },
      {
        $set: {
          vendorId,
          demandAnalysis: dashboard.demandAnalysis,
          suggestions: dashboard.suggestions.map(s => ({ ...s, status: 'pending' })),
          benchmarks: dashboard.benchmarks,
          revenueOpportunity: dashboard.revenueOpportunity,
          generatedAt: new Date(),
          algorithmVersion: '2.0.0',
        },
      },
      { upsert: true },
    );

    return NextResponse.json({
      success: true,
      data: {
        ...dashboard,
        explanations,
      },
      cached: false,
    });
  } catch (error) {
    logger.error("Pricing intelligence error", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
