"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  FileText,
  Upload,
  CheckCircle,
  AlertCircle,
  Shield,
  LogOut,
} from "lucide-react";

type DocumentType = "governmentId" | "businessProof" | "bankProof";

interface DocumentInfo {
  type: DocumentType;
  label: string;
  description: string;
  file: File | null;
  icon: typeof FileText;
}

export default function VendorKYCUploadPage() {
  const router = useRouter();
  const { userProfile, refreshUserProfile, signOut } = useAuth();

  const [documents, setDocuments] = useState<DocumentInfo[]>([
    {
      type: "governmentId",
      label: "Government ID",
      description: "Passport, Driver's License, or National ID Card",
      file: null,
      icon: FileText,
    },
    {
      type: "businessProof",
      label: "Business Registration",
      description: "Business license, registration certificate, or tax ID",
      file: null,
      icon: FileText,
    },
    {
      type: "bankProof",
      label: "Bank Account Proof",
      description: "Bank statement or cancelled check (less than 3 months old)",
      file: null,
      icon: FileText,
    },
  ]);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);

  // Redirect if not vendor
  useEffect(() => {
    if (userProfile && userProfile.userType !== "vendor") {
      router.push("/dashboard" as Route);
    }
  }, [userProfile, router]);

  // Redirect if phone not verified
  useEffect(() => {
    if (userProfile && userProfile.phoneVerified === false) {
      console.warn(
        "[KYC-Upload] Phone not verified, redirecting to verify-phone...",
      );
      router.push("/vendor/verify-phone" as Route);
    }
  }, [userProfile?.phoneVerified, router]);

  // Redirect if KYC already submitted or approved
  useEffect(() => {
    if (
      userProfile?.kycStatus === "submitted" ||
      userProfile?.kycStatus === "pending"
    ) {
      // Still waiting for review — show status page
      router.push("/vendor/kyc-status" as Route);
    } else if (userProfile?.kycStatus === "approved") {
      // Already approved — skip the status waiting room and go straight to dashboard
      router.push("/vendor-dashboard" as Route);
    }
  }, [userProfile, router]);

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push("/signin" as Route);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const handleFileChange = (type: DocumentType, file: File | null) => {
    if (file) {
      // Validate file
      const maxSize = 5 * 1024 * 1024; // 5MB
      const allowedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "application/pdf",
      ];

      if (file.size > maxSize) {
        setError("File size must be less than 5MB");
        return;
      }

      if (!allowedTypes.includes(file.type)) {
        setError("Only JPG, PNG, and PDF files are allowed");
        return;
      }

      setError("");
    }

    setDocuments((prev) =>
      prev.map((doc) => (doc.type === type ? { ...doc, file } : doc)),
    );
  };

  const allFilesSelected = documents.every((doc) => doc.file !== null);

  const handleSubmit = async () => {
    // Validate all files present
    if (!allFilesSelected) {
      setError("Please upload all three required documents");
      return;
    }

    setUploading(true);
    setError("");
    setUploadProgress(0);

    try {
      const formData = new FormData();
      documents.forEach((doc) => {
        if (doc.file) {
          formData.append(doc.type, doc.file);
        }
      });

      // Simulate progress (FormData doesn't provide real progress)
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch("/api/vendor/kyc/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: formData,
        credentials: "include",
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || error.message || "Upload failed");
      }

      // Refresh user profile to get updated KYC status
      await refreshUserProfile();

      // Redirect to status page
      router.push("/vendor/kyc-status" as Route);
    } catch (err: any) {
      setError(err.message);
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="container max-w-3xl mx-auto p-6 min-h-screen">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <Shield className="h-6 w-6 text-primary" />
            <CardTitle>KYC Document Upload</CardTitle>
          </div>
          <CardDescription>
            Upload your business verification documents. All three documents are
            required for account activation.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Rejection reason banner (shown when resubmitting after rejection) */}
          {userProfile?.kycStatus === "rejected" && (
            <Alert variant="destructive" className="mb-2">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Previous submission was rejected.</strong>{" "}
                {userProfile?.kycRejectionReason ||
                  "Please upload corrected documents and resubmit."}
              </AlertDescription>
            </Alert>
          )}

          {/* Progress indicator */}
          {uploading && (
            <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="flex items-center gap-3 mb-2">
                <Upload className="h-5 w-5 text-blue-600 dark:text-blue-400 animate-pulse" />
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  Uploading documents... {uploadProgress}%
                </p>
              </div>
              <div className="w-full bg-blue-200 dark:bg-blue-900 rounded-full h-2">
                <div
                  className="bg-blue-600 dark:bg-blue-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Error alert */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Document upload sections */}
          {documents.map((doc, index) => (
            <div key={doc.type} className="border rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <doc.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <Label className="text-base font-semibold">
                      {doc.label} *
                    </Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      {doc.description}
                    </p>
                  </div>
                </div>
                {doc.file && (
                  <CheckCircle className="h-5 w-5 text-green-600 shrink-0" />
                )}
              </div>

              <div className="flex gap-2">
                <Input
                  id={doc.type}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,application/pdf"
                  onChange={(e) =>
                    handleFileChange(doc.type, e.target.files?.[0] || null)
                  }
                  disabled={uploading}
                  className="flex-1"
                />
                {doc.file && (
                  <Button
                    onClick={() => handleFileChange(doc.type, null)}
                    variant="outline"
                    disabled={uploading}
                    size="icon"
                  >
                    ✕
                  </Button>
                )}
              </div>

              {doc.file && (
                <div className="text-xs text-muted-foreground bg-muted p-2 rounded">
                  <p>
                    <strong>File:</strong> {doc.file.name}
                  </p>
                  <p>
                    <strong>Size:</strong> {(doc.file.size / 1024).toFixed(1)}{" "}
                    KB
                  </p>
                  <p>
                    <strong>Type:</strong> {doc.file.type}
                  </p>
                </div>
              )}
            </div>
          ))}

          {/* Info box */}
          <div className="bg-amber-50 dark:bg-amber-950 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
            <div className="flex gap-2">
              <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900 dark:text-amber-100">
                <p className="font-medium mb-2">Important Information:</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>All documents must be clear and legible</li>
                  <li>Files must be less than 5MB each</li>
                  <li>Accepted formats: JPG, PNG, PDF</li>
                  <li>
                    Documents will be reviewed by our team within 24-48 hours
                  </li>
                  <li>You'll be notified once your documents are approved</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Submit button */}
          <Button
            onClick={handleSubmit}
            disabled={uploading || !allFilesSelected}
            className="w-full"
            size="lg"
          >
            {uploading ? (
              <>
                <Upload className="mr-2 h-4 w-4 animate-pulse" />
                Uploading Documents...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Submit Documents for Verification
              </>
            )}
          </Button>

          {!allFilesSelected && (
            <p className="text-center text-sm text-muted-foreground">
              Please select all three documents to continue
            </p>
          )}
        </CardContent>

        <CardFooter className="flex justify-center border-t pt-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="text-muted-foreground"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
