import { v2 as cloudinary } from "cloudinary";

// Configure Cloudinary with environment variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

/**
 * Upload an image to Cloudinary
 * @param buffer - The image file buffer
 * @param folder - The folder name in Cloudinary (e.g., 'profiles', 'coupons')
 * @param publicId - Optional public ID for the image
 * @returns Promise with the upload result
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  folder: string = "general",
  publicId?: string,
): Promise<{ url: string; publicId: string; secureUrl: string }> {
  return new Promise((resolve, reject) => {
    const uploadOptions = {
      folder: `zynkio/${folder}`,
      resource_type: "image" as const,
      transformation: [
        { width: 1000, height: 1000, crop: "limit" },
        { quality: "auto:good" },
        { fetch_format: "auto" },
      ],
      ...(publicId && { public_id: publicId }),
    };

    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error) {
          reject(error);
        } else if (result) {
          resolve({
            url: result.url,
            publicId: result.public_id,
            secureUrl: result.secure_url,
          });
        } else {
          reject(new Error("Upload failed with no result"));
        }
      },
    );

    uploadStream.end(buffer);
  });
}

/**
 * Upload a document (PDF, image, etc.) to Cloudinary with signed upload
 * @param buffer - The file buffer
 * @param folder - The folder name in Cloudinary (e.g., 'kyc_documents')
 * @param publicId - Optional public ID for the file
 * @returns Promise with the upload result
 */
export async function uploadDocumentToCloudinary(
  buffer: Buffer,
  folder: string = "documents",
  publicId?: string,
): Promise<{ url: string; publicId: string; secureUrl: string }> {
  return new Promise((resolve, reject) => {
    const uploadOptions = {
      folder: folder, // Use folder directly, not nested
      resource_type: "auto" as const, // Auto-detect (image, pdf, etc.)
      // Signed upload - no access_mode needed, more reliable
      ...(publicId && { public_id: publicId }),
    };

    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error) {
          reject(error);
        } else if (result) {
          resolve({
            url: result.url,
            publicId: result.public_id,
            secureUrl: result.secure_url,
          });
        } else {
          reject(new Error("Upload failed with no result"));
        }
      },
    );

    uploadStream.end(buffer);
  });
}

/**
 * Delete an image from Cloudinary
 * @param publicId - The public ID of the image to delete
 * @returns Promise with the deletion result
 */
export async function deleteFromCloudinary(publicId: string): Promise<any> {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (error) {
    console.error("Error deleting from Cloudinary:", error);
    throw error;
  }
}

/**
 * Get optimized image URL from Cloudinary
 * @param publicId - The public ID of the image
 * @param options - Transformation options
 * @returns Optimized image URL
 */
export function getOptimizedImageUrl(
  publicId: string,
  options?: {
    width?: number;
    height?: number;
    crop?: string;
    quality?: string;
  },
): string {
  return cloudinary.url(publicId, {
    transformation: [
      {
        width: options?.width,
        height: options?.height,
        crop: options?.crop || "fill",
        quality: options?.quality || "auto:good",
      },
      { fetch_format: "auto" },
    ],
    secure: true,
  });
}

export default cloudinary;
