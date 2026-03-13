import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error(
    "Please define the MONGODB_URI environment variable inside .env.local",
  );
}

// Global is used here to maintain a cached connection across hot reloads in development
// This prevents connections growing exponentially during API Route usage
let cached = (global as any).mongoose;

if (!cached) {
  cached = (global as any).mongoose = { conn: null, promise: null };
}

import { serverLogger as logger } from "./logger";

export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000, // Reduced from 30s for faster failure
      socketTimeoutMS: 45000, // Reduced from 180s — 45s is sufficient
      maxPoolSize: 10,
      minPoolSize: 2,
      family: 4, // Use IPv4, skip trying IPv6
      tls: true,
      tlsAllowInvalidCertificates: false,
      tlsAllowInvalidHostnames: false,
    };

    cached.promise = mongoose
      .connect(MONGODB_URI, opts)
      .then((mongoose) => {
        logger.info("MongoDB connected successfully");
        return mongoose;
      })
      .catch((error) => {
        const sanitizedError =
          error instanceof Error
            ? new Error(
                error.message.replace(/\/\/([^:]+):([^@]+)@/, "//$1:***@"),
              )
            : error;
        logger.error("MongoDB connection error", {
          error: sanitizedError.message,
        });
        cached.promise = null; // Reset promise so next call retries
        throw sanitizedError;
      });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default mongoose;
