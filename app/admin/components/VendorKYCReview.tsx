"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CheckCircle,
  XCircle,
  Eye,
  FileText,
  Clock,
  AlertCircle,
  Download,
  RefreshCw,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  identity_proof: "Government ID",
  business_license: "Business License",
  address_proof: "Address Proof",
  tax_certificate: "Tax Certificate",
  insurance_policy: "Insurance Policy",
  health_permit: "Health Permit",
  professional_certification: "Professional Certification",
  other: "Other Document",
};

interface Document {
  type: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
  verified: boolean;
  verifiedAt?: string;
  rejectionReason?: string;
}

interface Verification {
  _id: string;
  vendorId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    businessName?: string;
  };
  businessName: string;
  businessType: string;
  businessAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
  documents: Document[];
  requiredDocuments: string[];
  status: string;
  submittedAt?: string;
  createdAt: string;
}

export function VendorKYCReview() {
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [selectedVerification, setSelectedVerification] =
    useState<Verification | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<{
    verification: Verification;
    document: Document;
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [actionType, setActionType] = useState<"document" | "application">(
    "document",
  );

  useEffect(() => {
    loadPendingVerifications();
  }, []);

  const loadPendingVerifications = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("accessToken");

      const response = await fetch("/api/admin/kyc/review", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to load verifications");
      }

      const data = await response.json();
      setVerifications(data.data.verifications || []);
    } catch (error) {
      console.error("Error loading verifications:", error);
      toast({
        title: "Error",
        description: "Failed to load pending verifications",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApproveDocument = async (
    verificationId: string,
    documentType: string,
  ) => {
    try {
      setProcessing(true);
      const token = localStorage.getItem("accessToken");

      const response = await fetch("/api/admin/kyc/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          verificationId,
          documentType,
          action: "approve",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to approve document");
      }

      toast({
        title: "Document Approved ✓",
        description: `${DOCUMENT_TYPE_LABELS[documentType] || documentType} has been approved.`,
      });

      // Reload verifications
      await loadPendingVerifications();
      setSelectedVerification(null);
      setSelectedDocument(null);
    } catch (error) {
      console.error("Error approving document:", error);
      toast({
        title: "Error",
        description: "Failed to approve document",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectDocument = async () => {
    if (!rejectionReason.trim()) {
      toast({
        title: "Rejection Reason Required",
        description: "Please provide a reason for rejection",
        variant: "destructive",
      });
      return;
    }

    try {
      setProcessing(true);
      const token = localStorage.getItem("accessToken");

      const body: any = {
        verificationId:
          actionType === "document"
            ? selectedDocument?.verification._id
            : selectedVerification?._id,
        action: "reject",
        rejectionReason,
      };

      if (actionType === "document" && selectedDocument) {
        body.documentType = selectedDocument.document.type;
      }

      const response = await fetch("/api/admin/kyc/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error("Failed to reject");
      }

      toast({
        title: "Rejected",
        description:
          actionType === "document"
            ? "Document rejected. Vendor will be notified."
            : "Application rejected. Vendor will be notified.",
      });

      // Reload and reset
      await loadPendingVerifications();
      setShowRejectDialog(false);
      setRejectionReason("");
      setSelectedVerification(null);
      setSelectedDocument(null);
    } catch (error) {
      console.error("Error rejecting:", error);
      toast({
        title: "Error",
        description: "Failed to reject",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleApproveApplication = async (verificationId: string) => {
    try {
      setProcessing(true);
      const token = localStorage.getItem("accessToken");

      const response = await fetch("/api/admin/kyc/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          verificationId,
          action: "approve",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to approve application");
      }

      toast({
        title: "KYC Approved ✓",
        description:
          "Vendor KYC verification complete. Vendor can now be approved.",
      });

      await loadPendingVerifications();
      setSelectedVerification(null);
    } catch (error) {
      console.error("Error approving application:", error);
      toast({
        title: "Error",
        description: "Failed to approve KYC application",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const getDocumentStatus = (doc: Document) => {
    if (doc.rejectionReason) return "rejected";
    if (doc.verified) return "approved";
    return "pending";
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <Badge className="bg-green-500/10 text-green-700">Approved</Badge>
        );
      case "rejected":
        return <Badge className="bg-red-500/10 text-red-700">Rejected</Badge>;
      case "under_review":
        return (
          <Badge className="bg-blue-500/10 text-blue-700">Under Review</Badge>
        );
      default:
        return (
          <Badge className="bg-yellow-500/10 text-yellow-700">Pending</Badge>
        );
    }
  };

  const allRequiredDocsApproved = (verification: Verification) => {
    return verification.requiredDocuments.every((reqType) => {
      const doc = verification.documents.find((d) => d.type === reqType);
      return doc && doc.verified === true;
    });
  };

  /**
   * Get signed URL for document preview/download
   */
  const getSignedDocumentUrl = async (
    s3Key: string,
  ): Promise<string | null> => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch(
        `/api/admin/kyc/document?key=${encodeURIComponent(s3Key)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error("Failed to get document URL");
      }

      const data = await response.json();
      return data.url;
    } catch (error) {
      console.error("Error getting signed URL:", error);
      toast({
        title: "Error",
        description: "Failed to load document",
        variant: "destructive",
      });
      return null;
    }
  };

  /**
   * Handle document preview
   */
  const handlePreviewDocument = async (s3Key: string, fileName: string) => {
    const signedUrl = await getSignedDocumentUrl(s3Key);
    if (signedUrl) {
      window.open(signedUrl, "_blank");
    }
  };

  /**
   * Handle document download
   */
  const handleDownloadDocument = async (s3Key: string, fileName: string) => {
    const signedUrl = await getSignedDocumentUrl(s3Key);
    if (signedUrl) {
      // Create temporary link element to trigger download
      const link = document.createElement("a");
      link.href = signedUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>KYC Verification Review</CardTitle>
          <CardDescription>Loading pending verifications...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>KYC Verification Review</CardTitle>
          <CardDescription>
            Review and approve vendor document verifications
          </CardDescription>
        </CardHeader>
        <CardContent>
          {verifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <CheckCircle className="h-12 w-12 text-green-500 mb-4" />
              <p className="text-lg font-medium">All Clear!</p>
              <p className="text-sm text-muted-foreground mt-1">
                No pending KYC verifications at the moment
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-muted-foreground">
                  {verifications.length} pending verification
                  {verifications.length !== 1 ? "s" : ""}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadPendingVerifications}
                  disabled={loading}
                >
                  <RefreshCw
                    className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`}
                  />
                  Refresh
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Documents</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {verifications.map((verification) => {
                    const approved = verification.documents.filter(
                      (d) => d.verified,
                    ).length;
                    const total = verification.requiredDocuments.length;

                    return (
                      <TableRow key={verification._id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {verification.vendorId.firstName}{" "}
                              {verification.vendorId.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {verification.vendorId.email}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {verification.businessName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {verification.businessType}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">
                              {approved}/{total}
                            </span>
                            <div className="w-24 bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-green-500 h-2 rounded-full"
                                style={{
                                  width: `${(approved / total) * 100}%`,
                                }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(verification.status)}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {new Date(
                              verification.createdAt,
                            ).toLocaleDateString()}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setSelectedVerification(verification)
                            }
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Verification Detail Dialog */}
      <Dialog
        open={selectedVerification !== null}
        onOpenChange={() => setSelectedVerification(null)}
      >
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review KYC Application</DialogTitle>
            <DialogDescription>
              {selectedVerification?.businessName} -{" "}
              {selectedVerification?.vendorId.firstName}{" "}
              {selectedVerification?.vendorId.lastName}
            </DialogDescription>
          </DialogHeader>

          {selectedVerification && (
            <div className="space-y-6">
              {/* Business Info */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
                <div>
                  <p className="text-sm font-semibold">Business Type</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedVerification.businessType}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold">Email</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedVerification.vendorId.email}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold">Phone</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedVerification.vendorId.phone || "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold">Address</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedVerification.businessAddress.city},{" "}
                    {selectedVerification.businessAddress.state}
                  </p>
                </div>
              </div>

              {/* Documents */}
              <div>
                <h3 className="font-semibold mb-4">Submitted Documents</h3>
                <ScrollArea className="h-[400px] pr-4">
                  <div className="space-y-3">
                    {selectedVerification.requiredDocuments.map((docType) => {
                      const doc = selectedVerification.documents.find(
                        (d) => d.type === docType,
                      );

                      if (!doc) {
                        return (
                          <div
                            key={docType}
                            className="p-4 border rounded-lg bg-gray-50"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <AlertCircle className="h-5 w-5 text-gray-400" />
                                <div>
                                  <p className="font-medium">
                                    {DOCUMENT_TYPE_LABELS[docType]}
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    Not uploaded
                                  </p>
                                </div>
                              </div>
                              <Badge variant="outline">Missing</Badge>
                            </div>
                          </div>
                        );
                      }

                      const status = getDocumentStatus(doc);

                      return (
                        <div key={docType} className="p-4 border rounded-lg">
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-3 flex-1">
                              <FileText className="h-5 w-5 mt-0.5" />
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <p className="font-medium">
                                    {DOCUMENT_TYPE_LABELS[docType]}
                                  </p>
                                  {getStatusBadge(status)}
                                </div>
                                <p className="text-sm text-muted-foreground mb-2">
                                  {doc.fileName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Uploaded{" "}
                                  {new Date(doc.uploadedAt).toLocaleString()}
                                </p>
                                {doc.rejectionReason && (
                                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
                                    <p className="text-xs font-semibold text-red-900">
                                      Rejection Reason:
                                    </p>
                                    <p className="text-xs text-red-700 mt-1">
                                      {doc.rejectionReason}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handlePreviewDocument(
                                    doc.fileUrl,
                                    doc.fileName,
                                  )
                                }
                                title="Preview Document"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handleDownloadDocument(
                                    doc.fileUrl,
                                    doc.fileName,
                                  )
                                }
                                title="Download Document"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              {status !== "approved" && (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-green-600"
                                    onClick={() =>
                                      handleApproveDocument(
                                        selectedVerification._id,
                                        docType,
                                      )
                                    }
                                    disabled={processing}
                                  >
                                    <CheckCircle className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-red-600"
                                    onClick={() => {
                                      setSelectedDocument({
                                        verification: selectedVerification,
                                        document: doc,
                                      });
                                      setActionType("document");
                                      setShowRejectDialog(true);
                                    }}
                                    disabled={processing}
                                  >
                                    <XCircle className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => setSelectedVerification(null)}
                  className="flex-1"
                >
                  Close
                </Button>
                {allRequiredDocsApproved(selectedVerification) && (
                  <Button
                    onClick={() =>
                      handleApproveApplication(selectedVerification._id)
                    }
                    disabled={processing}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Approve KYC Application
                  </Button>
                )}
                <Button
                  variant="destructive"
                  onClick={() => {
                    setActionType("application");
                    setShowRejectDialog(true);
                  }}
                  disabled={processing}
                  className="flex-1"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Reject Application
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Rejection Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Reject {actionType === "document" ? "Document" : "Application"}
            </DialogTitle>
            <DialogDescription>
              Please provide a clear reason for rejection. This will be shown to
              the vendor.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="Enter rejection reason (required)..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={4}
              className="resize-none"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowRejectDialog(false);
                setRejectionReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRejectDocument}
              disabled={!rejectionReason.trim() || processing}
            >
              {processing ? "Rejecting..." : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
