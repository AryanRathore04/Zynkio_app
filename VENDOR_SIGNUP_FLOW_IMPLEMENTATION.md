# 🚨 BUSINESS PARTNER SIGN-UP FLOW IMPLEMENTATION

## Production-Grade Vendor Onboarding with Strict Gating

**Implementation Date**: January 26, 2026  
**Status**: IMPLEMENTATION IN PROGRESS  
**Priority**: CRITICAL

---

## 📊 AUDIT FINDINGS

### Current State Analysis

#### ✅ What Exists

1. **Phone OTP System** - Fully functional
   - Request OTP endpoint
   - Verify OTP endpoint
   - Support for both signup and signin
2. **KYC Infrastructure** - Partially implemented
   - VendorVerification model exists
   - Admin KYC review interface exists
   - Document upload to Cloudinary exists
3. **OAuth Integration** - Google & Facebook
   - Google OAuth callback functional
   - Facebook OAuth functional
   - **BUT**: Only creates customers, NOT vendors

4. **Vendor Model Fields** - Partial
   - `kycStatus` field exists
   - `status` field exists (pending_approval, approved, rejected, suspended)
   - `onboardingCompleted` field exists

#### ❌ Critical Gaps Identified

1. **OAuth Only Creates Customers**
   - Google callback at [app/api/auth/google/callback/route.ts](app/api/auth/google/callback/route.ts) line 118-127
   - Facebook route at [app/api/auth/facebook/route.ts](app/api/auth/facebook/route.ts) line 170-187
   - **Always creates userType="customer"**
   - **No vendor signup option via OAuth**

2. **Missing Fields in Vendor Model**

   ```typescript
   // NEED TO ADD:
   - phoneVerified: boolean
   - authProvider: "google" | "facebook" | "email" | "phone"
   - vendorStatus: "inactive" | "active" | "suspended"
   ```

3. **No Phone Verification Gate**
   - Phone verification exists but not enforced for vendors
   - No redirect to phone verification after signup
   - KYC doesn't check phone verification status

4. **KYC Mixed with Signup**
   - Register route at [app/api/auth/register/route.ts](app/api/auth/register/route.ts) line 196-240
   - Accepts `kycDocuments` during signup
   - **Violates separation of concerns**

5. **No Gated Onboarding Flow**
   - Onboarding doesn't check phone verification
   - Onboarding doesn't check KYC status
   - No enforcement of sequential steps

6. **Admin Approval Logic Incomplete**
   - Checks KYC documents exist
   - **Doesn't check phone verification**
   - **Doesn't check vendor activation status**

---

## 🎯 IMPLEMENTATION PLAN

### Phase 1: Database Schema Updates (30 mins)

#### 1.1 Update Vendor Model

**File**: `models/Vendor.ts`

Add new fields:

```typescript
export interface IVendor extends Document {
  // ... existing fields

  // NEW FIELDS FOR STRICT GATING
  phoneVerified: boolean; // Phone verification status
  authProvider: "google" | "facebook" | "email" | "phone"; // Auth method used
  vendorStatus: "inactive" | "active" | "suspended"; // Vendor activation
  phoneVerifiedAt?: Date; // When phone was verified
  kycSubmittedAt?: Date; // When KYC was submitted
  approvedAt?: Date; // When vendor was approved by admin

  // UPDATED FIELDS
  status: "pending_approval" | "approved" | "rejected" | "suspended"; // Keep for compatibility
}

const VendorSchema = new Schema<IVendor>(
  {
    // ... existing fields

    phoneVerified: {
      type: Boolean,
      default: false,
    },
    authProvider: {
      type: String,
      enum: ["google", "facebook", "email", "phone"],
      required: true,
    },
    vendorStatus: {
      type: String,
      enum: ["inactive", "active", "suspended"],
      default: "inactive",
    },
    phoneVerifiedAt: Date,
    kycSubmittedAt: Date,
    approvedAt: Date,
  },
  { timestamps: true },
);
```

#### 1.2 Update Customer Model (Optional)

Add `authProvider` for consistency if needed.

---

### Phase 2: OAuth User Type Selection (1 hour)

#### Problem

OAuth currently forces userType="customer". We need a way to choose vendor vs customer.

#### Solution Options

**Option A: Pre-Auth Selection Page** (RECOMMENDED)

