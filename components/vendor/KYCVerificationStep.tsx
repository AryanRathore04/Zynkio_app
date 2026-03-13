"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Eye,
  RefreshCw,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// Document type definitions
const DOCUMENT_TYPES = {
  identity_proof: {
    label: "Government ID",
    description: "Aadhaar Card, PAN Card, Passport, or Driver's License",
    required: true,
  },
  business_license: {
    label: "Business Proof",
    description: "GST Certificate, Shop License, or Business Registration",
    required: true,
  },
  address_proof: {
    label: "Bank Proof",
    description: "Cancelled Cheque or Bank Passbook First Page",
    required: true,
  },
  health_permit: {
    label: "Health Permit",
    description: "Required for Spa, Salon, and Wellness businesses",
    required: false,
  },
  professional_certification: {
    label: "Professional Certification",
    description: "Beautician license, Trainer certification, etc.",
    required: false,
  },
} as const;

type DocumentType = keyof typeof DOCUMENT_TYPES;

interface UploadedDocument {
  type: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
  verified: boolean;
  verifiedAt?: string;
  rejectionReason?: string;
}

interface KYCVerificationStepProps {
  userId: string;
  businessType: string;
  onComplete: () => void;
  onBack: () => void;
}

export function KYCVerificationStep({
  userId,
  businessType,
  onComplete,
  onBack,
}: KYCVerificationStepProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [requiredDocuments, setRequiredDocuments] = useState<string[]>([]);
  const [verificationId, setVerificationId] = useState<string | null>(null);

  // Load KYC status and documents
  useEffect(() => {
    loadKYCStatus();
  }, []);

  const loadKYCStatus = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("accessToken");

      // Check if verification exists
      const response = await fetch("/api/vendor/verification", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data) {
          setVerificationId(data.data._id);
          setDocuments(data.data.documents || []);
          setRequiredDocuments(data.data.requiredDocuments || []);
        }
      } else if (response.status === 404) {
        // Verification doesn't exist yet - create it
        await createVerification();
      }
    } catch (error) {
      console.error("Error loading KYC status:", error);
      toast({
        title: "Error",
        description: "Failed to load KYC status. Please refresh the page.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const createVerification = async () => {
    try {
      const token = localStorage.getItem("accessToken");

      // Get vendor profile for business details
      const profileResponse = await fetch(
        `/api/vendor/profile?vendorId=${userId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!profileResponse.ok) {
        throw new Error("Failed to load vendor profile");
      }

      const vendor = await profileResponse.json();

      // Create verification application
      const response = await fetch("/api/vendor/verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          businessName: vendor.businessName || "Unknown Business",
          businessType: businessType || vendor.businessType || "Other",
          businessAddress: vendor.businessAddress || {},
          contactPerson: {
            name: `${vendor.firstName} ${vendor.lastName}`,
            title: "Owner",
            phone: vendor.phone || "",
            email: vendor.email || "",
          },
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create verification application");
      }

      const data = await response.json();
      setVerificationId(data.data._id);
      setRequiredDocuments(data.data.requiredDocuments || []);
      setDocuments(data.data.documents || []);

      toast({
        title: "Verification Created",
        description: "Please upload the required documents to proceed.",
      });
    } catch (error) {
      console.error("Error creating verification:", error);
      toast({
        title: "Error",
        description: "Failed to initialize KYC verification.",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = async (documentType: string, file: File) => {
    // Validate file type
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "application/pdf",
    ];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Invalid File Type",
        description: "Please upload JPG, PNG, or PDF files only.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      toast({
        title: "File Too Large",
        description: "Please upload files smaller than 5MB.",
        variant: "destructive",
      });
      return;
    }

    try {
      setUploading(true);
      setUploadingType(documentType);

      // Upload to Cloudinary first
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", "kyc-document");

      const uploadResponse = await fetch("/api/upload/image", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: formData,
      });

      if (!uploadResponse.ok) {
        throw new Error("Failed to upload file");
      }

      const uploadData = await uploadResponse.json();
      const fileUrl = uploadData.url || uploadData.secureUrl;

      // Save document reference to verification
      const response = await fetch("/api/vendor/verification/documents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({
          documentType,
          fileName: file.name,
          fileUrl: fileUrl,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save document");
      }

      const data = await response.json();

      // Refresh documents list
      await loadKYCStatus();

      toast({
        title: "Document Uploaded! ✓",
        description: `${DOCUMENT_TYPES[documentType as DocumentType]?.label || documentType} uploaded successfully.`,
      });
    } catch (error) {
      console.error("Error uploading document:", error);
      toast({
        title: "Upload Failed",
        description:
          error instanceof Error
            ? error.message
            : "Failed to upload document. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setUploadingType(null);
    }
  };

  const getDocumentStatus = (
    docType: string,
  ): {
    status: "not_uploaded" | "pending" | "approved" | "rejected";
    doc?: UploadedDocument;
  } => {
    const doc = documents.find((d) => d.type === docType);
    if (!doc) return { status: "not_uploaded" };
    if (doc.rejectionReason) return { status: "rejected", doc };
    if (doc.verified) return { status: "approved", doc };
    return { status: "pending", doc };
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case "rejected":
        return <XCircle className="h-5 w-5 text-red-500" />;
      case "pending":
        return <Clock className="h-5 w-5 text-yellow-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <Badge className="bg-green-500/10 text-green-700 dark:text-green-400">
            Approved
          </Badge>
        );
      case "rejected":
        return (
          <Badge className="bg-red-500/10 text-red-700 dark:text-red-400">
            Rejected
          </Badge>
        );
      case "pending":
        return (
          <Badge className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400">
            Pending Review
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-gray-600">
            Not Uploaded
          </Badge>
        );
    }
  };

  const allRequiredDocumentsUploaded = () => {
    return requiredDocuments.every((docType) => {
      const { status } = getDocumentStatus(docType);
      return status !== "not_uploaded";
    });
  };

  const canProceed = () => {
    // All required documents must be uploaded (but don't need to be approved yet)
    return allRequiredDocumentsUploaded();
  };

  const handleContinue = () => {
    if (!canProceed()) {
      toast({
        title: "Documents Required",
        description: "Please upload all required documents before continuing.",
        variant: "destructive",
      });
      return;
    }
    onComplete();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-3xl font-heading font-bold mb-2">
          Document Verification
        </h2>
        <p className="text-muted-foreground">
          Upload the required documents to complete your KYC verification
        </p>
      </div>

      {/* Information Banner */}
      <Card className="p-4 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
          <div className="flex-1 text-sm">
            <p className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
              Why do we need these documents?
            </p>
            <p className="text-blue-700 dark:text-blue-300">
              Document verification ensures the safety and trust of our platform. All
              documents are securely stored and only accessible to authorized admin
              reviewers. Your application will be reviewed within 24-48 hours.
            </p>
          </div>
        </div>
      </Card>

      {/* Document Upload Cards */}
      <div className="space-y-4">
        {requiredDocuments.map((docType) => {
          const docInfo = DOCUMENT_TYPES[docType as DocumentType];
          const { status, doc } = getDocumentStatus(docType);

          return (
            <Card key={docType} className="p-6">
              <div className="flex items-start gap-4">
                {/* Icon */}
                <div className="flex-shrink-0">{getStatusIcon(status)}</div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-lg">
                      {docInfo?.label || docType}
                    </h3>
                    {getStatusBadge(status)}
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {docInfo?.description}
                  </p>

                  {/* Uploaded file info */}
                  {doc && (
                    <div className="mb-3 p-3 bg-muted rounded-lg text-sm">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4" />
                        <span className="font-medium">{doc.fileName}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Uploaded on{" "}
                        {new Date(doc.uploadedAt).toLocaleDateString()}
                      </p>
                      {doc.rejectionReason && (
                        <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 rounded border border-red-200 dark:border-red-800">
                          <p className="text-xs font-semibold text-red-900 dark:text-red-100">
                            Rejection Reason:
                          </p>
                          <p className="text-xs text-red-700 dark:text-red-300 mt-1">
                            {doc.rejectionReason}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2">
                    {status === "not_uploaded" || status === "rejected" ? (
                      <>
                        <input
                          type="file"
                          id={`upload-${docType}`}
                          className="hidden"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleFileUpload(docType, file);
                            }
                          }}
                          disabled={uploading}
                        />
                        <Button
                          onClick={() =>
                            document.getElementById(`upload-${docType}`)?.click()
                          }
                          disabled={uploading}
                          variant={status === "rejected" ? "default" : "outline"}
                          size="sm"
                        >
                          {uploading && uploadingType === docType ? (
                            <>
                              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                              Uploading...
                            </>
                          ) : status === "rejected" ? (
                            <>
                              <RefreshCw className="h-4 w-4 mr-2" />
                              Re-upload
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4 mr-2" />
                              Upload Document
                            </>
                          )}
                        </Button>
                      </>
                    ) : (
                      <>
                        {doc?.fileUrl && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(doc.fileUrl, "_blank")}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Document
                          </Button>
                        )}
                        {status === "pending" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              document.getElementById(`upload-${docType}`)?.click();
                            }}
                            disabled={uploading}
                          >
                            <RefreshCw className="h-4 w-4 mr-2" />
                            Replace
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Progress Info */}
      <Card className="p-4 bg-muted">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold">Upload Progress</p>
            <p className="text-sm text-muted-foreground">
              {documents.length} of {requiredDocuments.length} documents uploaded
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-primary">
              {Math.round(
                (documents.length / Math.max(requiredDocuments.length, 1)) * 100,
              )}
              %
            </p>
          </div>
        </div>
      </Card>

      {/* Navigation */}
      <div className="flex gap-3 pt-4">
        <Button variant="outline" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button
          onClick={handleContinue}
          disabled={!canProceed() || uploading}
          className="flex-1"
        >
          {canProceed()
            ? "Continue to Review"
            : "Upload Required Documents First"}
        </Button>
      </div>

      {/* Help Text */}
      <p className="text-xs text-center text-muted-foreground">
        All documents will be reviewed by our admin team. You'll be notified once
        your application is approved.
      </p>
    </div>
  );
}
