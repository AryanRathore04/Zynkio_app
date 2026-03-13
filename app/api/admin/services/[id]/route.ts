import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import Service from "@/models/Service";

export const dynamic = "force-dynamic";

// PATCH /api/admin/services/[id] - Update service (activate/deactivate)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await verifyAuth(request);

    if (!user || user.userType !== "admin") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    const body = await request.json();
    const { isActive } = body;
    const { id } = await params;

    const service = await Service.findByIdAndUpdate(
      id,
      { isActive, updatedAt: new Date() },
      { new: true },
    );

    if (!service) {
      return NextResponse.json(
        { success: false, error: "Service not found" },
        { status: 404 },
      );
    }

    logger.info("Admin updated service status", {
      adminId: user.id,
      serviceId: id,
      isActive,
    });

    return NextResponse.json({
      success: true,
      service,
    });
  } catch (error) {
    logger.error("Error updating service", { error });
    return NextResponse.json(
      { success: false, error: "Failed to update service" },
      { status: 500 },
    );
  }
}

// DELETE /api/admin/services/[id] - Delete service
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await verifyAuth(request);

    if (!user || user.userType !== "admin") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    await connectDB();

    const { id } = await params;
    const service = await Service.findByIdAndDelete(id);

    if (!service) {
      return NextResponse.json(
        { success: false, error: "Service not found" },
        { status: 404 },
      );
    }

    logger.info("Admin deleted service", {
      adminId: user.id,
      serviceId: id,
    });

    return NextResponse.json({
      success: true,
      message: "Service deleted successfully",
    });
  } catch (error) {
    logger.error("Error deleting service", { error });
    return NextResponse.json(
      { success: false, error: "Failed to delete service" },
      { status: 500 },
    );
  }
}