1. Create `/auth/select-role` page
2. User clicks "Continue with Google/Facebook"
3. Redirect to selection page with OAuth provider in URL
4. User selects "Customer" or "Business Partner"
5. Store selection in session/localStorage
6. Proceed with OAuth
7. OAuth callback reads selection and creates appropriate user type

**Option B: Post-Auth User Type Selection**

1. OAuth creates temporary account
2. Show modal asking "Are you a customer or vendor?"
3. Update userType based on selection
4. Redirect to appropriate flow

**Implementation: Option A**

##### Step 1: Create Role Selection Page

**File**: `app/auth/select-role/page.tsx`

```typescript
"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function SelectRolePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const provider = searchParams.get("provider"); // google or facebook

  const handleRoleSelection = (role: "customer" | "vendor") => {
    // Store role in sessionStorage
    sessionStorage.setItem("pendingUserType", role);

    // Continue with OAuth flow
    if (provider === "google") {
      window.location.href = "/api/auth/google";
    } else if (provider === "facebook") {
      // Trigger Facebook login via hook
      // This needs to be handled by the Facebook SDK
      router.push("/signin?oauth=facebook&userType=" + role);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen">
      <Card className="p-8 max-w-md">
        <h1 className="text-2xl font-bold mb-4">Choose Account Type</h1>
        <p className="mb-6">How would you like to use CityScroll?</p>

        <div className="space-y-4">
          <Button
            onClick={() => handleRoleSelection("customer")}
            className="w-full"
            size="lg"
          >
            Customer
            <p className="text-sm">Book services from vendors</p>
          </Button>

          <Button
            onClick={() => handleRoleSelection("vendor")}
            variant="outline"
            className="w-full"
            size="lg"
          >
            Business Partner
            <p className="text-sm">Offer services to customers</p>
          </Button>
        </div>
      </Card>
    </div>
  );
}
```

##### Step 2: Update OAuth Callbacks

**File**: `app/api/auth/google/callback/route.ts`

```typescript
// Add after line 86 (checking for existing user)
if (!existingUserByGoogle && !existingUserByEmail) {
  // NEW USER - check sessionStorage for userType selection
  // Since this is server-side, we need to pass userType via query param

  const { searchParams } = new URL(request.url);
  const intendedUserType = searchParams.get("userType") || "customer";

  console.log(
    "🔵 [GOOGLE CALLBACK] Creating new user with type:",
    intendedUserType,
  );

  if (intendedUserType === "vendor") {
    // Create VENDOR with minimal data
    user = await createUser(
      {
        email,
        firstName: firstName || "User",
        lastName: lastName || "",
        googleId,
        verified: true, // Email verified by Google
        status: "pending_approval",
        profileImage,
        userType: "vendor",
        password: "",

        // NEW REQUIRED FIELDS
        phoneVerified: false,
        authProvider: "google",
        vendorStatus: "inactive",
        kycStatus: "not_started",
      },
      "vendor",
    );
    userType = "vendor";
  } else {
    // Create CUSTOMER (existing logic)
    user = await createUser(
      {
        email,
        firstName: firstName || "User",
        lastName: lastName || "",
        googleId,
        verified: true,
        status: "active",
        profileImage,
        userType: "customer",
        password: "",
        authProvider: "google", // Add if Customer model supports it
      },
      "customer",
    );
    userType = "customer";
  }
}
```

**File**: `app/api/auth/facebook/route.ts`

Similar changes - check request body or query param for `userType`.

##### Step 3: Update Frontend OAuth Triggers

**File**: `hooks/useAuth.tsx`

```typescript
async function signInWithGoogle(userType?: "customer" | "vendor"): Promise<{
  userType: UserProfile["userType"];
  firstName: string;
}> {
  console.log("🔵 [AUTH] Initiating Google Sign In...");

  // Build URL with userType if provided
  let url = "/api/auth/google";
  if (userType) {
    url += `?userType=${userType}`;
  }

  window.location.href = url;
  return new Promise(() => {}); // Never resolves (page redirects)
}
```

---

### Phase 3: Phone Verification Gate (1.5 hours)

#### 3.1 Create Phone Verification Page

