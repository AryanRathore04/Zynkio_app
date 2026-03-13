import nodemailer from "nodemailer";
import { BRAND } from "@/lib/brand";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Notification from "@/models/Notification";
import Admin from "@/models/Admin";
import Vendor from "@/models/Vendor";
import Customer from "@/models/Customer";
import Booking from "@/models/Booking";
import { serverLogger as logger } from "@/lib/logger";
import { format } from "date-fns";

/**
 * Find a user by ID across all user collections (Admin, Vendor, Customer).
 * The system uses separate collections for each user type, so we must check all three.
 *
 * Time complexity: O(3) = O(1) — three parallel DB lookups by indexed _id field.
 */
async function findRecipientById(userId: string) {
  const [admin, vendor, customer] = await Promise.all([
    Admin.findById(userId).lean(),
    Vendor.findById(userId).lean(),
    Customer.findById(userId).lean(),
  ]);

  if (admin) return { ...admin, userType: "admin" as const };
  if (vendor) return { ...vendor, userType: "vendor" as const };
  if (customer) return { ...customer, userType: "customer" as const };
  return null;
}

// Email configuration
// nodemailer uses createTransport
const emailTransporter: any = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD || process.env.SMTP_PASS,
  },
});

// SMS configuration - lazy initialization to avoid errors when not configured
let twilioClient: any = null;

function getTwilioClient() {
  if (twilioClient !== null) return twilioClient;

  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_ACCOUNT_SID.startsWith("AC")
  ) {
    try {
      const twilio = require("twilio");
      twilioClient = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN,
      );
      logger.info("Twilio client initialized successfully");
    } catch (error) {
      logger.warn("Failed to initialize Twilio client", { error });
      twilioClient = false; // Mark as failed to avoid retrying
    }
  } else {
    logger.info(
      "Twilio credentials not configured, SMS notifications disabled",
    );
    twilioClient = false; // Mark as not configured
  }

  return twilioClient || null;
}

export interface NotificationData {
  recipientId: string;
  type: string;
  title: string;
  message: string;
  channels: Array<"email" | "sms" | "push" | "in_app">;
  data?: Record<string, any>;
  scheduledAt?: Date;
  emailSubject?: string;
  phoneNumber?: string;
}

export class NotificationService {
  /**
   * Create and optionally send a notification
   */
  static async createNotification(
    notificationData: NotificationData,
    sendImmediately = true,
  ) {
    try {
      console.log("🔔 [NOTIFICATION SERVICE] Creating notification:", {
        recipientId: notificationData.recipientId,
        type: notificationData.type,
        title: notificationData.title,
        channels: notificationData.channels,
        sendImmediately,
      });

      await connectDB();

      // Validate recipientId is a valid ObjectId
      if (!mongoose.Types.ObjectId.isValid(notificationData.recipientId)) {
        logger.error("Invalid recipientId format", {
          recipientId: notificationData.recipientId,
        });
        console.error(
          "🔴 [NOTIFICATION SERVICE] Invalid recipientId format:",
          notificationData.recipientId,
        );
        throw new Error(
          `Invalid recipientId format: ${notificationData.recipientId}`,
        );
      }

      // Get recipient details — searches across Admin, Vendor, and Customer collections
      const recipient = await findRecipientById(notificationData.recipientId);
      if (!recipient) {
        console.error(
          "🔴 [NOTIFICATION SERVICE] Recipient not found in any collection (Admin/Vendor/Customer):",
          notificationData.recipientId,
        );
        throw new Error("Recipient not found");
      }

      console.log("🟢 [NOTIFICATION SERVICE] Recipient found:", {
        recipientId: (recipient as any)._id.toString(),
        email: (recipient as any).email,
        userType: recipient.userType,
      });

      // Create notification record
      const notification = new Notification({
        recipientId: notificationData.recipientId,
        recipientType: recipient.userType,
        type: notificationData.type,
        title: notificationData.title,
        message: notificationData.message,
        data: notificationData.data || {},
        channels: notificationData.channels,
        scheduledAt: notificationData.scheduledAt,
        emailDetails: notificationData.channels.includes("email")
          ? {
              subject: notificationData.emailSubject || notificationData.title,
              htmlContent: await this.generateEmailHTML(notificationData),
              textContent: notificationData.message,
            }
          : undefined,
        smsDetails: notificationData.channels.includes("sms")
          ? {
              phoneNumber: notificationData.phoneNumber || (recipient as any).phone || "",
              message: notificationData.message,
            }
          : undefined,
        pushDetails: notificationData.channels.includes("push")
          ? {
              title: notificationData.title,
              body: notificationData.message,
              url: notificationData.data?.url,
            }
          : undefined,
      });

      await notification.save();

      console.log("✅ [NOTIFICATION SERVICE] Notification saved to database:", {
        notificationId: notification._id.toString(),
        recipientId: notificationData.recipientId,
        type: notificationData.type,
        status: notification.status,
        channels: notificationData.channels,
      });

      if (sendImmediately && !notificationData.scheduledAt) {
        console.log(
          "📤 [NOTIFICATION SERVICE] Sending notification immediately...",
        );
        await this.sendNotification(notification._id.toString());
      } else {
        console.log(
          "⏰ [NOTIFICATION SERVICE] Notification scheduled or queued for later",
        );
      }

      logger.info("Notification created", {
        notificationId: notification._id,
        recipientId: notificationData.recipientId,
        type: notificationData.type,
        channels: notificationData.channels,
      });

      return notification;
    } catch (error) {
      console.error(
        "🔴 [NOTIFICATION SERVICE] Failed to create notification:",
        {
          error: error instanceof Error ? error.message : String(error),
          recipientId: notificationData.recipientId,
          type: notificationData.type,
          stack: error instanceof Error ? error.stack : undefined,
        },
      );
      logger.error("Failed to create notification", {
        error: error instanceof Error ? error.message : String(error),
        recipientId: notificationData.recipientId,
        type: notificationData.type,
      });
      throw error;
    }
  }

