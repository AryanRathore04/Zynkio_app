import PDFDocument from "pdfkit";
import { BRAND } from "@/lib/brand";
import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import { format } from "date-fns";
import { serverLogger as logger } from "./logger";
import { uploadToS3, isS3Configured } from "./s3-service";
import { transformToCloudFrontUrl, isCloudFrontEnabled } from "./cloudfront-utils";

interface ReceiptData {
  bookingId: string;
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  vendor: {
    businessName: string;
    email: string;
    phone?: string;
    address?: string;
  };
  service: {
    name: string;
    duration: number;
    price: number;
  };
  booking: {
    datetime: Date;
    notes?: string;
  };
  payment: {
    amount: number;
    currency: string;
    method: string;
    paidAt: Date;
  };
  pricing: {
    displayPrice?: number;
    discountPercent?: number;
    discountAmount?: number;
    discountedPrice?: number;
    gstRate?: number;
    gstAmount?: number;
    customerPayable?: number;
    couponCode?: string;
    // Legacy fields for backward compatibility
    servicePrice: number;
    platformFee: number;
    discount?: number;
    total: number;
  };
}

export class ReceiptGenerator {
  private static RECEIPTS_DIR = path.join(process.cwd(), "public", "receipts");

  /**
   * Ensure receipts directory exists
   */
  private static ensureDirectoryExists() {
    if (!fs.existsSync(this.RECEIPTS_DIR)) {
      fs.mkdirSync(this.RECEIPTS_DIR, { recursive: true });
      logger.info("Created receipts directory", { path: this.RECEIPTS_DIR });
    }
  }

  /**
   * Generate receipt filename
   */
  private static generateFilename(bookingId: string): string {
    const timestamp = Date.now();
    return `receipt_${bookingId}_${timestamp}.pdf`;
  }

  /**
   * Generate QR code as base64
   */
  private static async generateQRCode(data: string): Promise<string> {
    try {
      return await QRCode.toDataURL(data, {
        errorCorrectionLevel: "M",
        type: "image/png",
        width: 150,
        margin: 1,
      });
    } catch (error) {
      logger.error("Failed to generate QR code", { error });
      throw error;
    }
  }

  /**
   * Format currency amount (amounts are in rupees)
   */
  private static formatAmount(
    amount: number,
    currency: string = "INR",
  ): string {
    const symbol = currency === "INR" ? "₹" : "$";
    return `${symbol}${amount.toFixed(2)}`;
  }

  /**
   * Generate professional receipt PDF
   */
  static async generateReceipt(data: ReceiptData): Promise<string> {
    try {
      const filename = this.generateFilename(data.bookingId);

      // Create PDF document
      const doc = new PDFDocument({
        size: "A4",
        margin: 50,
        info: {
          Title: `Receipt - ${data.bookingId}`,
          Author: BRAND.name,
          Subject: "Booking Receipt",
        },
      });

      // Collect PDF into buffer for S3 upload
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));

      const pdfReady = new Promise<Buffer>((resolve, reject) => {
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
      });

      // Generate QR code with booking URL
      const bookingUrl = `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${data.bookingId}`;
      const qrCodeDataUrl = await this.generateQRCode(bookingUrl);

      // Header - Company Logo and Info
      doc
        .fontSize(28)
        .fillColor("#667eea")
        .text(BRAND.name, { align: "center" })
        .fontSize(12)
        .fillColor("#666")
        .text("Your Beauty & Wellness Partner", { align: "center" })
        .moveDown(0.5);

      // Receipt Title
      doc
        .fontSize(20)
        .fillColor("#000")
        .text("PAYMENT RECEIPT", { align: "center" })
        .moveDown(0.5);

      // Receipt metadata
      doc
        .fontSize(10)
        .fillColor("#666")
        .text(`Receipt Date: ${format(new Date(), "MMM dd, yyyy HH:mm")}`, {
          align: "center",
        })
        .text(`Receipt ID: ${data.orderId.slice(0, 16)}...`, {
          align: "center",
        })
        .moveDown(1.5);

      // Divider line
      doc
        .strokeColor("#ddd")
        .lineWidth(1)
        .moveTo(50, doc.y)
        .lineTo(545, doc.y)
        .stroke();
      doc.moveDown(1);

