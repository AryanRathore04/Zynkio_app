import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";
import { serverLogger as logger } from "@/lib/logger";
import { requirePermission } from "@/lib/middleware";
import { PERMISSIONS } from "@/lib/permissions";
import crypto from "crypto";

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

/**
 * POST /api/vendor/payouts/connect
 * Connect vendor's bank account and create Razorpay Linked Account
 *
 * Phase 3: Step 1 - Bank Account Onboarding
 */
async function connectPayoutHandler(req: NextRequest) {
  try {
    await connectDB();

    // Get authenticated user from middleware
    const currentUser = (req as any).user;
    const userId = currentUser.id;

    // Get vendor details
    const user = await Vendor.findById(userId);
    if (!user) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    const body = await req.json();
    const {
      accountNumber,
      ifscCode,
      accountHolderName,
      bankName,
      accountType,
      upiId,
      panNumber,
      gstNumber,
    } = body;

    // Validate required fields
    if (!accountNumber || !ifscCode || !accountHolderName || !accountType) {
      return NextResponse.json(
        {
          error: "Missing required fields",
          required: [
            "accountNumber",
            "ifscCode",
            "accountHolderName",
            "accountType",
          ],
        },
        { status: 400 },
      );
    }

    // Validate account type
    if (!["savings", "current"].includes(accountType)) {
      return NextResponse.json(
        { error: "Invalid account type. Must be 'savings' or 'current'" },
        { status: 400 },
      );
    }

    // Validate IFSC code format
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!ifscRegex.test(ifscCode)) {
      return NextResponse.json(
        { error: "Invalid IFSC code format" },
        { status: 400 },
      );
    }

    // Validate PAN if provided
    if (panNumber) {
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      if (!panRegex.test(panNumber)) {
        return NextResponse.json(
          { error: "Invalid PAN number format" },
          { status: 400 },
        );
      }
    }

    logger.info("Creating Razorpay Linked Account for vendor", {
      vendorId: userId,
      email: user.email,
    });

    try {
      // Step 1: Create Razorpay Linked Account
      // Check if linked account already exists
      let linkedAccountId = user.payoutSettings?.linkedAccountId;

      if (!linkedAccountId) {
        // Create new linked account
        const linkedAccountData: any = {
          email: user.email,
          phone: user.phone || "9999999999", // Fallback
          type: "route",
          legal_business_name:
            user.businessName || `${user.firstName} ${user.lastName}`,
          business_type: gstNumber ? "partnership" : "individual",
          contact_name: accountHolderName,
          profile: {
            category: "healthcare", // Adjust based on your business
            subcategory: "clinic",
          },
        };

        // Add addresses if available
        if (user.businessAddress) {
          linkedAccountData.profile.addresses = {
            registered: {
              street1: user.businessAddress.street || "N/A",
              street2: "",
              city: user.businessAddress.city || "N/A",
              state: user.businessAddress.state || "N/A",
              postal_code: user.businessAddress.zipCode || "000000",
              country: "IN",
            },
          };
        }

        // Add legal info if PAN is provided
        if (panNumber) {
          linkedAccountData.legal_info = {
            pan: panNumber,
          };
          if (gstNumber) {
            linkedAccountData.legal_info.gst = gstNumber;
          }
        }

        const linkedAccount: any = await razorpay.accounts.create(
          linkedAccountData,
        );
        linkedAccountId = linkedAccount.id;

        logger.info("Razorpay Linked Account created", {
          linkedAccountId,
          vendorId: userId,
        });
      }

      // Step 2: Add bank account to linked account
      // Note: Razorpay SDK v2.9.6 uses stakeholder API for bank accounts
      const stakeholderData: any = {
        name: accountHolderName,
        email: user.email,
        addresses: user.businessAddress
          ? {
              residential: {
                street: user.businessAddress.street || "N/A",
                city: user.businessAddress.city || "N/A",
                state: user.businessAddress.state || "N/A",
                postal_code: user.businessAddress.zipCode || "000000",
                country: "in",
              },
            }
          : undefined,
      };

      // Add bank account via stakeholder
      stakeholderData.bank_account = {
        ifsc_code: ifscCode,
        account_number: accountNumber,
        beneficiary_name: accountHolderName,
      };

      // Create stakeholder with bank account
      const stakeholder: any = await razorpay.stakeholders.create(
        linkedAccountId,
        stakeholderData,
      );

      logger.info("Bank account added to Linked Account", {
        linkedAccountId,
        stakeholderId: stakeholder.id,
        vendorId: userId,
      });

      // Step 3: Store encrypted account details
      // Only store last 4 digits of account number for display
      const last4Digits = accountNumber.slice(-4);

      // Update vendor's payout settings
      const updatedUser = await Vendor.findByIdAndUpdate(
        userId,
        {
          $set: {
            payoutSettings: {
              linkedAccountId,
              accountNumber: `****${last4Digits}`, // Only last 4 digits
              ifscCode,
              accountHolderName,
              bankName: bankName || "Unknown",
              accountType,
              upiId: upiId || undefined,
              panNumber: panNumber || undefined,
              gstNumber: gstNumber || undefined,
              isVerified: true, // Verified via Razorpay
              verifiedAt: new Date(),
              lastUpdated: new Date(),
            },
          },
        },
        { new: true },
      );

      logger.info("Vendor payout settings updated", {
        vendorId: userId,
        linkedAccountId,
      });

      return NextResponse.json({
        success: true,
        message: "Bank account connected successfully",
        data: {
          linkedAccountId,
          accountNumber: `****${last4Digits}`,
          ifscCode,
          accountHolderName,
          bankName: bankName || "Unknown",
          accountType,
          isVerified: true,
          verifiedAt: new Date(),
        },
      });
    } catch (razorpayError: any) {
      logger.error("Razorpay Linked Account creation failed", {
        error: razorpayError.message,
        statusCode: razorpayError.statusCode,
        vendorId: userId,
      });

      // Handle specific Razorpay errors
      if (razorpayError.statusCode === 400) {
        return NextResponse.json(
          {
            error: "Invalid bank account details",
            ...(process.env.NODE_ENV !== "production" && { details: razorpayError.error?.description || razorpayError.message }),
          },
          { status: 400 },
        );
      }

      throw razorpayError; // Re-throw for general error handler
    }
  } catch (error: any) {
    logger.error("Error connecting bank account", {
      error: error.message,
      stack: error.stack,
    });

    return NextResponse.json(
      {
        error: "Failed to connect bank account",
        ...(process.env.NODE_ENV !== "production" && { details: error.message }),
      },
      { status: 500 },
    );
  }
}

