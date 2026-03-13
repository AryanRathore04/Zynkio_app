import { NextResponse } from "next/server";
import { serverLogger as logger } from "./logger";

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public timestamp: Date;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date();

    // Maintain proper stack trace for where our error was thrown (Node.js)
    Error.captureStackTrace(this, this.constructor);

    // Log the error — use console.error so it's visible even in production
    // (next.config removeConsole excludes "error" and "warn")
    console.error(`[AppError] ${message}`, {
      statusCode: this.statusCode,
      stack: this.stack,
      isOperational: this.isOperational,
    });
    logger.error("AppError created", {
      message: this.message,
      statusCode: this.statusCode,
      stack: this.stack,
      isOperational: this.isOperational,
    });
  }
}

export class ValidationError extends AppError {
  constructor(message: string = "Invalid input data") {
    super(message, 400);
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = "Authentication required") {
    super(message, 401);
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = "Insufficient permissions") {
    super(message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = "Resource not found") {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = "Resource conflict") {
    super(message, 409);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = "Too many requests") {
    super(message, 429);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string = "Database operation failed") {
    super(message, 503);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CENTRALISED API ERROR UTILITY
//
// Usage inside any API route handler:
//
//   return apiError("User not found", 404, "USER_NOT_FOUND");
//   return apiInternalError(err, "/api/bookings");
//
// The response always contains:  { error, message, code, timestamp }
// so the frontend can read EITHER `data.error` OR `data.message`.
// ─────────────────────────────────────────────────────────────────────────────

export function apiError(
  message: string,
  status: number = 500,
  code?: string,
): NextResponse {
  const body = {
    error: message,
    message, // duplicated so frontend can read either field
    code: code ?? httpCodeName(status),
    timestamp: new Date().toISOString(),
  };
  // console.warn survives next.config removeConsole in production
  console.warn(`[API ${status}] ${code ?? ""} ${message}`);
  return NextResponse.json(body, { status });
}

/**
 * Log an unexpected error with full stack and return a safe 500 response.
 * Always use console.error so it's visible in Vercel production logs.
 */
export function apiInternalError(error: unknown, route?: string): NextResponse {
  const err = error instanceof Error ? error : new Error(String(error));
  // console.error is never stripped by removeConsole
  console.error(`[INTERNAL ERROR]${route ? ` ${route}` : ""}`, {
    message: err.message,
    name: err.name,
    stack: err.stack,
    // include MongoDB / custom codes when present
    code: (error as any)?.code,
  });
  logger.error(`Internal error${route ? ` in ${route}` : ""}`, {
    message: err.message,
    stack: err.stack,
  });
  return NextResponse.json(
    {
      error: "An unexpected error occurred. Please try again.",
      message: "An unexpected error occurred. Please try again.",
      code: "INTERNAL_ERROR",
      timestamp: new Date().toISOString(),
    },
    { status: 500 },
  );
}

/**
 * Convert any thrown value into a consistent NextResponse.
 * Handles AppError subclasses, MongoDB errors, and unknown errors.
 */
export function apiErrorFromThrown(error: unknown, route?: string): NextResponse {
  if (error instanceof AppError) {
    console.error(`[AppError]${route ? ` ${route}` : ""} (${error.statusCode}) ${error.message}`);
    return apiError(error.message, error.statusCode);
  }

  // MongoDB duplicate key
  if ((error as any)?.code === 11000) {
    console.warn(`[MongoDB 11000]${route ? ` ${route}` : ""} Duplicate key`);
    return apiError("A record with this value already exists.", 409, "DUPLICATE_KEY");
  }

  // MongoDB validation error
  if ((error as any)?.name === "ValidationError") {
    const msg = (error as any)?.message ?? "Validation failed";
    console.warn(`[MongoDB ValidationError]${route ? ` ${route}` : ""} ${msg}`);
    return apiError(msg, 400, "VALIDATION_ERROR");
  }

  // Network / connection timeouts
  const errMsg = (error as any)?.message ?? "";
  if (errMsg.includes("timeout") || errMsg.includes("ETIMEDOUT")) {
    return apiError("Service temporarily unavailable. Please try again.", 503, "TIMEOUT");
  }
  if (errMsg.includes("ECONNREFUSED") || errMsg.includes("ENOTFOUND")) {
    return apiError("Service temporarily unavailable. Please try again.", 503, "CONNECTION_ERROR");
  }

  return apiInternalError(error, route);
}

/**
 * Parse request body safely in an API route.
 * Returns { ok: true, data } or { ok: false, response } with a 400 NextResponse.
 */
export async function parseBody<T = any>(
  request: { text: () => Promise<string> },
  route?: string,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const raw = await request.text();
    if (!raw || raw.trim() === "") {
      console.warn(`[parseBody]${route ? ` ${route}` : ""} Empty request body`);
      return {
        ok: false,
        response: apiError("Request body is required.", 400, "EMPTY_BODY"),
      };
    }
    const data = JSON.parse(raw) as T;
    return { ok: true, data };
  } catch (err) {
    console.warn(`[parseBody]${route ? ` ${route}` : ""} Invalid JSON:`, (err as any)?.message);
    return {
      ok: false,
      response: apiError("Invalid JSON in request body.", 400, "INVALID_JSON"),
    };
  }
}

// Global error handler for API routes — legacy helper kept for backward compat
export function handleApiError(error: unknown): {
  message: string;
  statusCode: number;
} {
  if (error instanceof AppError) {
    return {
      message: error.message,
      statusCode: error.statusCode,
    };
  }

  console.error("[handleApiError] Unexpected error", {
    error: error instanceof Error ? error.stack : String(error),
  });
  logger.error("Unexpected error in API route", {
    error: error instanceof Error ? error.stack : String(error),
  });

  return {
    message: "Internal server error",
    statusCode: 500,
  };
}

// Type for API error responses
export interface ApiErrorResponse {
  error: string;
  message: string;
  code: string;
  timestamp: string;
}

// Map HTTP status code to a readable code string
function httpCodeName(status: number): string {
  const map: Record<number, string> = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    422: "UNPROCESSABLE_ENTITY",
    429: "RATE_LIMITED",
    500: "INTERNAL_ERROR",
    503: "SERVICE_UNAVAILABLE",
  };
  return map[status] ?? "ERROR";
}