  /**
   * Send a notification by ID
   */
  static async sendNotification(notificationId: string) {
    try {
      await connectDB();

      // Fetch the notification (no populate — recipientId is a string, not a true ref
      // because users live in separate Admin/Vendor/Customer collections)
      const notification = await Notification.findById(notificationId);

      if (!notification) {
        throw new Error("Notification not found");
      }

      if (notification.status !== "pending") {
        logger.warn("Attempted to send non-pending notification", {
          notificationId,
          currentStatus: notification.status,
        });
        return;
      }

      // Manually look up the recipient across all user collections
      // Time complexity: O(1) — three parallel _id lookups on indexed fields
      const recipient = await findRecipientById(notification.recipientId);
      // Attach recipient data to notification object for email/SMS sending
      const recipientEmail = (recipient as any)?.email;
      const recipientPhone = (recipient as any)?.phone;

      const results = [];
      let hasError = false;
      let errorMessage = "";

      // Send via different channels
      for (const channel of notification.channels) {
        try {
          switch (channel) {
            case "email":
              if (notification.emailDetails && recipientEmail) {
                // Attach recipient info for the sendEmail helper
                (notification as any)._recipientEmail = recipientEmail;
                await this.sendEmail(notification);
                results.push(`email: sent to ${recipientEmail}`);
              } else if (!recipientEmail) {
                logger.warn("Email channel skipped — no recipient email", {
                  notificationId,
                });
                results.push("email: skipped (no recipient email)");
              }
              break;

            case "sms":
              if (
                notification.smsDetails &&
                notification.smsDetails.phoneNumber
              ) {
                await this.sendSMS(notification);
                results.push(
                  `sms: sent to ${notification.smsDetails.phoneNumber}`,
                );
              }
              break;

            case "push":
              // Push notification logic would go here
              // For now, just mark as sent
              results.push("push: sent (simulated)");
              break;

            case "in_app":
              // In-app notifications are already stored in DB — mark as delivered
              results.push("in_app: stored");
              break;
          }
        } catch (channelError) {
          hasError = true;
          const channelErrorMsg =
            channelError instanceof Error
              ? channelError.message
              : String(channelError);
          errorMessage += `${channel}: ${channelErrorMsg}; `;
          logger.error(`Failed to send ${channel} notification`, {
            notificationId,
            error: channelErrorMsg,
          });
        }
      }

      // Update notification status
      // If in_app channel was included and DB save succeeded, treat as
      // "partially sent" rather than fully failed — the user can still
      // see the notification in-app even if email/SMS delivery failed.
      const inAppSucceeded =
        notification.channels.includes("in_app") &&
        results.some((r: string) => r.startsWith("in_app:"));

      if (hasError && !inAppSucceeded) {
        await notification.markAsFailed(errorMessage);
      } else if (hasError && inAppSucceeded) {
        // Partial success: in-app delivered, but another channel failed
        notification.status = "sent";
        notification.sentAt = new Date();
        notification.errorMessage = `Partial delivery — ${errorMessage}`;
        await notification.save();
      } else {
        await notification.markAsSent();
      }

      logger.info("Notification processing completed", {
        notificationId,
        results,
        hasError,
      });

      return {
        success: !hasError,
        results,
        error: hasError ? errorMessage : null,
      };
    } catch (error) {
      logger.error("Failed to send notification", {
        notificationId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Send email notification
   * Uses _recipientEmail attached during sendNotification, or falls back to
   * recipientId.email for backward compatibility with populated documents.
   */
  private static async sendEmail(notification: any) {
    if (
      !emailTransporter ||
      !process.env.SMTP_USER ||
      !(process.env.SMTP_PASSWORD || process.env.SMTP_PASS)
    ) {
      throw new Error(
        "Email transporter not configured — SMTP_USER and SMTP_PASS are required",
      );
    }

    // Use the manually-attached email from sendNotification, or fall back to populate path
    const recipientEmail =
      notification._recipientEmail ||
      (typeof notification.recipientId === "object"
        ? notification.recipientId?.email
        : null);

    if (!recipientEmail) {
      throw new Error("No recipient email available for sending");
    }

    const mailOptions: any = {
      from:
        process.env.FROM_EMAIL ||
        process.env.SMTP_USER ||
        BRAND.noreplyEmail,
      to: recipientEmail,
      subject: notification.emailDetails.subject,
      html: notification.emailDetails.htmlContent,
      text: notification.emailDetails.textContent,
    };

    // Add PDF receipt attachment if receiptUrl is provided
    if (notification.data?.receiptUrl) {
      const receiptUrl = notification.data.receiptUrl as string;
      const bookingLabel = notification.data.bookingId || "Booking";

      if (receiptUrl.startsWith("http")) {
        // S3/CloudFront URL — fetch PDF and attach as buffer
        try {
          const response = await fetch(receiptUrl);
          if (response.ok) {
            const arrayBuffer = await response.arrayBuffer();
            const pdfBuffer = Buffer.from(arrayBuffer);
            mailOptions.attachments = [
              {
                filename: `Receipt_${bookingLabel}.pdf`,
                content: pdfBuffer,
                contentType: "application/pdf",
              },
            ];
            logger.info("Adding S3 receipt attachment to email", {
              receiptUrl,
              bookingId: notification.data.bookingId,
              size: pdfBuffer.length,
            });
          } else {
            logger.warn("Failed to fetch receipt from URL", {
              receiptUrl,
              status: response.status,
            });
          }
        } catch (fetchError) {
          logger.warn("Error fetching receipt for attachment", {
            receiptUrl,
            error: fetchError instanceof Error ? fetchError.message : String(fetchError),
          });
        }
      } else {
        // Local filesystem path (legacy fallback)
        const path = require("path");
        const fs = require("fs");
        const receiptPath = path.join(
          process.cwd(),
          "public",
          receiptUrl.replace(/^\//, ""),
        );

        if (fs.existsSync(receiptPath)) {
          mailOptions.attachments = [
            {
              filename: `Receipt_${bookingLabel}.pdf`,
              path: receiptPath,
              contentType: "application/pdf",
            },
          ];
          logger.info("Adding local receipt attachment to email", {
            receiptPath,
            bookingId: notification.data.bookingId,
          });
        } else {
          logger.warn("Local receipt file not found", {
            receiptPath,
            receiptUrl,
          });
        }
      }
    }

    await emailTransporter.sendMail(mailOptions);
  }

  /**
   * Send SMS notification
   */
  private static async sendSMS(notification: any) {
    const client = getTwilioClient();
    if (!client) {
      throw new Error("Twilio client not configured");
    }

    const fromNumber = process.env.TWILIO_PHONE_NUMBER;
    if (!fromNumber) {
      throw new Error(
        "TWILIO_PHONE_NUMBER not set — cannot send SMS without a from number",
      );
    }

    await client.messages.create({
      body: notification.smsDetails.message,
      from: fromNumber,
      to: notification.smsDetails.phoneNumber,
    });
  }

  /**
   * Generate HTML content for email
   */
  private static async generateEmailHTML(
    data: NotificationData,
  ): Promise<string> {
    // Enhanced HTML template for payment receipts
    if (data.type === "payment_confirmation" && data.data) {
      const amount = data.data.amount
        ? `₹${Number(data.data.amount).toFixed(2)}`
        : "N/A";
      const currency = data.data.currency || "INR";

      return `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>${data.title}</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background: #f5f5f5; }
              .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
              .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 20px; text-align: center; }
              .header h1 { margin: 0; font-size: 28px; }
              .header p { margin: 5px 0 0; opacity: 0.9; }
              .content { padding: 40px 30px; }
              .receipt-badge { background: #16a34a; color: white; display: inline-block; padding: 8px 16px; border-radius: 20px; font-size: 14px; margin-bottom: 20px; }
              .details-box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0; }
              .details-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
              .details-row:last-child { border-bottom: none; }
              .details-label { color: #666; }
              .details-value { font-weight: 600; color: #000; }
              .total-row { background: #667eea; color: white; margin: -20px -20px 0; padding: 20px; font-size: 18px; }
              .button { display: inline-block; padding: 14px 28px; background: #667eea; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: 600; }
              .button:hover { background: #5568d3; }
              .footer { background: #f9fafb; padding: 30px; text-align: center; font-size: 13px; color: #666; border-top: 1px solid #e5e7eb; }
              .footer p { margin: 5px 0; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>🎉 Zynkio</h1>
                <p>Payment Receipt</p>
              </div>
              <div class="content">
                <div class="receipt-badge">✓ PAYMENT SUCCESSFUL</div>
                <h2 style="margin-top: 0;">Thank you for your payment!</h2>
                <p>Your booking has been confirmed and payment received successfully.</p>
                
                <div class="details-box">
                  <h3 style="margin-top: 0; color: #667eea;">Booking Details</h3>
                  <div class="details-row">
                    <span class="details-label">Booking ID</span>
                    <span class="details-value">${
                      data.data.bookingId || "N/A"
                    }</span>
                  </div>
                  <div class="details-row">
                    <span class="details-label">Service</span>
                    <span class="details-value">${
                      data.data.serviceName || "N/A"
                    }</span>
                  </div>
                  <div class="details-row">
                    <span class="details-label">Vendor</span>
                    <span class="details-value">${
                      data.data.vendorName || "N/A"
                    }</span>
                  </div>
                  <div class="details-row">
                    <span class="details-label">Date & Time</span>
                    <span class="details-value">${
                      data.data.bookingDate || ""
                    } at ${data.data.bookingTime || ""}</span>
                  </div>
                </div>

                <div class="details-box">
                  <h3 style="margin-top: 0; color: #667eea;">Payment Details</h3>
                  <div class="details-row">
                    <span class="details-label">Payment ID</span>
                    <span class="details-value">${
                      data.data.razorpayPaymentId || "N/A"
                    }</span>
                  </div>
                  <div class="details-row">
                    <span class="details-label">Order ID</span>
                    <span class="details-value">${
                      data.data.razorpayOrderId || "N/A"
                    }</span>
                  </div>
                  <div class="details-row">
                    <span class="details-label">Payment Method</span>
                    <span class="details-value">${
                      data.data.paymentMethod?.toUpperCase() || "CARD"
                    }</span>
                  </div>
                  <div class="total-row">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                      <span>Total Paid</span>
                      <span style="font-size: 24px;">${amount}</span>
                    </div>
                  </div>
                </div>

                <p style="text-align: center;">
                  <a href="${
                    data.data.url || "#"
                  }" class="button">View Full Receipt & Booking Details</a>
                </p>

                <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; border-radius: 4px; margin: 20px 0;">
                  <strong>📎 Receipt Attached</strong>
                  <p style="margin: 5px 0 0;">A detailed PDF receipt is attached to this email for your records.</p>
                </div>
              </div>
              <div class="footer">
                <p><strong>Important Notes:</strong></p>
                <p>• Please arrive 10 minutes before your appointment</p>
                <p>• Cancellations 2+ hours before are eligible for full refund</p>
                <p>• Contact vendor directly for service queries</p>
                <p style="margin-top: 20px;">Questions? Email us at support@zynkio.com</p>
                <p style="color: #999; margin-top: 15px;">© ${new Date().getFullYear()} Zynkio. All rights reserved.</p>
              </div>
            </div>
          </body>
        </html>
      `;
    }

    // Basic template for other notification types
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>${data.title}</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #667eea; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { padding: 30px 20px; background: #f9f9f9; }
            .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
            .button { display: inline-block; padding: 12px 24px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Zynkio</h1>
            </div>
            <div class="content">
              <h2>${data.title}</h2>
              <p>${data.message}</p>
              ${
                data.data?.bookingId
                  ? `<p><strong>Booking ID:</strong> ${data.data.bookingId}</p>`
                  : ""
              }
              ${
                data.data?.url
                  ? `<p><a href="${data.data.url}" class="button">View Details</a></p>`
                  : ""
              }
            </div>
            <div class="footer">
              <p>This is an automated message from Zynkio. Please do not reply.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  /**
   * Send booking confirmation notification
   */
  static async sendBookingConfirmation(bookingId: string) {
    try {
      console.log(
        "🎫 [NOTIFICATION SERVICE] Sending booking confirmation for:",
        bookingId,
      );

      await connectDB();

      const booking = await Booking.findById(bookingId)
        .populate("customerId", "firstName lastName email phone")
        .populate("vendorId", "businessName email phone")
        .populate("serviceId", "name duration price")
        .populate("staffId", "firstName lastName");

      if (!booking) {
        console.error(
          "🔴 [NOTIFICATION SERVICE] Booking not found:",
          bookingId,
        );
        throw new Error("Booking not found");
      }

      console.log("🟢 [NOTIFICATION SERVICE] Booking found:", {
        bookingId: booking._id.toString(),
        customerId: booking.customerId._id.toString(),
        vendorId: booking.vendorId._id.toString(),
        status: booking.status,
      });

      const customer = booking.customerId;
      const vendor = booking.vendorId;
      const service = booking.serviceId;
      const staff = booking.staffId;

      // Get staff name
      const staffName = staff ? `${staff.firstName} ${staff.lastName}` : null;

      const bookingDate = format(
        new Date(booking.datetime),
        "EEEE, MMMM d, yyyy",
      );
      const bookingTime = format(new Date(booking.datetime), "h:mm a");

      // Send to customer
      const customerNotification = await this.createNotification({
        recipientId: customer._id,
        type: "booking_confirmation",
        title: "Booking Confirmed!",
        message: `Your booking for ${service.name} at ${
          vendor.businessName || vendor.email || "the salon"
        } on ${bookingDate} at ${bookingTime} has been confirmed.${
          staffName ? ` Your service will be provided by ${staffName}.` : ""
        }`,
        channels: ["email", "in_app"],
        emailSubject: "Booking Confirmation - Zynkio",
        data: {
          bookingId: booking._id,
          bookingDate,
          bookingTime,
          serviceName: service.name,
          vendorName: vendor.businessName || vendor.email || "Unknown",
          staffName: staffName,
          totalPrice: booking.totalPrice,
          url: `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${booking._id}`,
        },
      });

      logger.info("Customer notification created", {
        notificationId: customerNotification._id,
        recipientId: customer._id,
        recipientType: "customer",
      });

      // Send to vendor
      const vendorNotification = await this.createNotification({
        recipientId: vendor._id,
        type: "booking_confirmation",
        title: "New Booking Received",
        message: `New booking from ${customer.firstName} ${
          customer.lastName
        } for ${service.name} on ${bookingDate} at ${bookingTime}.${
          staffName ? ` Assigned to ${staffName}.` : ""
        }`,
        channels: ["email", "in_app"],
        emailSubject: "New Booking - Zynkio",
        data: {
          bookingId: booking._id,
          customerName: `${customer.firstName} ${customer.lastName}`,
          serviceName: service.name,
          bookingDate,
          bookingTime,
          staffName: staffName,
          url: `${process.env.NEXT_PUBLIC_APP_URL}/vendor-dashboard/bookings/${booking._id}`,
        },
      });

      logger.info("Vendor notification created", {
        notificationId: vendorNotification._id,
        recipientId: vendor._id,
        recipientType: "vendor",
      });

      logger.info("Booking confirmation notifications sent", {
        bookingId: booking._id,
        customerId: customer._id,
        vendorId: vendor._id,
        customerNotificationId: customerNotification._id,
        vendorNotificationId: vendorNotification._id,
      });
    } catch (error) {
      logger.error("Failed to send booking confirmation", {
        bookingId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Send payment receipt notification to customer
   */
  static async sendPaymentReceipt(orderId: string, receiptUrl?: string) {
    try {
      await connectDB();

      const Order = (await import("@/models/Order")).default;
      const order = await Order.findById(orderId).populate({
        path: "bookingId",
        populate: [
          { path: "customerId", select: "firstName lastName email phone" },
          { path: "serviceId", select: "name price duration" },
          { path: "vendorId", select: "businessName email address" },
        ],
      });

      if (!order || !order.bookingId) {
        throw new Error("Order or booking not found");
      }

      const booking = order.bookingId as any;
      const customer = booking.customerId;
      const service = booking.serviceId;
      const vendor = booking.vendorId;

      const bookingDate = format(
        new Date(booking.datetime),
        "EEEE, MMMM d, yyyy",
      );
      const bookingTime = format(new Date(booking.datetime), "h:mm a");

      await this.createNotification({
        recipientId: customer._id.toString(),
        type: "payment_confirmation",
        title: "Payment Receipt - Zynkio",
        message: `Payment of ₹${order.amount.toFixed(
          2,
        )} received for your booking of ${service.name} at ${
          vendor.businessName || vendor.email
        }.`,
        channels: ["email", "in_app"],
        emailSubject: "Payment Receipt - Zynkio",
        data: {
          orderId: order._id.toString(),
          bookingId: booking._id.toString(),
          razorpayOrderId: order.razorpayOrderId,
          razorpayPaymentId: order.razorpayPaymentId,
          amount: order.amount,
          currency: order.currency || "INR",
          paymentMethod: order.paymentMethod || "card",
          paidAt: order.createdAt,
          serviceName: service.name,
          servicePrice: service.price,
          serviceDuration: service.duration,
          vendorName: vendor.businessName || vendor.email,
          vendorAddress: vendor.address,
          bookingDate,
          bookingTime,
          receiptUrl: receiptUrl || booking.receiptUrl,
          url: `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${booking._id}`,
        },
      });

      logger.info("Payment receipt sent", {
        orderId: order._id,
        customerId: customer._id,
        amount: order.amount,
        receiptUrl,
      });
    } catch (error) {
      logger.error("Failed to send payment receipt", {
        orderId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Send booking status update notification to customer
   */
  static async sendBookingStatusUpdate(
    bookingId: string,
    oldStatus: string,
    newStatus: string,
  ) {
    try {
      await connectDB();

      const booking = await Booking.findById(bookingId)
        .populate("customerId", "firstName lastName email phone")
        .populate("vendorId", "businessName email")
        .populate("serviceId", "name price");

      if (!booking) {
        throw new Error("Booking not found");
      }

      const customer = booking.customerId as any;
      const vendor = booking.vendorId as any;
      const service = booking.serviceId as any;

      const bookingDate = format(
        new Date(booking.datetime),
        "EEEE, MMMM d, yyyy",
      );
      const bookingTime = format(new Date(booking.datetime), "h:mm a");

      // Status-specific messages
      const statusMessages: Record<string, { title: string; message: string }> =
        {
          confirmed: {
            title: "Booking Confirmed!",
            message: `Great news! ${
              vendor.businessName || vendor.email
            } has confirmed your booking for ${
              service.name
            } on ${bookingDate} at ${bookingTime}.`,
          },
          completed: {
            title: "Booking Completed",
            message: `Your booking for ${service.name} at ${
              vendor.businessName || vendor.email
            } has been marked as completed. We hope you enjoyed the service!`,
          },
          cancelled: {
            title: "Booking Cancelled",
            message: `Your booking for ${service.name} on ${bookingDate} has been cancelled by the vendor.`,
          },
          no_show: {
            title: "Booking No-Show",
            message: `Your booking for ${service.name} on ${bookingDate} was marked as no-show. Please contact the vendor if this is incorrect.`,
          },
        };

      const statusInfo = statusMessages[newStatus] ||
        statusMessages[newStatus.toLowerCase()] || {
          title: `Booking Status Updated`,
          message: `Your booking status has been changed to ${newStatus}.`,
        };

      await this.createNotification({
        recipientId: customer._id.toString(),
        type: "booking_status_update",
        title: statusInfo.title,
        message: statusInfo.message,
        channels: ["email", "in_app"],
        emailSubject: `Booking Update - Zynkio`,
        data: {
          bookingId: booking._id.toString(),
          oldStatus,
          newStatus,
          serviceName: service.name,
          vendorName: vendor.businessName || vendor.email,
          bookingDate,
          bookingTime,
          url: `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${booking._id}`,
        },
      });

      logger.info("Booking status update notification sent", {
        bookingId,
        customerId: customer._id,
        oldStatus,
        newStatus,
      });
    } catch (error) {
      logger.error("Failed to send booking status update", {
        bookingId,
        oldStatus,
        newStatus,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Send booking reminder notification
   */
  static async sendBookingReminder(bookingId: string) {
    try {
      await connectDB();

      const booking = await Booking.findById(bookingId)
        .populate("customerId", "firstName lastName email phone")
        .populate("serviceId", "name duration")
        .populate("vendorId", "businessName address");

      if (!booking || booking.reminderSent) {
        return; // Already sent or booking not found
      }

      const customer = booking.customerId;
      const service = booking.serviceId;
      const vendor = booking.vendorId;

      const bookingDate = format(
        new Date(booking.datetime),
        "EEEE, MMMM d, yyyy",
      );
      const bookingTime = format(new Date(booking.datetime), "h:mm a");

      await this.createNotification({
        recipientId: customer._id,
        type: "booking_reminder",
        title: "Upcoming Appointment Reminder",
        message: `Reminder: You have an appointment for ${service.name} at ${
          vendor.businessName || vendor.email || "the salon"
        } tomorrow (${bookingDate}) at ${bookingTime}.`,
        channels: ["email", "sms", "in_app"],
        emailSubject: "Appointment Reminder - Zynkio",
        phoneNumber: customer.phone,
        data: {
          bookingId: booking._id,
          serviceName: service.name,
          vendorName: vendor.businessName || vendor.email || "Unknown",
          bookingDate,
          bookingTime,
          url: `${process.env.NEXT_PUBLIC_APP_URL}/bookings/${booking._id}`,
        },
      });

      // Mark reminder as sent
      booking.reminderSent = true;
      await booking.save();

      logger.info("Booking reminder sent", {
        bookingId: booking._id,
        customerId: customer._id,
      });
    } catch (error) {
      logger.error("Failed to send booking reminder", {
        bookingId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Send booking cancellation notifications to vendor and customer
   */
  static async sendBookingCancellation(bookingId: string, cancelledBy: string) {
    try {
      await connectDB();

      const booking = await Booking.findById(bookingId)
        .populate("customerId", "firstName lastName email phone")
        .populate("vendorId", "businessName email")
        .populate("serviceId", "name price");

      if (!booking) {
        throw new Error("Booking not found");
      }

      const customer = booking.customerId as any;
      const vendor = booking.vendorId as any;
      const service = booking.serviceId as any;

      const bookingDate = format(
        new Date(booking.datetime),
        "EEEE, MMMM d, yyyy",
      );
      const bookingTime = format(new Date(booking.datetime), "h:mm a");

      // Determine who cancelled
      const cancelledByCustomer = cancelledBy === customer._id.toString();

      // Notify vendor (if customer cancelled)
      if (cancelledByCustomer) {
        await this.createNotification({
          recipientId: vendor._id.toString(),
          type: "booking_cancellation",
          title: "Booking Cancelled by Customer",
          message: `${customer.firstName} ${customer.lastName} cancelled their booking for ${service.name} on ${bookingDate} at ${bookingTime}.`,
          channels: ["email", "in_app"],
          emailSubject: "Booking Cancellation - Zynkio",
          data: {
            bookingId: booking._id.toString(),
            customerName: `${customer.firstName} ${customer.lastName}`,
            customerEmail: customer.email,
            serviceName: service.name,
            bookingDate,
            bookingTime,
            url: `${process.env.NEXT_PUBLIC_APP_URL}/vendor-dashboard/bookings/${booking._id}`,
          },
        });

        logger.info("Vendor notified of cancellation", {
          bookingId,
          vendorId: vendor._id,
        });
      }

      // Always notify customer (confirmation)
      await this.createNotification({
        recipientId: customer._id.toString(),
        type: "booking_cancellation",
        title: "Booking Cancellation Confirmed",
        message: `Your booking for ${service.name} at ${
          vendor.businessName || vendor.email
        } on ${bookingDate} at ${bookingTime} has been cancelled successfully.${
          booking.paymentStatus === "refund_pending"
            ? " Your refund is being processed."
            : ""
        }`,
        channels: ["email", "in_app"],
        emailSubject: "Booking Cancellation Confirmed - Zynkio",
        data: {
          bookingId: booking._id.toString(),
          serviceName: service.name,
          vendorName: vendor.businessName || vendor.email,
          bookingDate,
          bookingTime,
          paymentStatus: booking.paymentStatus,
          url: `${process.env.NEXT_PUBLIC_APP_URL}/bookings`,
        },
      });

      logger.info("Booking cancellation notifications sent", {
        bookingId,
        cancelledBy,
        customerId: customer._id,
        vendorId: vendor._id,
      });
    } catch (error) {
      logger.error("Failed to send booking cancellation notifications", {
        bookingId,
        cancelledBy,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Process pending notifications (for cron job)
   */
  static async processPendingNotifications() {
    try {
      await connectDB();

      const pendingNotifications = await (
        Notification as any
      ).getPendingNotifications();

      logger.info(
        `Processing ${pendingNotifications.length} pending notifications`,
      );

      for (const notification of pendingNotifications) {
        try {
          await this.sendNotification(notification._id.toString());
        } catch (error) {
          logger.error("Failed to process notification", {
            notificationId: notification._id,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      return { processed: pendingNotifications.length };
    } catch (error) {
      logger.error("Failed to process pending notifications", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Retry failed notifications that haven't exceeded maxRetries.
   * Uses the fixed $expr query from getFailedRetryableNotifications.
   */
  static async retryFailedNotifications() {
    try {
      await connectDB();

      const failedNotifications = await (
        Notification as any
      ).getFailedRetryableNotifications();

      logger.info(
        `Retrying ${failedNotifications.length} failed notifications`,
      );

      let succeeded = 0;
      for (const notification of failedNotifications) {
        try {
          await this.sendNotification(notification._id.toString());
          succeeded++;
        } catch (error) {
          logger.error("Failed to retry notification", {
            notificationId: notification._id,
            retryCount: notification.retryCount,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      return {
        attempted: failedNotifications.length,
        succeeded,
      };
    } catch (error) {
      logger.error("Failed to retry failed notifications", {
        error: error instanceof Error ? error.message : String(error),
      });
      return { attempted: 0, succeeded: 0 };
    }
  }

  /**
   * Get user notifications with pagination
   */
  static async getUserNotifications(
    userId: string,
    options: {
      page?: number;
      limit?: number;
      unreadOnly?: boolean;
      types?: string[];
    } = {},
  ) {
    try {
      console.log("🔍 [NOTIFICATION SERVICE] Fetching user notifications:", {
        userId,
        options,
      });

      await connectDB();

      // Validate userId is a valid ObjectId
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        logger.error("Invalid userId format in getUserNotifications", {
          userId,
        });
        console.error(
          "🔴 [NOTIFICATION SERVICE] Invalid userId format:",
          userId,
        );
        throw new Error(`Invalid userId format: ${userId}`);
      }

      const notifications = await (Notification as any).getUserNotifications(
        userId,
        options,
      );

      const unreadCount = await Notification.countDocuments({
        recipientId: userId,
        status: { $ne: "read" },
      });

      const unseenCount = await Notification.countDocuments({
        recipientId: userId,
        isSeen: false,
      });

      console.log("✅ [NOTIFICATION SERVICE] Notifications fetched:", {
        userId,
        count: notifications.length,
        unreadCount,
        unseenCount,
        page: options.page || 1,
        limit: options.limit || 20,
      });

      return {
        notifications,
        unreadCount,
        unseenCount,
        page: options.page || 1,
        limit: options.limit || 20,
      };
    } catch (error) {
      console.error(
        "🔴 [NOTIFICATION SERVICE] Failed to fetch notifications:",
        {
          userId,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        },
      );
      logger.error("Failed to get user notifications", {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId: string, userId: string) {
    try {
      await connectDB();

      const notification = await Notification.findOne({
        _id: notificationId,
        recipientId: userId,
      });

      if (!notification) {
        throw new Error("Notification not found");
      }

      await notification.markAsRead();

      logger.info("Notification marked as read", {
        notificationId,
        userId,
      });

      return notification;
    } catch (error) {
      logger.error("Failed to mark notification as read", {
        notificationId,
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Mark all notifications as seen for a user
   */
  static async markAllAsSeen(userId: string) {
    try {
      await connectDB();

      const result = await Notification.updateMany(
        { recipientId: userId, isSeen: false },
        { $set: { isSeen: true } },
      );

      logger.info("Notifications marked as seen", {
        userId,
        count: result.modifiedCount,
      });

      return {
        success: true,
        modifiedCount: result.modifiedCount,
      };
    } catch (error) {
      logger.error("Failed to mark all notifications as seen", {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Phase 4: Send admin notification for failed transfer
   * Notifies all admin users about a failed transfer requiring manual payout
   */
  static async sendAdminTransferFailureAlert(transferData: {
    bookingId: string;
    vendorId: string;
    vendorName: string;
    amount: number;
    platformCommission: number;
    vendorPayout: number;
    failureReason: string;
    transactionId?: string;
  }) {
    try {
      await connectDB();

      // Get all admin users from the Admin collection
      // Time complexity: O(N) where N = number of admin users (typically small, < 10)
      const adminUsers = await Admin.find({});

      if (adminUsers.length === 0) {
        logger.warn("No admin users found to notify about transfer failure");
        return;
      }

      logger.info("Sending transfer failure alerts to admins", {
        adminCount: adminUsers.length,
        bookingId: transferData.bookingId,
        vendorId: transferData.vendorId,
      });

      // Create notification for each admin
      const notificationPromises = adminUsers.map((admin) =>
        this.createNotification(
          {
            recipientId: admin._id.toString(),
            type: "transfer_failure_alert",
            title: "⚠️ Transfer Failed - Manual Payout Required",
            message: `Transfer of ₹${transferData.vendorPayout} to ${transferData.vendorName} failed. Reason: ${transferData.failureReason}. Please process manual payout.`,
            channels: ["email", "in_app"],
            emailSubject: `🚨 URGENT: Transfer Failure - Booking #${transferData.bookingId.slice(
              -8,
            )}`,
            data: {
              bookingId: transferData.bookingId,
              vendorId: transferData.vendorId,
              vendorName: transferData.vendorName,
              totalAmount: transferData.amount,
              platformCommission: transferData.platformCommission,
              vendorPayout: transferData.vendorPayout,
              failureReason: transferData.failureReason,
              transactionId: transferData.transactionId,
              priority: "high",
              actionRequired: true,
              actionUrl: `/admin/payouts?transaction=${transferData.transactionId}`,
            },
          },
          true, // Send immediately
        ),
      );

      await Promise.all(notificationPromises);

      logger.info("Transfer failure alerts sent to all admins", {
        adminCount: adminUsers.length,
        bookingId: transferData.bookingId,
      });
    } catch (error) {
      logger.error("Failed to send admin transfer failure alert", {
        error: error instanceof Error ? error.message : String(error),
        bookingId: transferData.bookingId,
        vendorId: transferData.vendorId,
      });
      // Don't throw - notification failure shouldn't break the payment flow
    }
  }

  /**
   * Phase 4: Send admin notification for manual payout required
   * Notifies admins when vendor doesn't have linked account
   */
  static async sendManualPayoutRequiredAlert(payoutData: {
    bookingId: string;
    vendorId: string;
    vendorName: string;
    vendorEmail: string;
    amount: number;
    platformCommission: number;
    vendorPayout: number;
    transactionId?: string;
  }) {
    try {
      await connectDB();

      // Get all admin users from the Admin collection
      // Time complexity: O(N) where N = number of admin users (typically small, < 10)
      const adminUsers = await Admin.find({});

      if (adminUsers.length === 0) {
        logger.warn(
          "No admin users found to notify about manual payout requirement",
        );
        return;
      }

      logger.info("Sending manual payout required alerts to admins", {
        adminCount: adminUsers.length,
        bookingId: payoutData.bookingId,
        vendorId: payoutData.vendorId,
      });

      // Create notification for each admin
      const notificationPromises = adminUsers.map((admin) =>
        this.createNotification(
          {
            recipientId: admin._id.toString(),
            type: "manual_payout_required",
            title: "📋 Manual Payout Required",
            message: `Vendor ${
              payoutData.vendorName
            } doesn't have a linked bank account. Manual payout of ₹${
              payoutData.vendorPayout
            } is required for booking #${payoutData.bookingId.slice(-8)}.`,
            channels: ["email", "in_app"],
            emailSubject: `Manual Payout Required - Booking #${payoutData.bookingId.slice(
              -8,
            )}`,
            data: {
              bookingId: payoutData.bookingId,
              vendorId: payoutData.vendorId,
              vendorName: payoutData.vendorName,
              vendorEmail: payoutData.vendorEmail,
              totalAmount: payoutData.amount,
              platformCommission: payoutData.platformCommission,
              vendorPayout: payoutData.vendorPayout,
              transactionId: payoutData.transactionId,
              priority: "medium",
              actionRequired: true,
              actionUrl: `/admin/payouts?transaction=${payoutData.transactionId}`,
              reason: "No linked bank account",
            },
          },
          true, // Send immediately
        ),
      );

      await Promise.all(notificationPromises);

      logger.info("Manual payout required alerts sent to all admins", {
        adminCount: adminUsers.length,
        bookingId: payoutData.bookingId,
      });
    } catch (error) {
      logger.error("Failed to send manual payout required alert", {
        error: error instanceof Error ? error.message : String(error),
        bookingId: payoutData.bookingId,
        vendorId: payoutData.vendorId,
      });
      // Don't throw - notification failure shouldn't break the payment flow
    }
  }

  /**
   * Send review reminder notification after booking is completed
   * Triggered when vendor marks appointment as completed AND payment is successful
   */
  static async sendReviewReminder(
    bookingId: string,
    customerId: string,
    salonName: string,
  ) {
    try {
      await connectDB();

      logger.info("Sending review reminder", {
        bookingId,
        customerId,
        salonName,
      });

      // Fetch the booking to get salonId (vendorId)
      const booking = await Booking.findById(bookingId).select("vendorId");
      const salonId = booking?.vendorId?.toString();

      if (!salonId) {
        logger.error("Cannot send review reminder - no salonId found", {
          bookingId,
          customerId,
        });
        return;
      }

      await this.createNotification(
        {
          recipientId: customerId,
          type: "review_reminder",
          title: "⭐ Rate Your Experience",
          message: `Your appointment at ${salonName} is complete! Please share your experience and help others find great services.`,
          channels: ["email", "in_app"],
          emailSubject: `Rate Your Visit to ${salonName}`,
          data: {
            bookingId,
            salonId, // CRITICAL: Include salonId for proper navigation
            salonName,
            priority: "medium",
            actionRequired: true,
            actionUrl: `/salon/${salonId}?bookingId=${bookingId}&showReview=true`,
            actionLabel: "Write Review",
          },
        },
        true, // Send immediately
      );

      logger.info("✅ Review reminder sent successfully", {
        bookingId,
        customerId,
        salonId,
        salonName,
      });
    } catch (error) {
      logger.error("Failed to send review reminder", {
        error: error instanceof Error ? error.message : String(error),
        bookingId,
        customerId,
        salonName,
      });
      // Don't throw - notification failure shouldn't break the booking flow
    }
  }
}
