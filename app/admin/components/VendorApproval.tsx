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
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckCircle, XCircle, Eye, AlertCircle, FileText, Download } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface KYCDocument {
  type: string;
  fileName: string;
  fileUrl: string;
  url?: string; // Backwards compatibility
  uploadedAt: string;
  verified: boolean;
  verifiedAt?: string;
  rejectionReason?: string;
}

interface VendorVerification {
  vendorId: string;
  documents: KYCDocument[];
  verificationStatus: string;
  submittedAt: string;
}

interface PendingVendor {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  businessName?: string;
  businessType?: string;
  businessAddress?: string;
  city?: string;
  description?: string;
  createdAt: string;
  status: string;
  kycStatus?: string;
  kycDocuments?: VendorVerification;
}

export function VendorApproval() {
  const [pendingVendors, setPendingVendors] = useState<PendingVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVendor, setSelectedVendor] = useState<PendingVendor | null>(
    null,
  );
  const [actionDialog, setActionDialog] = useState<{
    open: boolean;
    action: "approve" | "reject" | null;
    vendor: PendingVendor | null;
  }>({
    open: false,
    action: null,
    vendor: null,
  });

  useEffect(() => {
    loadPendingVendors();
  }, []);

  /**
   * Get signed URL from backend for secure S3 document access
   */
  const getSignedDocumentUrl = async (s3Key: string): Promise<string | null> => {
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
        variant: "destructive",
        title: "Error",
        description: "Failed to load document. Please try again.",
      });
      return null;
    }
  };

  /**
   * Preview document in new tab using signed S3 URL
   */
  const previewDocument = async (s3Key: string | undefined) => {
    if (!s3Key) {
      toast({
        variant: "destructive",
        title: "Invalid document",
        description: "Unable to preview this document",
      });
      return;
    }

    const signedUrl = await getSignedDocumentUrl(s3Key);
    if (signedUrl) {
      window.open(signedUrl, "_blank", "noopener,noreferrer");
    }
  };

  /**
   * Download document using signed S3 URL
   */
  const downloadDocument = async (s3Key: string | undefined, filename: string) => {
    if (!s3Key) {
      toast({
        variant: "destructive",
        title: "Invalid document",
        description: "Unable to download this document",
      });
      return;
    }

    try {
      const signedUrl = await getSignedDocumentUrl(s3Key);
      if (!signedUrl) {
        return;
      }

      // Create temporary link element to trigger download
      const link = document.createElement("a");
      link.href = signedUrl;
      link.download = filename;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Download initiated",
        description: `Downloading ${filename}`,
      });
    } catch (error) {
      console.error("Download error:", error);
      toast({
        variant: "destructive",
        title: "Download failed",
        description: "Unable to download the document.",
      });
    }
  };

  const loadPendingVendors = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/admin/vendor-approval", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to load pending vendors");
      }

      const data = await response.json();
      setPendingVendors(data.pendingVendors || []);
    } catch (error) {
      console.error("Error loading pending vendors:", error);
      toast({
        title: "Error",
        description: "Failed to load pending vendors",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVendorAction = async (
    vendorId: string,
    action: "approve" | "reject",
  ) => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/admin/vendor-approval", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ vendorId, action }),
      });

      // Parse response body to get actual error message
      const data = await response.json();

      if (!response.ok) {
        // Show actual backend error message
        const errorMessage = data.message || data.error || `Failed to ${action} vendor`;
        throw new Error(errorMessage);
      }

      toast({
        title: "Success",
        description: `Vendor ${action}d successfully`,
      });

      // Reload pending vendors
      await loadPendingVendors();

      // Close dialogs
      setActionDialog({ open: false, action: null, vendor: null });
      setSelectedVendor(null);
    } catch (error) {
      console.error(`Error ${action}ing vendor:`, error);
      const errorMessage = error instanceof Error ? error.message : `Failed to ${action} vendor`;
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle>Vendor Approval</CardTitle>
          <CardDescription>
            Loading pending vendor applications...
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <>
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle>Vendor Approval</CardTitle>
          <CardDescription>
            Review and approve or reject pending vendor applications
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pendingVendors.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-lg font-medium">No Pending Vendors</p>
              <p className="text-sm text-muted-foreground mt-1">
                There are no vendor applications waiting for approval
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business Name</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>KYC Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingVendors.map((vendor) => (
                  <TableRow key={vendor._id}>
                    <TableCell className="font-medium">
                      {vendor.businessName || "N/A"}
                    </TableCell>
                    <TableCell>
                      {vendor.firstName} {vendor.lastName}
                    </TableCell>
                    <TableCell>{vendor.email}</TableCell>
                    <TableCell>{vendor.phone}</TableCell>
                    <TableCell>{vendor.city || "N/A"}</TableCell>
                    <TableCell>{vendor.businessType || "N/A"}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"
                      >
                        {vendor.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {vendor.kycDocuments && vendor.kycDocuments.documents && vendor.kycDocuments.documents.length > 0 ? (
                        <>
                          {vendor.kycDocuments.documents.length >= 3 ? (
                            <Badge
                              variant="outline"
                              className="bg-green-500/10 text-green-700 dark:text-green-400"
                            >
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Complete ({vendor.kycDocuments.documents.length}/3)
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="bg-orange-500/10 text-orange-700 dark:text-orange-400"
                            >
                              <AlertCircle className="h-3 w-3 mr-1" />
                              Incomplete ({vendor.kycDocuments.documents.length}/3)
                            </Badge>
                          )}
                        </>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-gray-500/10 text-gray-700 dark:text-gray-400"
                        >
                          <XCircle className="h-3 w-3 mr-1" />
                          Not Submitted
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedVendor(vendor)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() =>
                            setActionDialog({
                              open: true,
                              action: "approve",
                              vendor,
                            })
                          }
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setActionDialog({
                              open: true,
                              action: "reject",
                              vendor,
                            })
                          }
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Vendor Details Dialog */}
      <Dialog
        open={!!selectedVendor}
        onOpenChange={() => setSelectedVendor(null)}
      >
        <DialogContent className="max-w-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle>Vendor Application Details</DialogTitle>
            <DialogDescription>
              Review the complete vendor application information
            </DialogDescription>
          </DialogHeader>
          {selectedVendor && (
            <ScrollArea className="h-[70vh] pr-4">
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="text-sm font-semibold mb-1">Business Name</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.businessName || "N/A"}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">Business Type</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.businessType || "N/A"}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">Owner Name</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.firstName} {selectedVendor.lastName}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">Email</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.email}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">Phone</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.phone}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">City</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.city || "N/A"}
                  </p>
                </div>
                <div className="col-span-2">
                  <h4 className="text-sm font-semibold mb-1">
                    Business Address
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.businessAddress || "N/A"}
                  </p>
                </div>
                <div className="col-span-2">
                  <h4 className="text-sm font-semibold mb-1">Description</h4>
                  <p className="text-sm text-muted-foreground">
                    {selectedVendor.description || "N/A"}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">
                    Application Date
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {new Date(selectedVendor.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-1">Status</h4>
                  <Badge
                    variant="outline"
                    className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"
                  >
                    {selectedVendor.status}
                  </Badge>
                </div>
              </div>

              {/* KYC Documents Section - ENHANCED */}
              {selectedVendor.kycDocuments && selectedVendor.kycDocuments.documents && (
                <div className="mt-6 border-t pt-4">
                  <h3 className="text-lg font-semibold mb-3 flex items-center">
                    <FileText className="h-5 w-5 mr-2" />
                    KYC Documents ({selectedVendor.kycDocuments.documents.length}/3 Required)
                  </h3>
                  <div className="grid gap-3">
                    {selectedVendor.kycDocuments.documents.map((doc, index) => {
                      // S3 key is stored in fileUrl (NOT a viewable URL - must fetch signed URL)
                      const s3Key = doc.fileUrl || doc.url;
                      const fileName = doc.fileName || s3Key?.split('/').pop() || 'document';
                      const isImage = fileName && (fileName.toLowerCase().endsWith('.jpg') || fileName.toLowerCase().endsWith('.jpeg') || fileName.toLowerCase().endsWith('.png') || fileName.toLowerCase().endsWith('.webp'));
                      const isPDF = fileName && fileName.toLowerCase().endsWith('.pdf');
                      
                      return (
                        <div
                          key={index}
                          className="border rounded-lg overflow-hidden bg-muted/30"
                        >
                          <div className="flex items-start p-3 gap-3">
                            {/* Document Icon Thumbnail */}
                            <div className="flex-shrink-0">
                              {isPDF ? (
                                <div className="w-20 h-20 rounded border bg-red-50 flex items-center justify-center">
                                  <FileText className="h-8 w-8 text-red-600" />
                                </div>
                              ) : isImage ? (
                                <div className="w-20 h-20 rounded border bg-blue-50 flex items-center justify-center">
                                  <FileText className="h-8 w-8 text-blue-600" />
                                </div>
                              ) : (
                                <div className="w-20 h-20 rounded border bg-gray-50 flex items-center justify-center">
                                  <FileText className="h-8 w-8 text-gray-600" />
                                </div>
                              )}
                            </div>
                            
                            {/* Document Details */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <p className="font-medium text-sm capitalize">
                                    {doc.type === 'identity_proof' ? '🆔 Government ID' : 
                                     doc.type === 'business_license' ? '🏢 Business Registration' : 
                                     doc.type === 'address_proof' ? '🏦 Bank Account Proof' : 
                                     doc.type.replace(/_/g, " ")}
                                  </p>
                                  <p className="text-xs text-muted-foreground mt-0.5 truncate" title={fileName}>
                                    File: {fileName}
                                  </p>
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    Uploaded: {new Date(doc.uploadedAt).toLocaleDateString()} at {new Date(doc.uploadedAt).toLocaleTimeString()}
                                  </p>
                                  <Badge
                                    variant="outline"
                                    className={
                                      doc.verified
                                        ? "bg-green-500/10 text-green-700 dark:text-green-400 mt-1"
                                        : doc.rejectionReason
                                        ? "bg-red-500/10 text-red-700 dark:text-red-400 mt-1"
                                        : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 mt-1"
                                    }
                                  >
                                    {doc.verified ? '✅ Approved' : 
                                     doc.rejectionReason ? '❌ Rejected' : 
                                     '⏳ Pending Review'}
                                  </Badge>
                                </div>
                                
                                {/* Action Buttons */}
                                <div className="flex gap-2 flex-shrink-0">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => previewDocument(s3Key)}
                                    title="Preview in new tab (signed URL)"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      const extension = fileName.split('.').pop() || 'file';
                                      const downloadFileName = `${doc.type}-${selectedVendor.businessName || 'document'}.${extension}`;
                                      downloadDocument(s3Key, downloadFileName);
                                    }}
                                    title="Download document (signed URL)"
                                  >
                                    <Download className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  {/* KYC Summary Info */}
                  <div className="mt-3 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                    <p className="text-sm text-blue-700 dark:text-blue-400 flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      <strong>All Required Documents Submitted</strong>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      ✓ Government ID • ✓ Business Registration • ✓ Bank Proof — Review all documents carefully before approving.
                    </p>
                  </div>
                </div>
              )}

              {/* No KYC Documents Warning - ENHANCED */}
              {(!selectedVendor.kycDocuments || !selectedVendor.kycDocuments.documents || selectedVendor.kycDocuments.documents.length === 0) && (
                <div className="mt-6 border-t pt-4">
                  <div className="p-4 bg-red-500/10 border-2 border-red-500/30 rounded-lg">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-6 w-6 text-red-700 dark:text-red-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                          ⚠️ No KYC Documents Submitted
                        </p>
                        <p className="text-sm text-red-600 dark:text-red-300 mt-1">
                          This vendor has not uploaded any verification documents. The following documents are required:
                        </p>
                        <ul className="text-xs text-muted-foreground mt-2 space-y-1 ml-4 list-disc">
                          <li>Government ID (Passport, Driver's License, or National ID)</li>
                          <li>Business Registration Proof (Business License, GST Certificate)</li>
                          <li>Bank Account Proof (Cancelled Cheque, Bank Statement)</li>
                        </ul>
                        <div className="mt-3 p-2 bg-white/50 dark:bg-black/20 rounded border border-red-200 dark:border-red-800">
                          <p className="text-xs font-medium text-red-800 dark:text-red-300">
                            🚫 Approval Blocked: Cannot approve without KYC verification
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              </div>
            </ScrollArea>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedVendor(null)}>
              Close
            </Button>
            <Button
              variant="default"
              onClick={() => {
                setSelectedVendor(null);
                if (selectedVendor) {
                  setActionDialog({
                    open: true,
                    action: "approve",
                    vendor: selectedVendor,
                  });
                }
              }}
              disabled={
                !selectedVendor?.kycDocuments || 
                !selectedVendor?.kycDocuments?.documents || 
                selectedVendor?.kycDocuments?.documents.length < 3 ||
                !selectedVendor.kycDocuments.documents.some((doc: any) => doc.type === "identity_proof") ||
                !selectedVendor.kycDocuments.documents.some((doc: any) => doc.type === "business_license") ||
                !selectedVendor.kycDocuments.documents.some((doc: any) => doc.type === "address_proof")
              }
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Approve
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setSelectedVendor(null);
                if (selectedVendor) {
                  setActionDialog({
                    open: true,
                    action: "reject",
                    vendor: selectedVendor,
                  });
                }
              }}
            >
              <XCircle className="h-4 w-4 mr-2" />
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Action Confirmation Dialog */}
      <Dialog
        open={actionDialog.open}
        onOpenChange={() =>
          setActionDialog({ open: false, action: null, vendor: null })
        }
      >
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>
              {actionDialog.action === "approve" ? "Approve" : "Reject"} Vendor
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to {actionDialog.action} this vendor
              application?
            </DialogDescription>
          </DialogHeader>
          {actionDialog.vendor && (
            <div className="py-4">
              <p className="text-sm">
                <span className="font-semibold">Business:</span>{" "}
                {actionDialog.vendor.businessName}
              </p>
              <p className="text-sm">
                <span className="font-semibold">Owner:</span>{" "}
                {actionDialog.vendor.firstName} {actionDialog.vendor.lastName}
              </p>
              <p className="text-sm">
                <span className="font-semibold">Email:</span>{" "}
                {actionDialog.vendor.email}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setActionDialog({ open: false, action: null, vendor: null })
              }
            >
              Cancel
            </Button>
            <Button
              variant={
                actionDialog.action === "approve" ? "default" : "destructive"
              }
              onClick={() => {
                if (actionDialog.vendor && actionDialog.action) {
                  handleVendorAction(
                    actionDialog.vendor._id,
                    actionDialog.action,
                  );
                }
              }}
            >
              {actionDialog.action === "approve" ? (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Approve
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 mr-2" />
                  Reject
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
