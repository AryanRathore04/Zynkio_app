"use client";

import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface DocumentUploadProps {
  documentType: "governmentId" | "businessProof" | "bankProof";
  label: string;
  description: string;
  currentStatus?: "uploaded" | "pending" | "approved" | "rejected";
  rejectionReason?: string;
}

function DocumentUploadCard({
  documentType,
  label,
  description,
  currentStatus,
  rejectionReason,
}: DocumentUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      // Validate file type
      const validTypes = [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
      ];
      if (!validTypes.includes(selectedFile.type)) {
        toast({
          title: "Invalid File Type",
          description: "Please upload a PDF, JPEG, or PNG file",
          variant: "destructive",
        });
        return;
      }

      // Validate file size (5MB)
      if (selectedFile.size > 5 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: "Maximum file size is 5MB",
          variant: "destructive",
        });
        return;
      }

      setFile(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    try {
      setUploading(true);
      setUploadProgress(10);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentType", documentType);

      const token = localStorage.getItem("accessToken");
      if (!token) {
        throw new Error("Authentication required. Please log in again.");
      }

      setUploadProgress(30);

      const response = await fetch("/api/vendor/kyc/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      setUploadProgress(80);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || errorData.message || "Upload failed",
        );
      }

      setUploadProgress(100);

      toast({
        title: "Upload Successful",
        description: `${label} has been uploaded successfully`,
      });

      // Reset file after successful upload
      setFile(null);

      // Reload page to refresh status
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error: any) {
      console.error("Upload error:", error);
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload document",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const getStatusBadge = () => {
    switch (currentStatus) {
      case "approved":
        return (
          <Badge className="bg-green-500/10 text-green-700">Approved</Badge>
        );
      case "rejected":
        return <Badge className="bg-red-500/10 text-red-700">Rejected</Badge>;
      case "pending":
        return (
          <Badge className="bg-yellow-500/10 text-yellow-700">
            Under Review
          </Badge>
        );
      case "uploaded":
        return <Badge className="bg-blue-500/10 text-blue-700">Uploaded</Badge>;
      default:
        return <Badge variant="outline">Not Uploaded</Badge>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5" />
            <div>
              <CardTitle className="text-base">{label}</CardTitle>
              <CardDescription className="text-sm">
                {description}
              </CardDescription>
            </div>
          </div>
          {getStatusBadge()}
        </div>
      </CardHeader>
      <CardContent>
        {rejectionReason && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm font-semibold text-red-900 mb-1">
              Rejection Reason:
            </p>
            <p className="text-sm text-red-700">{rejectionReason}</p>
            <p className="text-xs text-red-600 mt-2">
              Please upload a new document
            </p>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileSelect}
              className="hidden"
              id={`file-${documentType}`}
              disabled={uploading}
            />
            <label
              htmlFor={`file-${documentType}`}
              className="flex-1 cursor-pointer"
            >
              <div className="border-2 border-dashed rounded-lg p-4 hover:border-primary transition-colors">
                <div className="flex items-center gap-2">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <div className="flex-1">
                    {file ? (
                      <div>
                        <p className="text-sm font-medium">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(file.size / 1024).toFixed(0)} KB
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Click to select file (PDF, JPEG, PNG - Max 5MB)
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </label>
          </div>

          {file && (
            <Button
              onClick={handleUpload}
              disabled={uploading}
              className="w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Uploading... {uploadProgress}%
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Upload Document
                </>
              )}
            </Button>
          )}

          {currentStatus && !file && (
            <p className="text-xs text-muted-foreground text-center">
              {currentStatus === "rejected"
                ? "Upload a new document to replace the rejected one"
                : "Upload a new document to replace the current one"}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function VendorKYCUpload() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading mb-2">KYC Documents</h2>
        <p className="text-muted-foreground">
          Upload your KYC documents for verification. All documents are securely
          stored and encrypted.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-1">
        <DocumentUploadCard
          documentType="governmentId"
          label="Government ID"
          description="Aadhaar, PAN Card, Passport, or Driver's License"
          currentStatus={undefined}
        />

        <DocumentUploadCard
          documentType="businessProof"
          label="Business Proof"
          description="Business License, GST Certificate, or Shop Registration"
          currentStatus={undefined}
        />

        <DocumentUploadCard
          documentType="bankProof"
          label="Bank Account Proof"
          description="Bank Statement or Cancelled Cheque"
          currentStatus={undefined}
        />
      </div>

      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-2 text-sm text-blue-900">
              <p className="font-semibold">Important Information:</p>
              <ul className="list-disc list-inside space-y-1 text-blue-800">
                <li>All documents are stored securely in encrypted storage</li>
                <li>
                  Only you and platform administrators can access your documents
                </li>
                <li>Accepted formats: PDF, JPEG, PNG (Max 5MB per file)</li>
                <li>Documents typically reviewed within 24-48 hours</li>
                <li>You'll be notified once your KYC is approved</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
