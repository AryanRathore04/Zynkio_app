/** @jest-environment node */
import { PATCH } from "@/app/api/bookings/[id]/route";
import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { RazorpayPaymentService } from "@/lib/razorpay-payment-service";

// Mock dependencies
jest.mock("@/lib/mongodb", () => ({
  connectDB: jest.fn(),
}));

jest.mock("@/lib/middleware", () => ({
  requireAuth: (handler: any) => handler,
}));

jest.mock("@/lib/logger", () => ({
  serverLogger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}));

jest.mock("@/lib/razorpay-payment-service", () => ({
  RazorpayPaymentService: {
    processRefund: jest.fn(),
  },
}));

jest.mock("@/lib/notification-service", () => ({
  NotificationService: {
    sendBookingCancellation: jest.fn(),
  },
}));

jest.mock("@/lib/events/admin-events", () => ({
  adminEvents: {
    emitBookingCancelled: jest.fn(),
  },
}));

// Mock Models
const mockBookingSave = jest.fn();
const mockOrderSave = jest.fn();

const mockBooking = {
  _id: new mongoose.Types.ObjectId("60d5ecb8b5c9c62b3c7c4b5e"),
  customerId: new mongoose.Types.ObjectId("60d5ecb8b5c9c62b3c7c4b5f"),
  vendorId: new mongoose.Types.ObjectId("60d5ecb8b5c9c62b3c7c4b60"),
  serviceId: new mongoose.Types.ObjectId("60d5ecb8b5c9c62b3c7c4b61"),
  status: "confirmed",
  paymentStatus: "paid",
  totalPrice: 100,
  datetime: new Date(Date.now() + 86400000), // Tomorrow
  save: mockBookingSave,
  populate: jest.fn().mockReturnThis(),
};

const mockOrder = {
  _id: new mongoose.Types.ObjectId("60d5ecb8b5c9c62b3c7c4b62"),
  bookingId: mockBooking._id,
  razorpayPaymentId: "pay_123456",
  amount: 102, // Includes platform fee
  save: mockOrderSave,
  status: "paid",
};

// Mock Mongoose models
jest.mock("@/models/Booking", () => ({
  __esModule: true,
  default: {
    findById: jest.fn().mockImplementation(() => ({
      populate: jest.fn().mockReturnThis(),
      then: (resolve: any) => resolve(mockBooking),
    })),
  },
}));

jest.mock("@/models/Order", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn().mockResolvedValue(mockOrder),
  },
}));

jest.mock("@/models/User", () => ({
    __esModule: true,
    default: {
        findById: jest.fn().mockImplementation(() => ({
            select: jest.fn().mockReturnThis(),
            lean: jest.fn().mockResolvedValue({ firstName: "Test", lastName: "User" }),
        })),
    }
}));

jest.mock("@/models/Service", () => ({
    __esModule: true,
    default: {
        findById: jest.fn().mockImplementation(() => ({
            select: jest.fn().mockReturnThis(),
            lean: jest.fn().mockResolvedValue({ name: "Test Service" }),
        })),
    }
}));


describe("Booking Cancellation Refund Integration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBooking.status = "confirmed";
    mockBooking.paymentStatus = "paid";
    mockOrder.status = "paid";
    mockBookingSave.mockResolvedValue(true);
    mockOrderSave.mockResolvedValue(true);
  });

  it("should process refund successfully when cancelling a paid booking", async () => {
    // Setup mock refund response
    (RazorpayPaymentService.processRefund as jest.Mock).mockResolvedValue({
      id: "rfnd_123456",
      amount: 10200,
      status: "processed",
    });

    const req = new NextRequest("http://localhost:3000/api/bookings/123", {
        method: "PATCH",
    });

    // Inject user into request (mocking requireAuth behavior)
    (req as any).user = {
        id: mockBooking.customerId.toString(),
        userType: "customer",
    };

    const response = await PATCH(req, { params: Promise.resolve({ id: mockBooking._id.toString() }) });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.booking.refundStatus).toBe("refunded");

    // Verify refund call
    expect(RazorpayPaymentService.processRefund).toHaveBeenCalledWith(
        "pay_123456",
        expect.objectContaining({
            amount: 10200, // 102 * 100
        })
    );

    // Verify model updates
    // Booking saved thrice: once for cancel, once for refund_pending, once for refunded
    expect(mockBookingSave).toHaveBeenCalledTimes(3);
    expect(mockBooking.paymentStatus).toBe("refunded");

    // Order saved once
    expect(mockOrderSave).toHaveBeenCalledTimes(1);
    expect(mockOrder.status).toBe("refunded");
    expect(mockOrder.refundId).toBe("rfnd_123456");
  });

  it("should handle refund failure gracefully", async () => {
    // Setup mock refund failure
    (RazorpayPaymentService.processRefund as jest.Mock).mockRejectedValue(new Error("Refund declined"));

    const req = new NextRequest("http://localhost:3000/api/bookings/123", {
        method: "PATCH",
    });

    (req as any).user = {
        id: mockBooking.customerId.toString(),
        userType: "customer",
    };

    const response = await PATCH(req, { params: Promise.resolve({ id: mockBooking._id.toString() }) });
    const data = await response.json();

    expect(response.status).toBe(200); // Still success for cancellation
    expect(data.booking.refundStatus).toBe("refund_failed");

    // Verify refund call
    expect(RazorpayPaymentService.processRefund).toHaveBeenCalled();

    // Verify model updates
    expect(mockBooking.paymentStatus).toBe("refund_failed");
    expect(mockOrder.status).toBe("refund_failed");
    expect(mockOrder.failureReason).toContain("Refund declined");
  });
});