      // Two-column layout for Customer and Vendor info
      const leftColumn = 50;
      const rightColumn = 320;
      const startY = doc.y;

      // Customer Information (Left)
      doc.fontSize(12).fillColor("#000").text("Bill To:", leftColumn, startY);
      doc
        .fontSize(10)
        .fillColor("#333")
        .text(data.customer.name, leftColumn, doc.y + 5)
        .text(data.customer.email, leftColumn)
        .text(data.customer.phone || "N/A", leftColumn);

      // Vendor Information (Right)
      doc
        .fontSize(12)
        .fillColor("#000")
        .text("Service Provider:", rightColumn, startY);
      doc
        .fontSize(10)
        .fillColor("#333")
        .text(data.vendor.businessName, rightColumn, startY + 17)
        .text(data.vendor.email, rightColumn)
        .text(data.vendor.phone || "N/A", rightColumn);
      if (data.vendor.address) {
        doc.text(data.vendor.address, rightColumn, doc.y, { width: 200 });
      }

      doc.moveDown(2);

      // Divider line
      doc
        .strokeColor("#ddd")
        .lineWidth(1)
        .moveTo(50, doc.y)
        .lineTo(545, doc.y)
        .stroke();
      doc.moveDown(1);

      // Booking Details Section
      doc
        .fontSize(14)
        .fillColor("#667eea")
        .text("Booking Details")
        .moveDown(0.5);

      const detailsStartY = doc.y;
      doc
        .fontSize(10)
        .fillColor("#666")
        .text("Booking ID:", leftColumn, detailsStartY)
        .fillColor("#000")
        .text(data.bookingId, leftColumn + 120, detailsStartY);

      doc
        .fillColor("#666")
        .text("Service:", leftColumn, doc.y + 5)
        .fillColor("#000")
        .text(data.service.name, leftColumn + 120, doc.y - 10);

      doc
        .fillColor("#666")
        .text("Date & Time:", leftColumn, doc.y + 5)
        .fillColor("#000")
        .text(
          format(
            new Date(data.booking.datetime),
            "EEEE, MMMM dd, yyyy 'at' h:mm a",
          ),
          leftColumn + 120,
          doc.y - 10,
        );

      doc
        .fillColor("#666")
        .text("Duration:", leftColumn, doc.y + 5)
        .fillColor("#000")
        .text(`${data.service.duration} minutes`, leftColumn + 120, doc.y - 10);

      if (data.booking.notes) {
        doc
          .fillColor("#666")
          .text("Notes:", leftColumn, doc.y + 5)
          .fillColor("#000")
          .text(data.booking.notes, leftColumn + 120, doc.y - 10, {
            width: 350,
          });
      }

      doc.moveDown(2);

      // Divider line
      doc
        .strokeColor("#ddd")
        .lineWidth(1)
        .moveTo(50, doc.y)
        .lineTo(545, doc.y)
        .stroke();
      doc.moveDown(1);

      // Payment Details Section
      doc
        .fontSize(14)
        .fillColor("#667eea")
        .text("Payment Details")
        .moveDown(0.5);

      const paymentStartY = doc.y;
      doc
        .fontSize(10)
        .fillColor("#666")
        .text("Payment ID:", leftColumn, paymentStartY)
        .fillColor("#000")
        .text(data.razorpayPaymentId, leftColumn + 120, paymentStartY);

      doc
        .fillColor("#666")
        .text("Order ID:", leftColumn, doc.y + 5)
        .fillColor("#000")
        .text(data.razorpayOrderId, leftColumn + 120, doc.y - 10);

      doc
        .fillColor("#666")
        .text("Payment Method:", leftColumn, doc.y + 5)
        .fillColor("#000")
        .text(data.payment.method.toUpperCase(), leftColumn + 120, doc.y - 10);

      doc
        .fillColor("#666")
        .text("Payment Date:", leftColumn, doc.y + 5)
        .fillColor("#000")
        .text(
          format(new Date(data.payment.paidAt), "MMM dd, yyyy HH:mm"),
          leftColumn + 120,
          doc.y - 10,
        );

      doc.moveDown(2);

