"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Clock, CheckCircle, XCircle, FileText, AlertCircle } from "lucide-react";

export default function VendorKYCStatusPage() {
  const router = useRouter();
  const { userProfile, refreshUserProfile } = useAuth();
  const [loading, setLoading] = useState(false);

  // Redirect if not vendor
  useEffect(() => {
    if (userProfile && userProfile.userType !== "vendor") {
      router.push("/dashboard" as Route);
    }
  }, [userProfile, router]);
  
  // Redirect if phone not verified
  useEffect(() => {
    if (userProfile && !userProfile.phoneVerified) {
      router.push("/vendor/verify-phone" as Route);
    }
  }, [userProfile, router]);
  
  // Redirect if KYC not started
  useEffect(() => {
    if (userProfile?.kycStatus === "not_started") {
      router.push("/vendor/kyc-upload" as Route);
    }
  }, [userProfile, router]);

  // Auto-redirect to dashboard if KYC is approved — don't make them click the button
  useEffect(() => {
    if (userProfile?.kycStatus === "approved") {
      router.push("/vendor-dashboard" as Route);
    }
  }, [userProfile?.kycStatus, router]);

  const handleRefresh = async () => {
    setLoading(true);
    await refreshUserProfile();
    setLoading(false);
  };

  const getStatusDisplay = () => {
    switch (userProfile?.kycStatus) {
      case "submitted":
      case "pending":
        return {
          icon: Clock,
          title: "KYC Under Review",
          description: "Your documents are being reviewed by our team",
          color: "text-amber-600 dark:text-amber-400",
          bgColor: "bg-amber-50 dark:bg-amber-950",
          borderColor: "border-amber-200 dark:border-amber-800",
        };
      case "approved":
        return {
          icon: CheckCircle,
          title: "KYC Approved",
          description: "Your documents have been verified successfully",
          color: "text-green-600 dark:text-green-400",
          bgColor: "bg-green-50 dark:bg-green-950",
          borderColor: "border-green-200 dark:border-green-800",
        };
      case "rejected":
        return {
          icon: XCircle,
          title: "KYC Rejected",
          description: "Your documents require corrections",
          color: "text-red-600 dark:text-red-400",
          bgColor: "bg-red-50 dark:bg-red-950",
          borderColor: "border-red-200 dark:border-red-800",
        };
      default:
        return {
          icon: FileText,
          title: "KYC Pending",
          description: "Upload your documents to continue",
          color: "text-gray-600 dark:text-gray-400",
          bgColor: "bg-gray-50 dark:bg-gray-950",
          borderColor: "border-gray-200 dark:border-gray-800",
        };
    }
  };

  const status = getStatusDisplay();
  const StatusIcon = status.icon;

  return (
    <div className="container max-w-3xl mx-auto p-6 min-h-screen">
      <Card>
        <CardHeader>
          <CardTitle>KYC Verification Status</CardTitle>
          <CardDescription>
            Track the status of your business verification
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Status Card */}
          <div className={`${status.bgColor} border ${status.borderColor} rounded-lg p-6`}>
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-full ${status.bgColor}`}>
                <StatusIcon className={`h-8 w-8 ${status.color}`} />
              </div>
              <div className="flex-1">
                <h3 className={`text-lg font-semibold ${status.color} mb-1`}>
                  {status.title}
                </h3>
                <p className="text-sm text-muted-foreground mb-3">
                  {status.description}
                </p>

                {/* Submission timestamp */}
                {userProfile?.kycSubmittedAt && (
                  <p className="text-xs text-muted-foreground">
                    Submitted on:{" "}
                    {new Date(userProfile.kycSubmittedAt).toLocaleString()}
                  </p>
                )}

                {/* Approval timestamp */}
                {userProfile?.approvedAt && (
                  <p className="text-xs text-muted-foreground">
                    Approved on:{" "}
                    {new Date(userProfile.approvedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Status-specific messages */}
          {userProfile?.kycStatus === "submitted" && (
            <Alert>
              <Clock className="h-4 w-4" />
              <AlertDescription>
                Our team typically reviews documents within 24-48 hours. You'll receive a notification once the review is complete.
              </AlertDescription>
            </Alert>
          )}

          {userProfile?.kycStatus === "approved" && (
            <>
              <Alert className="border-green-200 dark:border-green-800">
                <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                <AlertDescription>
                  Your account is now active! You can proceed to complete your business onboarding.
                </AlertDescription>
              </Alert>
              <Button
                onClick={() => router.push("/vendor-dashboard" as Route)}
                className="w-full"
                size="lg"
              >
                Continue to Onboarding
              </Button>
            </>
          )}

          {userProfile?.kycStatus === "rejected" && (
            <>
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {userProfile?.kycRejectionReason ||
                    "Some documents need to be corrected. Please upload clear, valid documents."}
                </AlertDescription>
              </Alert>
              <Button
                onClick={() => router.push("/vendor/kyc-upload" as Route)}
                className="w-full"
                size="lg"
              >
                Resubmit Documents
              </Button>
            </>
          )}

          {/* Refresh button */}
          {(userProfile?.kycStatus === "submitted" || userProfile?.kycStatus === "pending") && (
            <Button
              onClick={handleRefresh}
              disabled={loading}
              variant="outline"
              className="w-full"
            >
              {loading ? "Refreshing..." : "Refresh Status"}
            </Button>
          )}

          {/* Info section */}
          <div className="bg-muted p-4 rounded-lg">
            <h4 className="font-semibold text-sm mb-2">What happens next?</h4>
            <ul className="text-sm text-muted-foreground space-y-2">
              {userProfile?.kycStatus === "submitted" && (
                <>
                  <li>✓ Documents uploaded successfully</li>
                  <li>⏳ Admin review in progress</li>
                  <li className="opacity-50">⏹ Account activation</li>
                  <li className="opacity-50">⏹ Business onboarding</li>
                </>
              )}
              {userProfile?.kycStatus === "approved" && (
                <>
                  <li>✓ Documents uploaded</li>
                  <li>✓ Admin review completed</li>
                  <li>✓ Account activated</li>
                  <li>⏳ Complete business onboarding</li>
                </>
              )}
              {userProfile?.kycStatus === "rejected" && (
                <>
                  <li>✓ Documents uploaded</li>
                  <li>✓ Admin review completed</li>
                  <li>❌ Corrections required</li>
                  <li className="opacity-50">⏹ Resubmit documents</li>
                </>
              )}
            </ul>
          </div>

          {/* Contact support */}
          <div className="text-center text-sm text-muted-foreground">
            Need help?{" "}
            <a href="/support" className="text-primary hover:underline">
              Contact Support
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
