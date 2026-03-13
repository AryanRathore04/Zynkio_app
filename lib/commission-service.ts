/**
 * Commission Service - Single Source of Truth for Pricing & Commission Calculations
 *
 * PRICING MODEL (Indian market):
 *   Display Price → Discount → Discounted Price → GST (18%) → Customer Pays
 *   Commission (20% of customer pays) → GST on commission (18%) → Vendor Payout
 *
 * Example:
 *   Display price: ₹1500, Discount: 30% → ₹450 off → Discounted = ₹1050
 *   GST 18% on ₹1050 = ₹189 → Customer pays ₹1239
 *   Commission 20% of ₹1239 = ₹247.80
 *   GST on commission 18% of ₹247.80 = ₹44.60
 *   Total platform deduction = ₹292.40
 *   Vendor receives = ₹946.60
 *
 * This service centralizes all commission-related logic to ensure consistency
 * across admin dashboard, vendor dashboard, analytics, and payment flows.
 */

import mongoose from "mongoose";
import { connectDB } from "./mongodb";
import { serverLogger as logger } from "./logger";

// Default commission rate (as percentage, e.g., 20 means 20%)
const DEFAULT_COMMISSION_RATE = 20;

// GST rate (18% in India)
const GST_RATE = 18;

/**
 * Full pricing breakdown returned by the pricing engine.
 * All monetary values are in rupees (₹), rounded to 2 decimal places.
 */
export interface PricingBreakdown {
  /** The actual service value / base price set by vendor */
  basePrice: number;
  /** The display price shown to customer (may equal basePrice if no markup) */
  displayPrice: number;
  /** Discount percentage applied (0-100) */
  discountPercent: number;
  /** Discount amount in rupees */
  discountAmount: number;
  /** Price after discount (displayPrice - discountAmount) */
  discountedPrice: number;
  /** GST rate applied (e.g. 18) */
  gstRate: number;
  /** GST amount on discounted price */
  gstAmount: number;
  /** Final amount customer pays (discountedPrice + gstAmount) */
  customerPayable: number;
  /** Platform commission rate (e.g. 20) */
  commissionRate: number;
  /** Platform commission amount */
  commissionAmount: number;
  /** GST on platform commission */
  commissionGst: number;
  /** Total platform deduction (commission + commission GST) */
  totalPlatformDeduction: number;
  /** Amount vendor receives (customerPayable - totalPlatformDeduction) */
  vendorPayout: number;
}

export interface CommissionConfig {
  vendorId?: string;
  commissionRate: number;
  commissionType: "percentage" | "flat_fee";
  isActive: boolean;
  effectiveFrom: Date;
  effectiveTo?: Date;
}

export class CommissionService {
  private static instance: CommissionService;

  private constructor() {}

  /**
   * Get singleton instance
   */
  static getInstance(): CommissionService {
    if (!CommissionService.instance) {
      CommissionService.instance = new CommissionService();
    }
    return CommissionService.instance;
  }

  /**
   * Get the default commission rate for the platform
   */
  getDefaultCommissionRate(): number {
    return DEFAULT_COMMISSION_RATE;
  }

  /**
   * Get the GST rate
   */
  getGstRate(): number {
    return GST_RATE;
  }

  /**
   * Round to 2 decimal places (financial rounding)
   */
  private round2(value: number): number {
    return Math.round(value * 100) / 100;
  }

  /**
   * Calculate platform commission (taken from vendor)
   * @param amount - Total amount customer pays
   * @param rate - Commission rate (percentage or flat amount)
   * @param type - Type of commission ("percentage" or "flat_fee")
   */
  calculateCommission(
    amount: number,
    rate: number = DEFAULT_COMMISSION_RATE,
    type: "percentage" | "flat_fee" = "percentage",
  ): number {
    if (type === "percentage") {
      return this.round2((amount * rate) / 100);
    }
    return this.round2(rate);
  }