      // Divider line
      doc
        .strokeColor("#ddd")
        .lineWidth(1)
        .moveTo(50, doc.y)
        .lineTo(545, doc.y)
        .stroke();
      doc.moveDown(1);

      // Price Breakdown Table
      doc
        .fontSize(14)
        .fillColor("#667eea")
        .text("Price Breakdown")
        .moveDown(0.5);

      const tableTop = doc.y;
      const itemColumn = 50;
      const amountColumn = 480;

      // Table header background
      doc.rect(itemColumn, tableTop, 495, 25).fillAndStroke("#f3f4f6", "#ddd");

      // Table headers
      doc
        .fontSize(10)
        .fillColor("#000")
        .text("Description", itemColumn + 10, tableTop + 8)
        .text("Amount", amountColumn, tableTop + 8);

      let yPosition = tableTop + 35;

      // Service price (display price)
      const displayPrice = data.pricing.displayPrice || data.pricing.servicePrice;
      doc
        .fillColor("#333")
        .text("Service Price", itemColumn + 10, yPosition)
        .text(
          this.formatAmount(displayPrice, data.payment.currency),
          amountColumn,
          yPosition,
        );
      yPosition += 20;

      // Discount (if applicable)
      const discountAmt = data.pricing.discountAmount || data.pricing.discount || 0;
      if (discountAmt > 0) {
        const discountLabel = data.pricing.discountPercent
          ? `Discount (${data.pricing.discountPercent}%${data.pricing.couponCode ? " - " + data.pricing.couponCode : ""})`
          : `Discount (${data.pricing.couponCode || "Coupon"})`;
        doc
          .fillColor("#16a34a")
          .text(discountLabel, itemColumn + 10, yPosition)
          .text(
            `-${this.formatAmount(discountAmt, data.payment.currency)}`,
            amountColumn,
            yPosition,
          );
        yPosition += 20;
        doc.fillColor("#333");

        // Show subtotal after discount
        const discountedPrice = data.pricing.discountedPrice || (displayPrice - discountAmt);
        doc
          .text("Subtotal", itemColumn + 10, yPosition)
          .text(
            this.formatAmount(discountedPrice, data.payment.currency),
            amountColumn,
            yPosition,
          );
        yPosition += 20;
      }

      // GST
      const gstRate = data.pricing.gstRate || 18;
      const gstAmount = data.pricing.gstAmount || 0;
      if (gstAmount > 0) {
        doc
          .fillColor("#333")
          .text(`GST (${gstRate}%)`, itemColumn + 10, yPosition)
          .text(
            this.formatAmount(gstAmount, data.payment.currency),
            amountColumn,
            yPosition,
          );
        yPosition += 25;
      } else {
        yPosition += 5;
      }

      // Total line
      doc
        .strokeColor("#667eea")
        .lineWidth(2)
        .moveTo(itemColumn, yPosition)
        .lineTo(545, yPosition)
        .stroke();
      yPosition += 15;

      // Total amount
      doc
        .fontSize(14)
        .fillColor("#000")
        .text("Total Paid", itemColumn + 10, yPosition)
        .text(
          this.formatAmount(data.payment.amount, data.payment.currency),
          amountColumn - 20,
          yPosition,
        );

      doc.moveDown(3);

      // QR Code Section
      const qrCodeY = doc.y;
      const qrCodeBase64 = qrCodeDataUrl.split(",")[1];
      const qrCodeBuffer = Buffer.from(qrCodeBase64, "base64");

      doc.image(qrCodeBuffer, 50, qrCodeY, {
        width: 100,
        height: 100,
      });

      doc
        .fontSize(10)
        .fillColor("#666")
        .text("Scan to view booking", 50, qrCodeY + 110, {
          width: 100,
          align: "center",
        });

      // Important Notes (next to QR code)
      doc.fontSize(12).fillColor("#000").text("Important Notes:", 180, qrCodeY);

      doc
        .fontSize(9)
        .fillColor("#666")
        .text(
          "• Please arrive 10 minutes before your appointment time",
          180,
          doc.y + 5,
        )
        .text(
          "• Cancellations more than 2 hours before are eligible for full refund",
          180,
        )
        .text("• Bring this receipt or booking ID for verification", 180)
        .text("• Contact vendor directly for any service-related queries", 180);

