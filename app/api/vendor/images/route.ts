import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { verifyAuth } from "@/lib/middleware";
import { serverLogger as logger } from "@/lib/logger";
import Vendor from "@/models/Vendor";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Increase max duration for image processing
export const maxDuration = 60; // 60 seconds

// POST /api/vendor/images - Upload vendor images
export async function POST(request: NextRequest) {
  try {
    logger.info("Image upload request received");

    const user = await verifyAuth(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    if (user.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Only vendors can upload images" },
        { status: 403 },
      );
    }

    logger.info("Parsing form data", { vendorId: user.id });
    const formData = await request.formData();
    // Filter to only get Files, ignoring any other form fields
    const files = formData.getAll("images").filter((f): f is File => f instanceof File);

    if (files.length === 0) {
      logger.warn("No images provided in upload request", {
        vendorId: user.id,
      });
      return NextResponse.json(
        { success: false, error: "No images provided" },
        { status: 400 },
      );
    }

    logger.info("Connecting to database", { vendorId: user.id });
    // Connect to database
    await connectDB();

    // Get current vendor
    const vendor = await Vendor.findById(user.id).select("images");
    if (!vendor) {
      logger.error("Vendor not found", { vendorId: user.id });
      return NextResponse.json(
        { success: false, error: "Vendor not found" },
        { status: 404 },
      );
    }

    // Add new images to existing images array
    const currentImages = vendor.images || [];
    const MAX_TOTAL_IMAGES = 6;

    logger.info("Checking image limits", {
      vendorId: user.id,
      existingCount: currentImages.length,
      newFilesCount: files.length,
      maxAllowed: MAX_TOTAL_IMAGES,
    });

    // Limit total number of images to prevent document size issues
    if (currentImages.length >= MAX_TOTAL_IMAGES) {
      logger.warn("Maximum image limit reached", {
        vendorId: user.id,
        currentCount: currentImages.length,
        maxAllowed: MAX_TOTAL_IMAGES,
        attemptedUpload: files.length,
      });
      return NextResponse.json(
        {
          success: false,
          error: `You already have ${currentImages.length} images (maximum ${MAX_TOTAL_IMAGES}). Please delete some existing images before uploading new ones.`,
        },
        { status: 400 },
      );
    }

    // Check if upload would exceed limit
    const totalAfterUpload = currentImages.length + files.length;
    if (totalAfterUpload > MAX_TOTAL_IMAGES) {
      const allowedCount = MAX_TOTAL_IMAGES - currentImages.length;
      logger.warn("Upload would exceed image limit", {
        vendorId: user.id,
        currentCount: currentImages.length,
        attemptedUpload: files.length,
        maxAllowed: MAX_TOTAL_IMAGES,
        allowedCount,
      });
      return NextResponse.json(
        {
          success: false,
          error: `You can only upload ${allowedCount} more image(s). You currently have ${currentImages.length}/${MAX_TOTAL_IMAGES} images.`,
        },
        { status: 400 },
      );
    }

    logger.info("Processing uploaded files", {
      vendorId: user.id,
      fileCount: files.length,
    });

    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB per file

    // Process files in parallel
    const imageUrls = await Promise.all(
      files.map(async (file) => {
        // Validate file type
        if (!file.type.startsWith("image/")) {
          logger.warn("Invalid file type", {
            vendorId: user.id,
            fileType: file.type,
          });
          throw new Error(
            `Invalid file type: ${file.type}. Only images are allowed.`,
          );
        }

        // Validate file size
        if (file.size > MAX_FILE_SIZE) {
          logger.warn("File too large", {
            vendorId: user.id,
            fileSize: file.size,
          });
          throw new Error(
            `File too large: ${file.name}. Maximum size is 10MB.`,
          );
        }

        logger.info("Converting file to base64", {
          vendorId: user.id,
          fileName: file.name,
          fileSize: file.size,
        });

        // Convert to base64 data URL
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const base64 = buffer.toString("base64");
        const dataUrl = `data:${file.type};base64,${base64}`;
        return dataUrl;
      })
    ).catch((err) => {
      // Catch error to rethrow or handle response.
      // Promise.all rejects immediately on first error.
      // We want to return 400, so we throw here and catch in the outer try/catch
      // but outer catch returns 500 by default unless we handle it.
      // Actually, standard Error throwing in async function will be caught by outer catch block.
      // The outer catch block returns 500 with message.
      // Ideally validation errors should return 400.
      throw err;
    });

    const updatedImages = [...currentImages, ...imageUrls];

    // Calculate approximate document size
    const approximateSize = JSON.stringify(updatedImages).length;
    const maxMongoDBDocSize = 16 * 1024 * 1024; // 16MB MongoDB limit
    const safeLimit = maxMongoDBDocSize * 0.7; // Use 70% as safe limit to avoid timeout issues

    logger.info("Checking document size", {
      vendorId: user.id,
      approximateSize,
      safeLimit,
      currentImageCount: currentImages.length,
      newImageCount: imageUrls.length,
      percentUsed: ((approximateSize / safeLimit) * 100).toFixed(2) + "%",
    });

    if (approximateSize > safeLimit) {
      logger.error("Document size exceeds safe limit", {
        vendorId: user.id,
        approximateSize,
        safeLimit,
        imageCount: updatedImages.length,
      });
      return NextResponse.json(
        {
          success: false,
          error: `Image storage limit reached (${(
            approximateSize /
            1024 /
            1024
          ).toFixed(1)}MB). Please delete ${
            currentImages.length - 3
          } existing image(s) before uploading.`,
        },
        { status: 400 },
      );
    }

    logger.info("Updating vendor with new images", {
      vendorId: user.id,
      previousImageCount: currentImages.length,
      newImageCount: imageUrls.length,
      totalImageCount: updatedImages.length,
    });

    // Update vendor with new images using $push for better performance
    try {
      const updateResult = await Vendor.updateOne(
        { _id: user.id },
        {
          $push: {
            images: {
              $each: imageUrls,
              $slice: -6, // Keep only last 6 images
            },
          },
          $set: {
            updatedAt: new Date(),
          },
        },
        {
          runValidators: false, // Skip validation for faster update
          maxTimeMS: 30000, // 30 second timeout for update
        },
      );

      if (updateResult.matchedCount === 0) {
        throw new Error("Vendor not found during update");
      }

      if (updateResult.modifiedCount === 0) {
        logger.warn("No changes made to vendor images", { vendorId: user.id });
      }
    } catch (dbError: any) {
      logger.error("Database update failed", {
        vendorId: user.id,
        error: dbError.message,
        code: dbError.code,
        name: dbError.name,
        timeout: dbError.name === "MongoServerError" && dbError.code === 50,
      });

      if (dbError.message?.includes("timed out")) {
        throw new Error(
          "Database timeout: The images may be too large. Try uploading fewer or smaller images.",
        );
      }

      throw new Error(`Database error: ${dbError.message}`);
    }

    logger.info("Vendor images uploaded successfully", {
      vendorId: user.id,
      imageCount: imageUrls.length,
      totalImages: updatedImages.length,
    });

    return NextResponse.json({
      success: true,
      message: "Images uploaded successfully",
      images: updatedImages,
    });
  } catch (error: any) {
    logger.error("Error uploading vendor images", {
      error: error.message || error,
      stack: error.stack,
      name: error.name,
      code: error.code,
    });

    // Handle validation errors (400) vs System errors (500)
    // The previous implementation returned 400 for type/size errors *inside* the loop.
    // Here we throw errors which end up here.
    // We should differentiate.
    // The thrown errors message starts with "Invalid file type" or "File too large".
    if (error.message.startsWith("Invalid file type") || error.message.startsWith("File too large")) {
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 400 },
        );
    }

    const errorMessage = process.env.NODE_ENV !== "production" ? (error.message || "Failed to upload images") : "Failed to upload images";
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}