  /**
   * Calculate vendor payout (after commission + commission GST)
   */
  calculateVendorPayout(
    customerPayable: number,
    commissionRate: number = DEFAULT_COMMISSION_RATE,
  ): number {
    const commission = this.calculateCommission(customerPayable, commissionRate, "percentage");
    const commissionGst = this.round2(commission * (GST_RATE / 100));
    return this.round2(customerPayable - commission - commissionGst);
  }

  /**
   * Get vendor share multiplier (accounting for commission + GST on commission)
   * e.g., for 20% commission + 18% GST on commission:
   *   deduction = 0.20 + (0.20 * 0.18) = 0.236
   *   vendor share = 1 - 0.236 = 0.764
   */
  getVendorShareMultiplier(
    commissionRate: number = DEFAULT_COMMISSION_RATE,
  ): number {
    const commFraction = commissionRate / 100;
    const deduction = commFraction + commFraction * (GST_RATE / 100);
    return 1 - deduction;
  }

  /**
   * Get commission rate for a specific vendor
   * Checks for vendor-specific config first, then falls back to default
   */
  async getVendorCommissionRate(vendorId: string): Promise<number> {
    try {
      await connectDB();
      const { CommissionConfig } = await import("@/models/Transaction");

      const config = await CommissionConfig.findOne({
        vendorId: new mongoose.Types.ObjectId(vendorId),
        isActive: true,
        effectiveFrom: { $lte: new Date() },
        $or: [
          { effectiveTo: { $exists: false } },
          { effectiveTo: null },
          { effectiveTo: { $gte: new Date() } },
        ],
      }).sort({ effectiveFrom: -1 });

      if (config) {
        logger.info("Using vendor-specific commission rate", {
          vendorId,
          rate: config.commissionRate,
        });
        return config.commissionRate;
      }
    } catch (error) {
      logger.warn("Failed to fetch vendor commission config, using default", {
        vendorId,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return DEFAULT_COMMISSION_RATE;
  }

  /**
   * ===================================================================
   * CORE PRICING ENGINE — Single Source of Truth
   * ===================================================================
   * Calculates the full pricing breakdown for a booking/service.
   *
   * @param displayPrice - The price shown to customer (set by vendor)
   * @param discountPercent - Discount percentage (0-100), from coupon or vendor offer
   * @param commissionRate - Platform commission rate (default 20%)
   * @param basePrice - Optional actual service value (defaults to displayPrice)
   * @returns Full PricingBreakdown object
   */
  calculateFullPricing(
    displayPrice: number,
    discountPercent: number = 0,
    commissionRate: number = DEFAULT_COMMISSION_RATE,
    basePrice?: number,
  ): PricingBreakdown {
    const actualBasePrice = basePrice ?? displayPrice;

    // Step 1: Apply discount
    const clampedDiscount = Math.max(0, Math.min(100, discountPercent));
    const discountAmount = this.round2(displayPrice * (clampedDiscount / 100));
    const discountedPrice = this.round2(displayPrice - discountAmount);

    // Step 2: Calculate GST on discounted price
    const gstAmount = this.round2(discountedPrice * (GST_RATE / 100));

    // Step 3: Customer payable = discounted price + GST
    const customerPayable = this.round2(discountedPrice + gstAmount);

    // Step 4: Platform commission on customer payable
    const commissionAmount = this.round2(customerPayable * (commissionRate / 100));

    // Step 5: GST on platform commission
    const commissionGst = this.round2(commissionAmount * (GST_RATE / 100));

    // Step 6: Total platform deduction
    const totalPlatformDeduction = this.round2(commissionAmount + commissionGst);

    // Step 7: Vendor payout
    const vendorPayout = this.round2(customerPayable - totalPlatformDeduction);

    return {
      basePrice: this.round2(actualBasePrice),
      displayPrice: this.round2(displayPrice),
      discountPercent: clampedDiscount,
      discountAmount,
      discountedPrice,
      gstRate: GST_RATE,
      gstAmount,
      customerPayable,
      commissionRate,
      commissionAmount,
      commissionGst,
      totalPlatformDeduction,
      vendorPayout,
    };
  }

  /**
   * Calculate pricing with a fixed discount amount (instead of percentage).
   * Converts to percentage internally for consistency.
   */
  calculateFullPricingWithFixedDiscount(
    displayPrice: number,
    fixedDiscountAmount: number = 0,
    commissionRate: number = DEFAULT_COMMISSION_RATE,
    basePrice?: number,
  ): PricingBreakdown {
    // Convert fixed amount to percentage for the core engine
    const discountPercent = displayPrice > 0
      ? Math.min(100, (fixedDiscountAmount / displayPrice) * 100)
      : 0;
    return this.calculateFullPricing(displayPrice, discountPercent, commissionRate, basePrice);
  }

  /**
   * BACKWARD COMPATIBLE: Calculate complete booking pricing breakdown
   * This wraps the new pricing engine but returns the legacy format
   * used by the booking creation flow.
   */
  calculateBookingPricing(
    servicePrice: number,
    discountAmount: number = 0,
  ): {
    basePrice: number;
    platformFee: number;
    subtotal: number;
    discount: number;
    totalPrice: number;
    originalPrice: number;
    // New GST fields
    gstAmount: number;
    gstRate: number;
    discountedPrice: number;
    customerPayable: number;
    commissionAmount: number;
    commissionGst: number;
    totalPlatformDeduction: number;
    vendorPayout: number;
  } {
    const pricing = this.calculateFullPricingWithFixedDiscount(
      servicePrice,
      discountAmount,
    );

    return {
      basePrice: pricing.displayPrice,
      platformFee: 0, // No separate platform fee — absorbed into commission model
      subtotal: pricing.displayPrice,
      discount: pricing.discountAmount,
      totalPrice: pricing.customerPayable, // Customer pays this
      originalPrice: pricing.displayPrice, // Price before discount
      // New detailed fields
      gstAmount: pricing.gstAmount,
      gstRate: pricing.gstRate,
      discountedPrice: pricing.discountedPrice,
      customerPayable: pricing.customerPayable,
      commissionAmount: pricing.commissionAmount,
      commissionGst: pricing.commissionGst,
      totalPlatformDeduction: pricing.totalPlatformDeduction,
      vendorPayout: pricing.vendorPayout,
    };
  }

  /**
   * Calculate revenue breakdown for a booking
   */
  calculateRevenueBreakdown(
    totalAmount: number,
    commissionRate: number = DEFAULT_COMMISSION_RATE,
  ): {
    totalAmount: number;
    platformCommission: number;
    vendorPayout: number;
    commissionRate: number;
    commissionGst: number;
    totalPlatformDeduction: number;
  } {
    const platformCommission = this.calculateCommission(
      totalAmount,
      commissionRate,
      "percentage",
    );
    const commissionGst = this.round2(platformCommission * (GST_RATE / 100));
    const totalPlatformDeduction = this.round2(platformCommission + commissionGst);
    const vendorPayout = this.round2(totalAmount - totalPlatformDeduction);

    return {
      totalAmount,
      platformCommission,
      vendorPayout,
      commissionRate,
      commissionGst,
      totalPlatformDeduction,
    };
  }

  /**
   * Calculate net revenue for vendor (from gross revenue)
   * Used by vendor analytics
   */
  calculateVendorNetRevenue(
    grossRevenue: number,
    commissionRate: number = DEFAULT_COMMISSION_RATE,
  ): number {
    return this.round2(
      grossRevenue * this.getVendorShareMultiplier(commissionRate),
    );
  }

  /**
   * Reverse-calculate gross revenue from net revenue
   * Used by vendor dashboard when displaying breakdown
   */
  calculateGrossFromNet(
    netRevenue: number,
    commissionRate: number = DEFAULT_COMMISSION_RATE,
  ): number {
    const multiplier = this.getVendorShareMultiplier(commissionRate);
    return multiplier > 0 ? this.round2(netRevenue / multiplier) : 0;
  }
}

// Export singleton instance
export const commissionService = CommissionService.getInstance();
