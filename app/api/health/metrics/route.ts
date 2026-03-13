import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { serverLogger as logger } from "@/lib/logger";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";

export const dynamic = "force-dynamic";

interface MetricData {
  name: string;
  value: number;
  unit: string;
  timestamp: string;
  status: "normal" | "warning" | "critical";
}

interface PerformanceMetrics {
  api_response_times: MetricData[];
  database_performance: MetricData[];
  user_activity: MetricData[];
  error_rates: MetricData[];
  system_resources: MetricData[];
}

async function metricsHandler(request: NextRequest) {
  try {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // Simulate performance metrics (in a real app, these would come from monitoring tools)
    const metrics: PerformanceMetrics = {
      api_response_times: [
        {
          name: "Average Response Time",
          value: Math.random() * 300 + 100,
          unit: "ms",
          timestamp: now.toISOString(),
          status: "normal",
        },
        {
          name: "95th Percentile",
          value: Math.random() * 800 + 200,
          unit: "ms",
          timestamp: now.toISOString(),
          status: "normal",
        },
      ],
      database_performance: [
        {
          name: "Query Latency",
          value: Math.random() * 100 + 20,
          unit: "ms",
          timestamp: now.toISOString(),
          status: "normal",
        },
        {
          name: "Connection Pool Usage",
          value: Math.random() * 80 + 10,
          unit: "%",
          timestamp: now.toISOString(),
          status: "normal",
        },
      ],
      user_activity: [
        {
          name: "Active Users",
          value: Math.floor(Math.random() * 500 + 100),
          unit: "users",
          timestamp: now.toISOString(),
          status: "normal",
        },
        {
          name: "Requests per Minute",
          value: Math.floor(Math.random() * 1000 + 200),
          unit: "req/min",
          timestamp: now.toISOString(),
          status: "normal",
        },
      ],
      error_rates: [
        {
          name: "Error Rate",
          value: Math.random() * 2,
          unit: "%",
          timestamp: now.toISOString(),
          status: "normal",
        },
        {
          name: "Failed Logins",
          value: Math.floor(Math.random() * 20),
          unit: "count",
          timestamp: now.toISOString(),
          status: "normal",
        },
      ],
      system_resources: [
        {
          name: "CPU Usage",
          value: Math.random() * 60 + 20,
          unit: "%",
          timestamp: now.toISOString(),
          status: "normal",
        },
        {
          name: "Memory Usage",
          value: Math.random() * 70 + 30,
          unit: "%",
          timestamp: now.toISOString(),
          status: "normal",
        },
      ],
    };

    // Get real data from MongoDB where available
    try {
      await connectDB();
      const Vendor = (await import("../../../../models/Vendor")).default;
      const Booking = (await import("../../../../models/Booking")).default;

      const vendorCount = await Vendor.countDocuments();
      const recentBookingsCount = await Booking.countDocuments({
        createdAt: { $gte: oneHourAgo },
      });
      const totalBookingsCount = await Booking.countDocuments();

      metrics.user_activity.push({
        name: "Total Vendors",
        value: vendorCount,
        unit: "count",
        timestamp: now.toISOString(),
        status: "normal",
      });

      metrics.user_activity.push({
        name: "Recent Bookings (1h)",
        value: recentBookingsCount,
        unit: "count",
        timestamp: now.toISOString(),
        status: "normal",
      });

      metrics.user_activity.push({
        name: "Total Bookings",
        value: totalBookingsCount,
        unit: "count",
        timestamp: now.toISOString(),
        status: "normal",
      });
    } catch (error) {
      logger.error("Error fetching real metrics", {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    // Set status based on thresholds
    metrics.api_response_times.forEach((metric) => {
      if (metric.name.includes("Response Time") && metric.value > 1000) {
        metric.status = "critical";
      } else if (metric.name.includes("Response Time") && metric.value > 500) {
        metric.status = "warning";
      }
    });

    metrics.error_rates.forEach((metric) => {
      if (metric.name === "Error Rate" && metric.value > 5) {
        metric.status = "critical";
      } else if (metric.name === "Error Rate" && metric.value > 2) {
        metric.status = "warning";
      }
    });

    metrics.system_resources.forEach((metric) => {
      if (metric.value > 90) {
        metric.status = "critical";
      } else if (metric.value > 75) {
        metric.status = "warning";
      }
    });

    logger.info("Metrics fetched successfully", {
      metricCategories: Object.keys(metrics).length,
    });

    return NextResponse.json(metrics, {
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (error) {
    logger.error("Failed to fetch metrics", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      {
        error: "Failed to fetch metrics",
        ...(process.env.NODE_ENV !== "production" && { message: (error as Error).message }),
        code: "METRICS_FETCH_ERROR",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}

export const GET = requirePermission(PERMISSIONS.VIEW_ALL_ANALYTICS, metricsHandler);