// DELETE /api/vendor/images - Delete a vendor image or clear all images
export async function DELETE(request: NextRequest) {
  try {
    const user = await verifyAuth(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    if (user.userType !== "vendor") {
      return NextResponse.json(
        { success: false, error: "Only vendors can delete images" },
        { status: 403 },
      );
    }

    const { imageUrl, clearAll } = await request.json();

    if (!imageUrl && !clearAll) {
      return NextResponse.json(
        { success: false, error: "Image URL or clearAll flag required" },
        { status: 400 },
      );
    }

    // Connect to database
    await connectDB();

    // Get current vendor
    const vendor = await Vendor.findById(user.id).select("images");
    if (!vendor) {
      return NextResponse.json(
        { success: false, error: "Vendor not found" },
        { status: 404 },
      );
    }

    let updatedImages: string[];

    if (clearAll) {
      // Clear all images
      updatedImages = [];
      logger.info("Clearing all vendor images", { vendorId: user.id });
    } else {
      // Remove specific image from array
      const currentImages = vendor.images || [];
      updatedImages = currentImages.filter((img: string) => img !== imageUrl);
    }

    // Update vendor using updateOne for better performance
    await Vendor.updateOne(
      { _id: user.id },
      {
        $set: {
          images: updatedImages,
          updatedAt: new Date(),
        },
      },
      { maxTimeMS: 10000 }, // 10 second timeout
    );

    logger.info("Vendor image(s) deleted", {
      vendorId: user.id,
      clearedAll: clearAll || false,
      remainingCount: updatedImages.length,
    });

    return NextResponse.json({
      success: true,
      message: clearAll
        ? "All images cleared successfully"
        : "Image deleted successfully",
      images: updatedImages,
    });
  } catch (error: any) {
    logger.error("Error deleting vendor image", {
      error: error.message,
      stack: error.stack,
    });
    return NextResponse.json(
      { success: false, error: "Failed to delete image" },
      { status: 500 },
    );
  }
}
