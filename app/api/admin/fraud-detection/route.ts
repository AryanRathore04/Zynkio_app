/**
 * Admin Fraud Detection Dashboard API
 * 
 * GET  — List fraud signals, filter by status/risk level
 * POST — Run fraud check on a specific user, or update signal status
 * 
 * Admin only.
 */

import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { FraudDetector } from "@/lib/algorithms/fraud-detector";
import { ExplainabilityEngine } from "@/lib/algorithms/explainability";
import FraudSignal from "@/models/FraudSignal";
import { serverLogger as logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || user.userType !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const riskLevel = searchParams.get("riskLevel");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50);

    const filter: any = {};
    if (status) filter.status = status;
    if (riskLevel) filter.riskLevel = riskLevel;

    const [signals, total] = await Promise.all([
      FraudSignal.find(filter)
        .sort({ detectedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      FraudSignal.countDocuments(filter),
    ]);

    // Summary stats
    const [summary] = await FraudSignal.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          newCount: { $sum: { $cond: [{ $eq: ['$status', 'new'] }, 1, 0] } },
          highRisk: { $sum: { $cond: [{ $gte: ['$riskScore', 0.7] }, 1, 0] } },
          reviewed: { $sum: { $cond: [{ $in: ['$status', ['confirmed_fraud', 'false_positive', 'resolved']] }, 1, 0] } },
        },
      },
    ]);

    return NextResponse.json({
      success: true,
      data: {
        signals,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
        summary: summary || { total: 0, newCount: 0, highRisk: 0, reviewed: 0 },
      },
    });
  } catch (error) {
    logger.error("Fraud dashboard error", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAuth(request);
    if (!user || user.userType !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    await connectDB();

    const body = await request.json();
    const { action } = body;

    switch (action) {
      case "check_user": {
        const { userId } = body;
        if (!userId) {
          return NextResponse.json({ error: "userId required" }, { status: 400 });
        }

        const result = await FraudDetector.checkUser(userId);
        const explanation = ExplainabilityEngine.explainFraudCheck(result);

        // Persist the fraud signal if risk is significant
        if (result.overallRiskScore >= 30) {
          await FraudSignal.findOneAndUpdate(
            { userId, status: 'new' },
            {
              $set: {
                userId,
                userType: 'customer',
                riskScore: result.overallRiskScore,
                riskLevel: result.overallRiskScore >= 70 ? 'critical'
                  : result.overallRiskScore >= 50 ? 'high'
                  : result.overallRiskScore >= 30 ? 'moderate'
                  : 'low',
                signals: result.signals,
                detectedAt: new Date(),
                algorithmVersion: '2.0.0',
              },
            },
            { upsert: true },
          );
        }

        return NextResponse.json({
          success: true,
          data: {
            result,
            explanation,
          },
        });
      }

      case "update_status": {
        const { signalId, newStatus, notes } = body;
        if (!signalId || !newStatus) {
          return NextResponse.json({ error: "signalId and newStatus required" }, { status: 400 });
        }

        const validStatuses = ['under_review', 'confirmed_fraud', 'false_positive', 'resolved'];
        if (!validStatuses.includes(newStatus)) {
          return NextResponse.json({ error: `Invalid status. Use: ${validStatuses.join(', ')}` }, { status: 400 });
        }

        const signal = await FraudSignal.findByIdAndUpdate(
          signalId,
          {
            $set: {
              status: newStatus,
              reviewedBy: user.id,
              reviewedAt: new Date(),
              reviewNotes: notes || undefined,
            },
            $push: {
              actionsTaken: {
                action: `Status changed to ${newStatus}`,
                takenBy: user.id,
                takenAt: new Date(),
                notes,
              },
            },
          },
          { new: true },
        );

        if (!signal) {
          return NextResponse.json({ error: "Signal not found" }, { status: 404 });
        }

        return NextResponse.json({ success: true, data: signal });
      }

      default:
        return NextResponse.json(
          { error: "Invalid action. Use: check_user, update_status" },
          { status: 400 },
        );
    }
  } catch (error) {
    logger.error("Fraud action error", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
