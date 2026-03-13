/**
 * @jest-environment node
 */
import { POST } from "@/app/api/vendor/images/route";
import { NextResponse } from "next/server";

// Mock dependencies
jest.mock("@/lib/mongodb", () => ({
  connectDB: jest.fn(),
}));

jest.mock("@/lib/middleware", () => ({
  verifyAuth: jest.fn(),
}));

jest.mock("@/lib/logger", () => ({
  serverLogger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("@/models/Vendor", () => ({
  findById: jest.fn(),
  updateOne: jest.fn(),
}));

// Import mocks to control them
import { verifyAuth } from "@/lib/middleware";
import Vendor from "@/models/Vendor";

describe("Image Upload Optimization Benchmark", () => {
  let mockVendor;

  beforeEach(() => {
    jest.clearAllMocks();

    // Default mock setup
    (verifyAuth as jest.Mock).mockResolvedValue({
      id: "vendor123",
      userType: "vendor",
    });

    mockVendor = {
      images: [],
      save: jest.fn(),
    };

    (Vendor.findById as jest.Mock).mockReturnValue({
      select: jest.fn().mockResolvedValue(mockVendor),
    });

    (Vendor.updateOne as jest.Mock).mockResolvedValue({
      matchedCount: 1,
      modifiedCount: 1,
    });
  });

  // Helper to create a mock file with a controlled delay
  const createMockFile = (name: string, delayMs: number = 0) => {
    const file = new File(["dummy content"], name, { type: "image/jpeg" });

    // Spy on arrayBuffer to inject delay and track calls
    const originalArrayBuffer = file.arrayBuffer.bind(file);
    jest.spyOn(file, "arrayBuffer").mockImplementation(async () => {
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      return originalArrayBuffer();
    });

    // Mock size property
    Object.defineProperty(file, 'size', { value: 1024 });

    return file;
  };

  test("Optimization: Parallel processing is faster than serial sum", async () => {
    const delayPerFile = 100;
    const fileCount = 3;
    const files = Array.from({ length: fileCount }, (_, i) =>
      createMockFile(`image${i}.jpg`, delayPerFile)
    );

    const formData = new FormData();
    files.forEach(f => formData.append("images", f));

    const request = {
      formData: jest.fn().mockResolvedValue(formData),
    } as unknown as Request;

    const startTime = Date.now();
    await POST(request as any);
    const endTime = Date.now();
    const duration = endTime - startTime;

    // In parallel, it should be close to the max single delay (100ms) + overhead.
    // It should definitively be LESS than sum (300ms).
    expect(duration).toBeLessThan(delayPerFile * fileCount * 0.8); // Significantly less than serial
  });

  test("Optimization: Skips file processing when DB limit is reached", async () => {
    // Setup vendor to be at limit
    mockVendor.images = ["1", "2", "3", "4", "5", "6"];
    (Vendor.findById as jest.Mock).mockReturnValue({
        select: jest.fn().mockResolvedValue(mockVendor),
    });

    const file = createMockFile("newimage.jpg", 0);
    const arrayBufferSpy = jest.spyOn(file, "arrayBuffer");

    const formData = new FormData();
    formData.append("images", file);

    const request = {
      formData: jest.fn().mockResolvedValue(formData),
    } as unknown as Request;

    const response = await POST(request as any);
    const data = await response.json();

    // Verify we got the error about limit
    expect(response.status).toBe(400);
    expect(data.error).toMatch(/delete.*existing image/);

    // CRITICAL: verify that we SAVED time by NOT processing the file
    expect(arrayBufferSpy).not.toHaveBeenCalled();
  });

  test("Optimization: Fails fast if any file is invalid", async () => {
    // Setup vendor to allow upload
    mockVendor.images = [];
    (Vendor.findById as jest.Mock).mockReturnValue({
        select: jest.fn().mockResolvedValue(mockVendor),
    });

    const file1 = createMockFile("valid.jpg", 10);
    const file2 = new File(["bad content"], "bad.txt", { type: "text/plain" });

    const formData = new FormData();
    formData.append("images", file1);
    formData.append("images", file2);

    const request = {
      formData: jest.fn().mockResolvedValue(formData),
    } as unknown as Request;

    const response = await POST(request as any);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toMatch(/Invalid file type/);
  });
});