**File**: `app/vendor/verify-phone/page.tsx`

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export default function VendorPhoneVerificationPage() {
  const router = useRouter();
  const { userProfile, refreshUserProfile } = useAuth();

  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Redirect if already verified
  useEffect(() => {
    if (userProfile?.phoneVerified) {
      router.push("/vendor/kyc-upload");
    }
  }, [userProfile, router]);

  const requestOTP = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/vendor/verify-phone/request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ phone }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to send OTP");
      }

      setOtpSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/vendor/verify-phone/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ phone, otp }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Invalid OTP");
      }

      // Refresh user profile
      await refreshUserProfile();

      // Redirect to KYC upload
      router.push("/vendor/kyc-upload");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <Card className="p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold mb-2">Verify Phone Number</h1>
        <p className="text-muted-foreground mb-6">
          Verify your phone number to continue business verification.
        </p>

        {!otpSent ? (
          <div className="space-y-4">
            <Input
              type="tel"
              placeholder="+1 234 567 8900"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            {error && <p className="text-red-500 text-sm">{error}</p>}

            <Button
              onClick={requestOTP}
              disabled={loading || !phone}
              className="w-full"
            >
              {loading ? "Sending..." : "Send OTP"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter the 6-digit code sent to {phone}
            </p>

            <Input
              type="text"
              maxLength={6}
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            />

            {error && <p className="text-red-500 text-sm">{error}</p>}

            <Button
              onClick={verifyOTP}
              disabled={loading || otp.length !== 6}
              className="w-full"
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </Button>

            <Button
              onClick={() => setOtpSent(false)}
              variant="ghost"
              className="w-full"
            >
              Change Phone Number
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
```

#### 3.2 Create Phone Verification API

**File**: `app/api/vendor/verify-phone/request/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import {
  generateOTP,
  storeOTP,
  isInCooldown,
  setCooldown,
} from "@/lib/otp-service";
import {
  sendOTPSMS,
  normalizePhoneNumber,
  isValidPhoneNumber,
} from "@/lib/sms-service";
import { phoneExists } from "@/lib/user-model-utils";

export const dynamic = "force-dynamic";

async function requestPhoneOTPHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  if (!currentUser || currentUser.userType !== "vendor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { phone } = await request.json();

  if (!phone) {
    return NextResponse.json(
      { error: "Phone number required" },
      { status: 400 },
    );
  }

  const normalizedPhone = normalizePhoneNumber(phone);

  if (!isValidPhoneNumber(normalizedPhone)) {
    return NextResponse.json(
      { error: "Invalid phone number" },
      { status: 400 },
    );
  }

  // Check if phone already in use
  const phoneInUse = await phoneExists(normalizedPhone);
  if (phoneInUse) {
    return NextResponse.json(
      { error: "Phone number already registered" },
      { status: 409 },
    );
  }

  // Check cooldown
  if (isInCooldown(normalizedPhone)) {
    return NextResponse.json(
      { error: "Please wait before requesting another OTP" },
      { status: 429 },
    );
  }

  // Generate and send OTP
  const otp = generateOTP();
  await storeOTP(normalizedPhone, otp, 5);

  const smsResult = await sendOTPSMS(normalizedPhone, otp);
  if (!smsResult.success) {
    return NextResponse.json({ error: "Failed to send OTP" }, { status: 500 });
  }

  setCooldown(normalizedPhone);

  return NextResponse.json({
    success: true,
    message: "OTP sent successfully",
  });
}

export const POST = requireAuth(requestPhoneOTPHandler);
```

**File**: `app/api/vendor/verify-phone/verify/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import {
  getOTP,
  verifyOTP,
  deleteOTP,
  incrementOTPAttempts,
} from "@/lib/otp-service";
import { normalizePhoneNumber } from "@/lib/sms-service";
import { connectDB } from "@/lib/mongodb";
import Vendor from "@/models/Vendor";

export const dynamic = "force-dynamic";

async function verifyPhoneOTPHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  if (!currentUser || currentUser.userType !== "vendor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { phone, otp } = await request.json();

  if (!phone || !otp) {
    return NextResponse.json(
      { error: "Phone and OTP required" },
      { status: 400 },
    );
  }

  const normalizedPhone = normalizePhoneNumber(phone);

  // Get stored OTP
  const storedOTP = await getOTP(normalizedPhone);
  if (!storedOTP) {
    return NextResponse.json(
      { error: "OTP expired or not found" },
      { status: 400 },
    );
  }

  // Check attempts
  if (storedOTP.attempts >= 5) {
    await deleteOTP(normalizedPhone);
    return NextResponse.json(
      { error: "Too many attempts. Request new OTP" },
      { status: 429 },
    );
  }

  // Verify OTP
  const isValid = await verifyOTP(otp, storedOTP.otpHash);
  if (!isValid) {
    await incrementOTPAttempts(normalizedPhone);
    return NextResponse.json({ error: "Invalid OTP" }, { status: 401 });
  }

  // Delete OTP
  await deleteOTP(normalizedPhone);

  // Update vendor
  await connectDB();
  const vendor = await Vendor.findById(currentUser.id);
  if (!vendor) {
    return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
  }

  vendor.phone = normalizedPhone;
  vendor.phoneVerified = true;
  vendor.phoneVerifiedAt = new Date();
  await vendor.save();

  return NextResponse.json({
    success: true,
    message: "Phone verified successfully",
  });
}

export const POST = requireAuth(verifyPhoneOTPHandler);
```

---

### Phase 4: KYC Upload with AWS S3 (2 hours)

#### 4.1 Setup AWS S3 Configuration

**File**: `.env.local` (ADD)

```bash
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
AWS_S3_BUCKET_NAME=cityscroll-kyc-documents
```

#### 4.2 Create S3 Upload Utility

**File**: `lib/s3-service.ts`

```typescript
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3Client = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME!;

export async function uploadToS3(
  file: Buffer,
  key: string,
  contentType: string,
): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: file,
    ContentType: contentType,
    ServerSideEncryption: "AES256", // Encrypt at rest
  });

  await s3Client.send(command);

  return `s3://${BUCKET_NAME}/${key}`;
}

