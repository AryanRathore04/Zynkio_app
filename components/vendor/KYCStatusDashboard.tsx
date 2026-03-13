"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  FileText,
  Upload,
  ChevronRight,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface DocumentStatus {
  documentType: string;
  status: string;
  uploadedAt?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  documentUrl?: string;
}

interface KYCStatusData {
  kycStatus: string;
  documents: DocumentStatus[];
  kycCompletedAt?: string;
  requiredDocuments: string[];
}

const DOCUMENT_LABELS: Record<string, string> = {
  identity_proof: "Identity Proof (Aadhar/PAN/Passport)",
  business_license: "Business License/Registration",
  address_proof: "Business Address Proof",
  health_permit: "Health/Safety Permit",
  professional_certification: "Professional Certification",
};

const STATUS_CONFIG = {
  not_started: {
    label: "Not Started",
    color: "bg-gray-500/10 text-gray-700 dark:text-gray-400",
    icon: AlertCircle,
  },
  pending: {
    label: "Pending Upload",
    color: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
    icon: Upload,
  },
  under_review: {
    label: "Under Review",
    color: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    icon: Clock,
  },
  approved: {
    label: "Approved",
    color: "bg-green-500/10 text-green-700 dark:text-green-400",
    icon: CheckCircle,
  },
  rejected: {
    label: "Rejected",
    color: "bg-red-500/10 text-red-700 dark:text-red-400",
    icon: XCircle,
  },
  incomplete: {
    label: "Incomplete",
    color: "bg-orange-500/10 text-orange-700 dark:text-orange-400",
    icon: AlertCircle,
  },
};

export function KYCStatusDashboard() {
  const [kycData, setKycData] = useState<KYCStatusData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadKYCStatus();
  }, []);

  const loadKYCStatus = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/vendor/kyc-status", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to load KYC status");
      }

      const data = await response.json();
      setKycData(data);
    } catch (error) {
      console.error("Error loading KYC status:", error);
      toast({
        title: "Error",
        description: "Failed to load KYC status",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getOverallStatusConfig = () => {
    if (!kycData) return STATUS_CONFIG.not_started;
    return STATUS_CONFIG[kycData.kycStatus as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.not_started;
  };

  const getDocumentStatusConfig = (status: string) => {
    return STATUS_CONFIG[status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.pending;
  };

  const getProgressPercentage = () => {
    if (!kycData) return 0;
    const totalRequired = kycData.requiredDocuments.length;
    const approved = kycData.documents.filter((doc) => doc.status === "approved").length;
    return Math.round((approved / totalRequired) * 100);
  };

  const handleContinueKYC = () => {
    // Navigate to onboarding wizard KYC step
    window.location.href = "/vendor/onboarding?step=5";
  };

  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle>KYC Verification Status</CardTitle>
          <CardDescription>Loading your verification status...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!kycData) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle>KYC Verification Status</CardTitle>
          <CardDescription>Unable to load verification status</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const overallStatus = getOverallStatusConfig();
  const Icon = overallStatus.icon;
  const progress = getProgressPercentage();

  return (
    <div className="space-y-6">
      {/* Overall Status Card */}
      <Card className="bg-card border-border">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>KYC Verification Status</CardTitle>
              <CardDescription>
                Complete your document verification to activate your vendor account
              </CardDescription>
            </div>
            <Badge variant="outline" className={overallStatus.color}>
              <Icon className="h-3 w-3 mr-1" />
              {overallStatus.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {/* Progress Bar */}
          <div className="space-y-2 mb-6">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Verification Progress</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Status Message */}
          {kycData.kycStatus === "approved" && (
            <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
              <div>
                <p className="font-medium text-green-900 dark:text-green-100">
                  KYC Verification Complete
                </p>
                <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                  Your documents have been verified. Your vendor account is now fully active.
                </p>
                {kycData.kycCompletedAt && (
                  <p className="text-xs text-green-600 dark:text-green-400 mt-2">
                    Completed on {new Date(kycData.kycCompletedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
          )}

          {kycData.kycStatus === "under_review" && (
            <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
              <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <p className="font-medium text-blue-900 dark:text-blue-100">
                  Documents Under Review
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  Our team is reviewing your documents. You'll be notified once the review is complete.
                </p>
              </div>
            </div>
          )}

          {(kycData.kycStatus === "incomplete" || kycData.kycStatus === "rejected") && (
            <div className="p-4 bg-orange-500/10 border border-orange-500/20 rounded-lg flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-orange-600 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-orange-900 dark:text-orange-100">
                  Action Required
                </p>
                <p className="text-sm text-orange-700 dark:text-orange-300 mt-1">
                  Some documents need to be uploaded or re-uploaded. Please review the details below.
                </p>
                <Button
                  onClick={handleContinueKYC}
                  className="mt-3"
                  size="sm"
                  variant="default"
                >
                  Continue Verification
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {kycData.kycStatus === "not_started" && (
            <div className="p-4 bg-gray-500/10 border border-gray-500/20 rounded-lg flex items-start gap-3">
              <FileText className="h-5 w-5 text-gray-600 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  KYC Verification Required
                </p>
                <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">
                  Please complete your KYC verification to start accepting bookings.
                </p>
                <Button
                  onClick={handleContinueKYC}
                  className="mt-3"
                  size="sm"
                  variant="default"
                >
                  Start Verification
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Document Status Cards */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle>Document Status</CardTitle>
          <CardDescription>
            Status of each required document for verification
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {kycData.requiredDocuments.map((docType) => {
              const doc = kycData.documents.find((d) => d.documentType === docType);
              const docStatus = getDocumentStatusConfig(doc?.status || "pending");
              const DocIcon = docStatus.icon;

              return (
                <div
                  key={docType}
                  className="flex items-start justify-between p-4 border border-border rounded-lg"
                >
                  <div className="flex items-start gap-3 flex-1">
                    <FileText className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium">
                        {DOCUMENT_LABELS[docType] || docType}
                      </p>
                      {doc?.uploadedAt && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Uploaded on {new Date(doc.uploadedAt).toLocaleDateString()}
                        </p>
                      )}
                      {doc?.reviewedAt && (
                        <p className="text-xs text-muted-foreground">
                          Reviewed on {new Date(doc.reviewedAt).toLocaleDateString()}
                        </p>
                      )}
                      {doc?.rejectionReason && (
                        <div className="mt-2 p-2 bg-red-500/10 border border-red-500/20 rounded">
                          <p className="text-sm text-red-700 dark:text-red-300">
                            <strong>Rejection Reason:</strong> {doc.rejectionReason}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className={docStatus.color}>
                    <DocIcon className="h-3 w-3 mr-1" />
                    {docStatus.label}
                  </Badge>
                </div>
              );
            })}
          </div>

          {(kycData.kycStatus === "incomplete" ||
            kycData.kycStatus === "rejected" ||
            kycData.kycStatus === "not_started") && (
            <div className="mt-6 pt-6 border-t border-border">
              <Button onClick={handleContinueKYC} className="w-full" size="lg">
                {kycData.kycStatus === "not_started"
                  ? "Start KYC Verification"
                  : "Continue KYC Verification"}
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Help Card */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle>Need Help?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-xs font-medium text-primary">1</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Ensure all documents are clear, legible, and in the correct format (JPG, PNG, or PDF)
            </p>
          </div>
          <div className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-xs font-medium text-primary">2</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Documents should not be larger than 5MB each
            </p>
          </div>
          <div className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-xs font-medium text-primary">3</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Review typically takes 1-2 business days
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