/**
 * GET /api/vendor/payouts/connect
 * Get vendor's current payout settings
 */
async function getPayoutSettingsHandler(req: NextRequest) {
  try {
    await connectDB();

    // Get authenticated user from middleware
    const currentUser = (req as any).user;
    const userId = currentUser.id;

    // Get vendor's payout settings
    const user = await Vendor.findById(userId).select("payoutSettings");
    if (!user) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    if (!user.payoutSettings) {
      return NextResponse.json({
        success: true,
        data: null,
        message: "No payout settings configured",
      });
    }

    // Return safe payout settings (without sensitive data)
    return NextResponse.json({
      success: true,
      data: {
        accountNumber: user.payoutSettings.accountNumber, // Already masked
        ifscCode: user.payoutSettings.ifscCode,
        accountHolderName: user.payoutSettings.accountHolderName,
        bankName: user.payoutSettings.bankName,
        accountType: user.payoutSettings.accountType,
        upiId: user.payoutSettings.upiId,
        isVerified: user.payoutSettings.isVerified,
        verifiedAt: user.payoutSettings.verifiedAt,
        lastUpdated: user.payoutSettings.lastUpdated,
      },
    });
  } catch (error: any) {
    logger.error("Error fetching payout settings", {
      error: error.message,
      stack: error.stack,
    });

    return NextResponse.json(
      {
        error: "Failed to fetch payout settings",
        ...(process.env.NODE_ENV !== "production" && { details: error.message }),
      },
      { status: 500 },
    );
  }
}

// Export wrapped handlers
export const POST = requirePermission(
  PERMISSIONS.MANAGE_OWN_SERVICES,
  connectPayoutHandler,
);
export const GET = requirePermission(
  PERMISSIONS.MANAGE_OWN_SERVICES,
  getPayoutSettingsHandler,
);
