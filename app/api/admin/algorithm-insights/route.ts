/**
 * Algorithm Admin Dashboard API
 * 
 * GET — Returns algorithm health, version info, and platform-wide insights
 * POST — Triggers learning jobs (user profile refresh, vendor score refresh, trend detection)
 * 
 * Admin only.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/lib/middleware";
import { ExplainabilityEngine } from "@/lib/algorithms/explainability";
import { ContinuousLearner } from "@/lib/algorithms/continuous-learner";
import { PricingIntelligence } from "@/lib/algorithms/pricing-intelligence";
import { ConversionOptimizer } from "@/lib/algorithms/conversion-optimizer";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || user.userType !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const section = searchParams.get("section") || "overview";

    switch (section) {
      case "overview": {
        const algorithmVersions = ExplainabilityEngine.getAlgorithmVersion();
        const feedback = await ContinuousLearner.getAlgorithmFeedback();
        
        return NextResponse.json({
          success: true,
          data: {
            algorithms: algorithmVersions,
            feedback,
            lastUpdated: new Date(),
          },
        });
      }

      case "demand": {
        const heatmap = await PricingIntelligence.getPlatformDemandHeatmap();
        return NextResponse.json({
          success: true,
          data: heatmap,
        });
      }

      case "conversion": {
        const limit = parseInt(searchParams.get("limit") || "20");
        const insights = await ConversionOptimizer.getConversionInsights(limit);
        return NextResponse.json({
          success: true,
          data: insights,
        });
      }

      case "trends": {
        const trendJob = await ContinuousLearner.detectTrends();
        return NextResponse.json({
          success: true,
          data: {
            insights: trendJob.insights,
            stats: trendJob.stats,
          },
        });
      }

      default:
        return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    }
  } catch (error) {
    logger.error("Algorithm dashboard error", { error });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || user.userType !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const { action } = body;

    switch (action) {
      case "refresh_user_profiles": {
        const job = await ContinuousLearner.refreshUserProfiles();
        return NextResponse.json({ success: true, data: job });
      }

      case "refresh_vendor_scores": {
        const job = await ContinuousLearner.refreshVendorScores();
        return NextResponse.json({ success: true, data: job });
      }

      case "detect_trends": {
        const job = await ContinuousLearner.detectTrends();
        return NextResponse.json({ success: true, data: job });
      }

      case "full_refresh": {
        const job = await ContinuousLearner.runFullRefresh();
        return NextResponse.json({ success: true, data: job });
      }

      default:
        return NextResponse.json(
          { error: "Invalid action. Use: refresh_user_profiles, refresh_vendor_scores, detect_trends, full_refresh" },
          { status: 400 },
        );
    }
  } catch (error) {
    logger.error("Algorithm action error", { error });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
