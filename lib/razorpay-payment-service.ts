/**
 * Razorpay Payment Service
 * Handles payments and refunds via Razorpay Standard
 */

import { serverLogger as logger } from "@/lib/logger";

let razorpayInstance: any = null;

function getRazorpayInstance(): any {
  if (!razorpayInstance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error(
        "Razorpay credentials not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env",
      );
    }

    // Dynamically import Razorpay to avoid build issues
    try {
      const Razorpay = require("razorpay");
      razorpayInstance = new Razorpay({
        key_id: keyId,
        key_secret: keySecret,
      });
    } catch (error) {
      logger.error("Razorpay module not installed. Run: npm install razorpay");
      throw new Error("Razorpay module not found. Please install it first.");
    }
  }

  return razorpayInstance;
}

export interface RazorpayRefundOptions {
  amount?: number; // Amount in paise. If not passed, full amount is refunded.
  speed?: "normal" | "optimum";
  notes?: Record<string, any>;
  receipt?: string;
}

export interface RazorpayRefundResponse {
  id: string;
  entity: string;
  amount: number;
  currency: string;
  payment_id: string;
  notes: any;
  receipt?: string;
  acquirer_data?: any;
  created_at: number;
  batch_id?: string;
  status: string;
  speed_processed: string;
  speed_requested: string;
}

export class RazorpayPaymentService {
  /**
   * Process a refund for a payment
   */
  static async processRefund(
    paymentId: string,
    options: RazorpayRefundOptions = {},
  ): Promise<RazorpayRefundResponse> {
    try {
      const razorpay = getRazorpayInstance();

      logger.info("Initiating Razorpay refund", {
        paymentId,
        amount: options.amount,
        receipt: options.receipt,
      });

      // The razorpay-node SDK signature: razorpay.payments.refund(paymentId, options)
      const refund = await razorpay.payments.refund(paymentId, options);

      logger.info("Razorpay refund initiated successfully", {
        refundId: refund.id,
        paymentId: refund.payment_id,
        status: refund.status,
        amount: refund.amount,
      });

      return refund as RazorpayRefundResponse;
    } catch (error: any) {
      logger.error("Razorpay refund failed", {
        error: error.message,
        description: error.error?.description,
        paymentId,
        amount: options.amount,
      });

      const errorMsg = error.error?.description || error.message;
      throw new Error(`Razorpay refund failed: ${errorMsg}`);
    }
  }

  /**
   * Fetch a refund details
   */
  static async fetchRefund(refundId: string): Promise<RazorpayRefundResponse> {
    try {
      const razorpay = getRazorpayInstance();
      const refund = await razorpay.refunds.fetch(refundId);
      return refund as RazorpayRefundResponse;
    } catch (error: any) {
      logger.error("Failed to fetch Razorpay refund", {
        error: error.message,
        refundId,
      });
      throw new Error(`Failed to fetch refund: ${error.message}`);
    }
  }
}
