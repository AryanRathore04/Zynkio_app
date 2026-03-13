import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  hashPassword,
  generateAccessToken,
  generateRefreshToken,
  createRefreshTokenCookie,
} from "@/lib/auth";
import { withRateLimit } from "@/lib/middleware";
import {
  registerSchema,
  validateInput,
  sanitizeObject,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

async function registerHandler(request: Request) {
  // Verify critical environment variables are present (logged in Vercel)
  if (!process.env.MONGODB_URI) {
    console.error("🔴 [REGISTER] CRITICAL: MONGODB_URI environment variable is not set!");
    return NextResponse.json(
      { error: "Server configuration error", message: "Server configuration error. Please contact support." },
      { status: 500 },
    );
  }
  if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
    console.error("🔴 [REGISTER] CRITICAL: JWT_SECRET or JWT_REFRESH_SECRET is not set!", {
      hasJwtSecret: !!process.env.JWT_SECRET,
      hasJwtRefreshSecret: !!process.env.JWT_REFRESH_SECRET,
    });
    return NextResponse.json(
      { error: "Server configuration error", message: "Server configuration error. Please contact support." },
      { status: 500 },
    );
  }

  console.warn("🔵 [REGISTER] Starting registration process...");
  try {
    // Read raw body and parse safely to handle PowerShell/curl quoting issues
    const rawBody = await request.text();
    console.warn(
      "🔵 [REGISTER] Raw request body received:",
      rawBody ? "[DATA PRESENT]" : "[EMPTY BODY]",
    );
    let requestData: any = {};
    try {
      requestData = rawBody ? JSON.parse(rawBody) : {};
      console.warn(
        "🔵 [REGISTER] JSON parsing successful. Fields received:",
        Object.keys(requestData),
      );
    } catch (parseError) {
      console.error("🔴 [REGISTER] JSON parsing failed:", parseError);
      console.warn(
        "[auth/register] Failed to parse JSON body. Raw body:",
        rawBody,
      );
      return NextResponse.json({ error: "Invalid JSON body", message: "Invalid JSON body" }, { status: 400 });
    }
    // Sanitize all fields EXCEPT password — passwords must never be HTML-encoded
    // before hashing (it corrupts the credential and breaks sign-in for passwords
    // containing &, ', ", <, > characters).
    const { password: rawPassword, ...nonPasswordData } = requestData;
    const sanitizedData = {
      ...sanitizeObject(nonPasswordData),
      password: rawPassword, // pass raw password straight to Zod/bcrypt
    };

    // Validate input
    console.warn("🔵 [REGISTER] Starting input validation...");
    const validation = validateInput(registerSchema, sanitizedData);
    if (!validation.success) {
      console.error("🔴 [REGISTER] Validation failed:", validation.error);
      return NextResponse.json(
        { error: "Validation failed", message: validation.error },
        { status: 400 },
      );
    }
    console.warn("🟢 [REGISTER] Input validation successful");

    const {
      email,
      password,
      userType,
      firstName,
      lastName,
      businessName,
      businessType,
      businessAddress,
      city,
      description,
      phone,
      kycDocuments, // NEW: KYC documents for vendors
    } = validation.data;

    console.warn("🔵 [REGISTER] Registration data:", {
      email: email.toLowerCase(),
      userType,
      firstName,
      lastName,
      phone: phone || "N/A",
      businessName: businessName || "N/A",
      businessType: businessType || "N/A",
      city: city || "N/A",
      hasPassword: !!password,
      hasKycDocuments: !!kycDocuments,
    });

    // No test-user shortcuts here; always persist to the database.

    // Connect to database with error handling
    console.warn("🔵 [REGISTER] Connecting to database...");
    try {
      await connectDB();
      console.warn("🟢 [REGISTER] Database connection established");
    } catch (dbError: any) {
      console.error("🔴 [REGISTER] Database connection failed:", dbError?.message || dbError);
      return NextResponse.json(
        {
          error: "Service temporarily unavailable",
          message: "Service temporarily unavailable. Please try again later.",
          code: "DATABASE_CONNECTION_ERROR",
          timestamp: new Date().toISOString(),
        },
        { status: 503 },
      );
    }

    // Import the helper to check email across all collections
    const { emailExists, createUser } = await import("@/lib/user-model-utils");

    const isDev = process.env.NODE_ENV !== "production";

    // Check if user already exists in any collection
    console.warn("🔵 [REGISTER] Checking for existing user with email:", email.toLowerCase());
    const userExists = await emailExists(email.toLowerCase());
    if (userExists) {
      console.warn("🔴 [REGISTER] User already exists with this email");
      return NextResponse.json(
        {
          error: "An account with this email already exists.",
          message: "An account with this email already exists. Please sign in or use a different email.",
          code: "EMAIL_ALREADY_REGISTERED",
          timestamp: new Date().toISOString(),
        },
        { status: 400 },
      );
    }
    console.warn(
      "🟢 [REGISTER] Email available, proceeding with user creation...",
    );

    // Hash password
    console.warn("🔵 [REGISTER] Hashing password...");
    const hashedPassword = await hashPassword(password);
    console.warn("🟢 [REGISTER] Password hashed successfully");

    // Create user
    const userDataToCreate: any = {
      firstName,
      lastName,
      email: email.toLowerCase(),
      password: hashedPassword,
      userType,
      phone,
      verified: false,
      status: userType === "vendor" ? "pending_approval" : "active",
      authProvider: "email", // NEW: Track auth method
    };

    // Add vendor-specific fields
    if (userType === "vendor") {
      userDataToCreate.businessName = businessName;
      userDataToCreate.businessType = businessType;
      userDataToCreate.description = description;
      
      // NEW: Required vendor gating fields
      userDataToCreate.phoneVerified = false;
      userDataToCreate.vendorStatus = "inactive";
      userDataToCreate.kycStatus = "not_started";

      // Create business address object if address or city provided
      if (businessAddress || city) {
        userDataToCreate.businessAddress = {
          street: businessAddress || "",
          city: city || "",
          state: "",
          zipCode: "",
        };
      }
    }

    console.warn("🔵 [REGISTER] Creating new user in database...", {
      email: userDataToCreate.email,
      userType: userDataToCreate.userType,
      status: userDataToCreate.status,
      hasBusinessFields: userType === "vendor",
    });

    // Create user in the appropriate collection based on userType
    const newUser = await createUser(userDataToCreate, userType);
    console.warn(
      "🟢 [REGISTER] User created successfully with ID:",
      newUser._id.toString(),
    );

    // Generate tokens
    const payload = {
      id: newUser._id.toString(),
      email: newUser.email,
      phone: newUser.phone, // Include phone if available
      userType: userType, // Use the userType from the registration data
    };
    console.warn(
      "🔵 [REGISTER] Generating access and refresh tokens for user:",
      newUser._id.toString(),
    );
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);
    console.warn("🟢 [REGISTER] Tokens generated successfully");

    // Save refresh token to user record
    console.warn("🔵 [REGISTER] Saving refresh token to user record...");
    newUser.refreshToken = refreshToken;
    await newUser.save();
    console.warn("🟢 [REGISTER] Refresh token saved to database");

    // Create notification for admin if vendor registered
    if (userType === "vendor") {
      try {
        console.warn(
          "🔵 [REGISTER] Creating admin notification for new vendor signup...",
        );
        const { NotificationService } =
          await import("@/lib/notification-service");

        // Get all admin users to notify
        const User = (await import("../../../../models/User")).default;
        const adminUsers = await User.find({ userType: "admin" });

        // Create notification for each admin
        for (const admin of adminUsers) {
          await NotificationService.createNotification(
            {
              recipientId: admin._id.toString(),
              type: "system_announcement",
              title: "🆕 New Vendor Signup",
              message: `${firstName} ${lastName} (${businessName || email}) has signed up as a business partner and is awaiting approval.`,
              channels: ["in_app", "email"],
              data: {
                vendorId: newUser._id.toString(),
                vendorName: `${firstName} ${lastName}`,
                businessName: businessName || email,
                email: email.toLowerCase(),
                registeredAt: new Date().toISOString(),
              },
            },
            false,
          ); // Don't send email immediately, just save to DB
        }

        console.warn(
          "🟢 [REGISTER] Admin notification created for vendor signup",
        );
      } catch (notificationError) {
        console.error(
          "🔴 [REGISTER] Failed to create admin notification:",
          notificationError,
        );
        // Don't fail registration if notification fails
      }
    }

    // Create HttpOnly cookie for refresh token
    console.warn("🔵 [REGISTER] Creating HttpOnly refresh token cookie...");
    const refreshCookie = createRefreshTokenCookie(refreshToken);

    // Return success without sensitive information
    const safeUser = newUser.toSafeObject
      ? newUser.toSafeObject()
      : {
          _id: newUser._id,
          email: newUser.email,
          firstName: newUser.firstName,
          lastName: newUser.lastName,
          phone: newUser.phone,
          verified: newUser.verified,
          status: newUser.status,
          businessName: newUser.businessName,
          businessType: newUser.businessType,
          businessAddress: newUser.businessAddress,
          description: newUser.description,
        };
    if (isDev) {
      console.warn("🔵 [REGISTER] Preparing successful response for user:", {
        userId: safeUser._id,
        email: safeUser.email,
        userType: safeUser.userType,
        status: safeUser.status,
      });
      console.warn("🔵 [REGISTER] Setting refresh token cookie:", {
        cookieAttributes: refreshCookie.split(";").map((attr) => attr.trim()),
        isProduction: process.env.NODE_ENV === "production",
      });
    }

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: safeUser._id,
          email: safeUser.email,
          userType: userType, // Use the userType from registration data
          firstName: safeUser.firstName,
          lastName: safeUser.lastName,
          phone: safeUser.phone,
          businessName: safeUser.businessName,
          businessType: safeUser.businessType,
          businessAddress: safeUser.businessAddress,
          description: safeUser.description,
          status: safeUser.status,
          onboardingCompleted: safeUser.onboardingCompleted || false,
          // Include vendor gating fields so frontend routing works immediately
          ...(userType === "vendor" && {
            phoneVerified: false,
            kycStatus: "not_started",
            vendorStatus: "inactive",
            authProvider: "email",
          }),
        },
        accessToken,
        message: "Registration successful",
      },
      {
        status: 201,
        headers: { "Set-Cookie": refreshCookie },
      },
    );

    console.warn(
      "🟢 [REGISTER] Registration completed successfully for:",
      safeUser.email,
    );
    return response;
  } catch (error: any) {
    console.error("🔴 [REGISTER] Registration error occurred:", {
      message: error?.message,
      stack: error?.stack,
      name: error?.name,
      code: error?.code,
    });
    console.error("Registration error:", error);

    // Return generic error message to prevent user enumeration
    let errorMessage = "Registration failed. Please try again.";
    let statusCode = 400;

    // Handle specific MongoDB errors
    if (error?.code === 11000) {
      // Duplicate key error (email already exists)
      errorMessage = "Registration failed. Please try again."; // Don't reveal that email exists
      statusCode = 400;
    } else if (error?.name === "ValidationError") {
      errorMessage = "Invalid request format";
      statusCode = 400;
    } else if (error?.message?.includes?.("timeout")) {
      errorMessage = "Service temporarily unavailable";
      statusCode = 503;
    } else if (error?.message?.includes?.("ECONNREFUSED") || error?.message?.includes?.("ENOTFOUND")) {
      errorMessage = "Service temporarily unavailable";
      statusCode = 503;
    }

    return NextResponse.json({ error: errorMessage, message: errorMessage }, { status: statusCode });
  }
}

// Export with rate limiting
export const POST = withRateLimit(registerHandler);