      doc.moveDown(3);

      // Footer
      const footerY = 750; // Near bottom of page
      doc
        .fontSize(8)
        .fillColor("#999")
        .text(
          "This is a computer-generated receipt and does not require a signature.",
          50,
          footerY,
          { align: "center", width: 495 },
        )
        .text(
          `For support, contact us at support@zynkio.com | ${process.env.NEXT_PUBLIC_APP_URL}`,
          50,
          footerY + 15,
          { align: "center", width: 495 },
        );

      // Thank you message
      doc
        .fontSize(14)
        .fillColor("#667eea")
        .text("Thank you for choosing Zynkio!", 50, footerY + 40, {
          align: "center",
          width: 495,
        });

      // Finalize PDF
      doc.end();

      // Wait for PDF buffer to be ready
      const pdfBuffer = await pdfReady;

      // Try uploading to S3 for persistence (local filesystem is ephemeral on Vercel)
      let receiptUrl: string;

      if (isS3Configured("public")) {
        try {
          const s3Key = `receipts/${filename}`;
          const s3Uri = await uploadToS3(pdfBuffer, s3Key, "application/pdf", "public");

          // Build public URL: prefer CloudFront, fall back to direct S3
          if (isCloudFrontEnabled()) {
            // Convert s3://bucket/key to https://bucket.s3.region.amazonaws.com/key
            // then transformToCloudFrontUrl will convert to CloudFront URL
            const bucket = process.env.AWS_S3_BUCKET_NAME || "cityscroll-public-uploads";
            const region = process.env.AWS_REGION || "us-east-1";
            const s3HttpUrl = `https://${bucket}.s3.${region}.amazonaws.com/${s3Key}`;
            receiptUrl = transformToCloudFrontUrl(s3HttpUrl);
          } else {
            // Direct S3 URL (bucket must allow public reads)
            const bucket = process.env.AWS_S3_BUCKET_NAME || "cityscroll-public-uploads";
            const region = process.env.AWS_REGION || "us-east-1";
            receiptUrl = `https://${bucket}.s3.${region}.amazonaws.com/${s3Key}`;
          }

          logger.info("Receipt uploaded to S3", {
            bookingId: data.bookingId,
            s3Uri,
            publicUrl: receiptUrl,
          });
        } catch (s3Error) {
          logger.warn("S3 upload failed, falling back to local storage", {
            bookingId: data.bookingId,
            error: s3Error instanceof Error ? s3Error.message : String(s3Error),
          });

          // Fallback: write to local filesystem
          this.ensureDirectoryExists();
          const filepath = path.join(this.RECEIPTS_DIR, filename);
          fs.writeFileSync(filepath, pdfBuffer);
          receiptUrl = `/receipts/${filename}`;
        }
      } else {
        // S3 not configured, use local filesystem
        this.ensureDirectoryExists();
        const filepath = path.join(this.RECEIPTS_DIR, filename);
        fs.writeFileSync(filepath, pdfBuffer);
        receiptUrl = `/receipts/${filename}`;
      }

      logger.info("Receipt generated successfully", {
        bookingId: data.bookingId,
        filename,
        receiptUrl,
      });

      return receiptUrl;
    } catch (error) {
      logger.error("Failed to generate receipt", {
        bookingId: data.bookingId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Delete old receipts (optional cleanup method)
   */
  static async cleanupOldReceipts(daysOld: number = 90): Promise<number> {
    try {
      this.ensureDirectoryExists();
      const files = fs.readdirSync(this.RECEIPTS_DIR);
      const cutoffDate = Date.now() - daysOld * 24 * 60 * 60 * 1000;
      let deletedCount = 0;

      for (const file of files) {
        const filepath = path.join(this.RECEIPTS_DIR, file);
        const stats = fs.statSync(filepath);

        if (stats.mtimeMs < cutoffDate) {
          fs.unlinkSync(filepath);
          deletedCount++;
        }
      }

      logger.info("Old receipts cleaned up", {
        daysOld,
        deletedCount,
      });

      return deletedCount;
    } catch (error) {
      logger.error("Failed to cleanup old receipts", { error });
      return 0;
    }
  }
}