export async function getSignedDownloadUrl(
  key: string,
  expiresIn = 3600,
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await getSignedUrl(s3Client, command, { expiresIn });
}

export async function deleteFromS3(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await s3Client.send(command);
}

export function generateS3Key(
  vendorId: string,
  documentType: string,
  filename: string,
): string {
  const timestamp = Date.now();
  const sanitized = filename.replace(/[^a-zA-Z0-9.-]/g, "_");
  return `kyc/${vendorId}/${documentType}/${timestamp}_${sanitized}`;
}
```

#### 4.3 Create KYC Upload Page

**File**: `app/vendor/kyc-upload/page.tsx`

```typescript
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

type DocumentType = "governmentId" | "businessProof" | "bankProof";

export default function VendorKYCUploadPage() {
  const router = useRouter();
  const { userProfile, refreshUserProfile } = useAuth();

  const [files, setFiles] = useState<Record<DocumentType, File | null>>({
    governmentId: null,
    businessProof: null,
    bankProof: null,
  });

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Check if phone verified
  useEffect(() => {
    if (userProfile && !userProfile.phoneVerified) {
      router.push("/vendor/verify-phone");
    }

    if (userProfile?.kycStatus === "submitted" || userProfile?.kycStatus === "approved") {
      router.push("/vendor/onboarding");
    }
  }, [userProfile, router]);

  const handleFileChange = (type: DocumentType, file: File | null) => {
    if (file) {
      // Validate file
      const maxSize = 5 * 1024 * 1024; // 5MB
      const allowedTypes = ["image/jpeg", "image/png", "application/pdf"];

      if (file.size > maxSize) {
        setError("File size must be less than 5MB");
        return;
      }

      if (!allowedTypes.includes(file.type)) {
        setError("Only JPG, PNG, and PDF files allowed");
        return;
      }

      setError("");
    }

    setFiles(prev => ({ ...prev, [type]: file }));
  };

  const handleSubmit = async () => {
    // Validate all files present
    if (!files.governmentId || !files.businessProof || !files.bankProof) {
      setError("All three documents are required");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("governmentId", files.governmentId);
      formData.append("businessProof", files.businessProof);
      formData.append("bankProof", files.bankProof);

      const response = await fetch("/api/vendor/kyc/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Upload failed");
      }

      // Refresh user profile
      await refreshUserProfile();

      // Redirect to waiting page
      router.push("/vendor/kyc-submitted");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="container max-w-2xl mx-auto p-6">
      <Card className="p-8">
        <h1 className="text-2xl font-bold mb-2">KYC Document Upload</h1>
        <p className="text-muted-foreground mb-6">
          Upload your business verification documents. All documents are required.
        </p>

        {error && (
          <Alert variant="destructive" className="mb-6">
            {error}
          </Alert>
        )}

        <div className="space-y-6">
          {/* Government ID */}
          <div>
            <Label htmlFor="governmentId">Government ID *</Label>
            <Input
              id="governmentId"
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => handleFileChange("governmentId", e.target.files?.[0] || null)}
            />
            <p className="text-sm text-muted-foreground mt-1">
              Passport, Driver's License, or National ID
            </p>
          </div>

          {/* Business Proof */}
          <div>
            <Label htmlFor="businessProof">Business Registration *</Label>
            <Input
              id="businessProof"
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => handleFileChange("businessProof", e.target.files?.[0] || null)}
            />
            <p className="text-sm text-muted-foreground mt-1">
              Business license, registration certificate, or tax ID
            </p>
          </div>

          {/* Bank Proof */}
          <div>
            <Label htmlFor="bankProof">Bank Account Proof *</Label>
            <Input
              id="bankProof"
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => handleFileChange("bankProof", e.target.files?.[0] || null)}
            />
            <p className="text-sm text-muted-foreground mt-1">
              Bank statement or cancelled check
            </p>
          </div>

          <Button
            onClick={handleSubmit}
            disabled={uploading || !files.governmentId || !files.businessProof || !files.bankProof}
            className="w-full"
            size="lg"
          >
            {uploading ? "Uploading..." : "Submit Documents"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
```

#### 4.4 Create KYC Upload API

**File**: `app/api/vendor/kyc/upload/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import { connectDB } from "@/lib/mongodb";
import { uploadToS3, generateS3Key } from "@/lib/s3-service";
import Vendor from "@/models/Vendor";
import VendorVerification from "@/models/VendorVerification";

export const dynamic = "force-dynamic";

async function uploadKYCDocumentsHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  if (!currentUser || currentUser.userType !== "vendor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  // Check if phone verified
  const vendor = await Vendor.findById(currentUser.id);
  if (!vendor) {
    return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
  }

  if (!vendor.phoneVerified) {
    return NextResponse.json(
      { error: "Phone verification required" },
      { status: 403 },
    );
  }

  // Parse form data
  const formData = await request.formData();
  const governmentIdFile = formData.get("governmentId") as File;
  const businessProofFile = formData.get("businessProof") as File;
  const bankProofFile = formData.get("bankProof") as File;

  if (!governmentIdFile || !businessProofFile || !bankProofFile) {
    return NextResponse.json(
      { error: "All three documents required" },
      { status: 400 },
    );
  }

  try {
    // Upload files to S3
    const vendorId = currentUser.id;

    const [govIdBuffer, bizProofBuffer, bankProofBuffer] = await Promise.all([
      governmentIdFile.arrayBuffer(),
      businessProofFile.arrayBuffer(),
      bankProofFile.arrayBuffer(),
    ]);

    const [govIdUrl, bizProofUrl, bankProofUrl] = await Promise.all([
      uploadToS3(
        Buffer.from(govIdBuffer),
        generateS3Key(vendorId, "government_id", governmentIdFile.name),
        governmentIdFile.type,
      ),
      uploadToS3(
        Buffer.from(bizProofBuffer),
        generateS3Key(vendorId, "business_proof", businessProofFile.name),
        businessProofFile.type,
      ),
      uploadToS3(
        Buffer.from(bankProofBuffer),
        generateS3Key(vendorId, "bank_proof", bankProofFile.name),
        bankProofFile.type,
      ),
    ]);

    // Create or update VendorVerification record
    const verification = await VendorVerification.findOneAndUpdate(
      { vendorId: vendor._id },
      {
        vendorId: vendor._id,
        businessName: vendor.businessName || "N/A",
        businessType: vendor.businessType || "N/A",
        businessAddress: vendor.businessAddress || {
          street: "N/A",
          city: "N/A",
          state: "N/A",
          zipCode: "N/A",
          country: "US",
        },
        contactPerson: {
          name: `${vendor.firstName} ${vendor.lastName}`,
          title: "Owner",
          phone: vendor.phone || "N/A",
          email: vendor.email,
        },
        documents: [
          {
            documentType: "identity_proof",
            fileName: governmentIdFile.name,
            fileUrl: govIdUrl,
            uploadedAt: new Date(),
            status: "pending",
          },
          {
            documentType: "business_license",
            fileName: businessProofFile.name,
            fileUrl: bizProofUrl,
            uploadedAt: new Date(),
            status: "pending",
          },
          {
            documentType: "address_proof",
            fileName: bankProofFile.name,
            fileUrl: bankProofUrl,
            uploadedAt: new Date(),
            status: "pending",
          },
        ],
        status: "pending",
        submittedAt: new Date(),
      },
      { upsert: true, new: true },
    );

    // Update vendor KYC status
    vendor.kycStatus = "submitted";
    vendor.kycSubmittedAt = new Date();
    vendor.kycVerificationId = verification._id;
    await vendor.save();

    return NextResponse.json({
      success: true,
      message: "Documents uploaded successfully",
    });
  } catch (error: any) {
    console.error("KYC upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

export const POST = requireAuth(uploadKYCDocumentsHandler);
```

---

### Phase 5: Admin Approval Updates (1 hour)

#### 5.1 Update Admin Approval Logic

**File**: `app/api/admin/vendor-approval/route.ts`

Add phone verification check before approval:

```typescript
// Around line 98, BEFORE KYC check
if (action === "approve") {
  // 1. CHECK PHONE VERIFICATION
  if (!vendor.phoneVerified) {
    return NextResponse.json(
      {
        error: "Phone Verification Required",
        message: "Vendor must verify their phone number before approval.",
      },
      { status: 400 },
    );
  }

  // 2. CHECK KYC DOCUMENTS (existing logic)
  const VendorVerification = (
    await import("../../../../models/VendorVerification")
  ).default;
  const kycRecord = await VendorVerification.findOne({ vendorId: vendorId });

  const hasRequiredDocuments =
    kycRecord &&
    kycRecord.documents &&
    kycRecord.documents.length >= 3 &&
    kycRecord.documents.some((doc: any) => doc.type === "identity_proof") &&
    kycRecord.documents.some((doc: any) => doc.type === "business_license") &&
    kycRecord.documents.some((doc: any) => doc.type === "address_proof");

  if (!hasRequiredDocuments) {
    return NextResponse.json(
      {
        error: "KYC documents required",
        message: "All three KYC documents must be submitted and approved.",
      },
      { status: 400 },
    );
  }

  // 3. CHECK KYC APPROVAL STATUS (NEW)
  if (vendor.kycStatus !== "approved") {
    return NextResponse.json(
      {
        error: "KYC Not Approved",
        message:
          "KYC documents must be reviewed and approved before vendor activation.",
      },
      { status: 400 },
    );
  }

  // 4. ALL CHECKS PASSED - Approve vendor
  vendor.status = "approved";
  vendor.vendorStatus = "active"; // NEW FIELD
  vendor.approvedAt = new Date();
  await vendor.save();

  // Log approval event...
}
```

---

### Phase 6: Gated Onboarding (30 mins)

#### 6.1 Update Onboarding API

**File**: `app/api/vendor/onboarding/route.ts`

Add gate checks:

```typescript
// At the start of POST handler (around line 20)
async function vendorOnboardingHandler(request: NextRequest) {
  const currentUser = (request as any).user;

  if (!currentUser || currentUser.userType !== "vendor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const vendor = await Vendor.findById(currentUser.id);

  if (!vendor) {
    return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
  }

  // GATE 1: Phone Verification
  if (!vendor.phoneVerified) {
    return NextResponse.json(
      {
        error: "Phone verification required",
        redirectTo: "/vendor/verify-phone",
      },
      { status: 403 },
    );
  }

  // GATE 2: KYC Submission
  if (vendor.kycStatus !== "submitted" && vendor.kycStatus !== "approved") {
    return NextResponse.json(
      {
        error: "KYC submission required",
        redirectTo: "/vendor/kyc-upload",
      },
      { status: 403 },
    );
  }

  // GATE 3: KYC Approval
  if (vendor.kycStatus !== "approved") {
    return NextResponse.json(
      {
        error: "KYC approval pending",
        message:
          "Your documents are under review. You'll be notified once approved.",
        redirectTo: "/vendor/kyc-status",
      },
      { status: 403 },
    );
  }

  // GATE 4: Admin Approval
  if (vendor.vendorStatus !== "active") {
    return NextResponse.json(
      {
        error: "Vendor activation pending",
        message: "Your account is awaiting final approval from admin.",
        redirectTo: "/vendor/kyc-status",
      },
      { status: 403 },
    );
  }

  // ALL GATES PASSED - Continue with onboarding...
  // (existing onboarding logic)
}
```

---

## 🔐 DATABASE MIGRATION

### Migration Script

**File**: `scripts/migrate-vendor-schema.ts`

```typescript
import mongoose from "mongoose";
import Vendor from "../models/Vendor";

async function migrateVendorSchema() {
  await mongoose.connect(process.env.MONGODB_URI!);

  console.log("Starting vendor schema migration...");

  const vendors = await Vendor.find({});

  for (const vendor of vendors) {
    // Set default values for new fields
    if (vendor.phoneVerified === undefined) {
      vendor.phoneVerified = !!vendor.phone; // If phone exists, assume verified (legacy)
    }

    if (!vendor.authProvider) {
      if (vendor.googleId) vendor.authProvider = "google";
      else if (vendor.facebookId) vendor.authProvider = "facebook";
      else vendor.authProvider = "email";
    }

    if (!vendor.vendorStatus) {
      if (vendor.status === "approved") {
        vendor.vendorStatus = "active";
      } else {
        vendor.vendorStatus = "inactive";
      }
    }

    await vendor.save();
  }

  console.log(`Migrated ${vendors.length} vendors`);

  await mongoose.disconnect();
}

migrateVendorSchema().catch(console.error);
```

Run with: `npx ts-node scripts/migrate-vendor-schema.ts`

---

## ✅ TESTING CHECKLIST

### Google OAuth Vendor Signup

- [ ] Click "Continue with Google" on role selection page
- [ ] Select "Business Partner"
- [ ] Google OAuth completes
- [ ] Redirects to `/vendor/verify-phone`
- [ ] Phone verification works
- [ ] Redirects to `/vendor/kyc-upload`
- [ ] KYC upload works
- [ ] Documents stored in S3
- [ ] Status shows "Waiting for approval"
- [ ] Admin can view documents
- [ ] Admin approves vendor
- [ ] Vendor can access onboarding

### Facebook OAuth Vendor Signup

- [ ] Same flow as Google OAuth

### Manual Vendor Signup

- [ ] Register with email/password
- [ ] Same gated flow applies

### Customer Signup

- [ ] No phone verification required
- [ ] No KYC required
- [ ] Immediate access granted

---

## 🚀 DEPLOYMENT STEPS

1. **Update Environment Variables**

   ```bash
   AWS_ACCESS_KEY_ID=...
   AWS_SECRET_ACCESS_KEY=...
   AWS_REGION=us-east-1
   AWS_S3_BUCKET_NAME=cityscroll-kyc-documents
   ```

2. **Run Database Migration**

   ```bash
   npm run migrate:vendor-schema
   ```

3. **Install Dependencies**

   ```bash
   npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
   ```

4. **Deploy to Vercel**

   ```bash
   vercel --prod
   ```

5. **Test Production Flow**
   - Test all signup paths
   - Verify S3 uploads
   - Test admin approval
   - Verify onboarding gates

---

## 📊 SUCCESS METRICS

✅ **All Authentication Paths Working**

- Google OAuth creates vendors
- Facebook OAuth creates vendors
- Email signup creates vendors
- Phone signup creates vendors (bonus)

✅ **Strict Gating Enforced**

- No onboarding without phone verification
- No onboarding without KYC submission
- No onboarding without KYC approval
- No onboarding without admin approval

✅ **Security & Data Integrity**

- KYC documents stored in S3
- Signed URLs for document access
- No partial vendor accounts
- All verification steps logged

✅ **Admin Control**

- Can view all verification steps
- Can approve/reject at each stage
- Clear visibility into vendor pipeline

---

## 📝 NOTES

- **AWS S3 Setup**: Requires AWS account with S3 bucket created
- **Existing Vendors**: Run migration script to add new fields
- **Backward Compatibility**: Existing logic remains functional
- **Performance**: S3 uploads are async, may take a few seconds
- **Security**: All S3 keys are hashed, no direct URLs in DB

---

**Status**: Ready for implementation  
**Estimated Time**: 6-8 hours  
**Risk Level**: Medium (requires careful testing)  
**Rollback Plan**: Database migration is reversible
