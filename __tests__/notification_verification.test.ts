/** @jest-environment node */
import { NotificationService } from "@/lib/notification-service";
import Notification from "@/models/Notification";
import User from "@/models/User";
import mongoose from "mongoose";

// Mock the models
jest.mock("@/models/Notification", () => {
  return {
    __esModule: true,
    default: {
      updateMany: jest.fn(),
      countDocuments: jest.fn(),
      getUserNotifications: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
    }
  };
});
jest.mock("@/models/User");
jest.mock("@/lib/mongodb", () => ({
  connectDB: jest.fn().mockResolvedValue(true),
}));
jest.mock("@/lib/logger", () => ({
  serverLogger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}));

describe("Notification Verification (Mocked)", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("should mark all as seen", async () => {
        const userId = "507f1f77bcf86cd799439011";

        // Mock updateMany
        (Notification.updateMany as jest.Mock).mockResolvedValue({
            modifiedCount: 5,
            acknowledged: true,
            matchedCount: 5
        });

        const result = await NotificationService.markAllAsSeen(userId);

        expect(Notification.updateMany).toHaveBeenCalledWith(
            { recipientId: userId, isSeen: false },
            { $set: { isSeen: true } }
        );
        expect(result.modifiedCount).toBe(5);
    });

    it("should return unseen count in getUserNotifications", async () => {
        const userId = "507f1f77bcf86cd799439011";

        // Mock getUserNotifications static method on Model
        (Notification as any).getUserNotifications.mockResolvedValue([
            { _id: "1", title: "Test" }
        ]);

        // Mock countDocuments
        (Notification.countDocuments as jest.Mock)
            .mockResolvedValueOnce(2) // unreadCount
            .mockResolvedValueOnce(3); // unseenCount

        const result = await NotificationService.getUserNotifications(userId);

        expect(Notification.countDocuments).toHaveBeenNthCalledWith(1, {
            recipientId: userId,
            status: { $ne: "read" }
        });

        expect(Notification.countDocuments).toHaveBeenNthCalledWith(2, {
            recipientId: userId,
            isSeen: false
        });

        expect(result.unseenCount).toBe(3);
    });
});
