"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Input } from "@/app/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/app/components/ui/tabs";
import { Label } from "@/app/components/ui/label";
import { format } from "date-fns";
import { AlertCircle, CheckCircle2, Clock, DollarSign } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Payout {
  transactionId: string;
  bookingId: string;
  vendorId: string;
  amount: number;
  vendorPayout: number;
  platformCommission: number;
  transferStatus: "pending" | "failed" | "completed";
  transferFailureReason?: string;
  createdAt: string;
  vendor?: {
    businessName: string;
    email: string;
    phone?: string;
    hasLinkedAccount: boolean;
    canUseAutoPayout?: boolean; // Whether vendor has Razorpay setup
    razorpayFundAccountId?: string;
    preferredPayoutMode?: string;
  };
  booking?: {
    serviceName: string;
    serviceDate: string;
    customerName: string;
  };
}

interface CompletedPayout {
  _id: string;
  bookingId: string;
  vendorId: string;
  amount: number;
  vendorPayout: number;
  platformCommission: number;
  method: string;
  reference?: string;
  adminNotes?: string;
  processedBy: string;
  processedAt: string;
  payoutType?: "manual" | "razorpay_auto"; // Hybrid payout type
  razorpayPayoutId?: string;
  razorpayStatus?: string;
  razorpayUtr?: string;
  vendor?: {
    businessName: string;
    email: string;
    phone?: string;
  };
  booking?: {
    datetime: string;
  };
}

interface Summary {
  totalPending: number;
  totalFailed: number;
  totalAmount: number;
  totalVendorPayout: number;
  totalPlatformCommission: number;
}

export function AdminPayoutsSection() {
  const [activeTab, setActiveTab] = useState<"pending" | "completed">(
    "pending",
  );
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [completedPayouts, setCompletedPayouts] = useState<CompletedPayout[]>(
    [],
  );
  const [summary, setSummary] = useState<Summary | null>(null);
  const [completedSummary, setCompletedSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "failed">("all");
  const [page, setPage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [completedTotalPages, setCompletedTotalPages] = useState(1);

  // Process dialog state
  const [processDialogOpen, setProcessDialogOpen] = useState(false);
  const [selectedPayout, setSelectedPayout] = useState<Payout | null>(null);
  const [processing, setProcessing] = useState(false);
  const [payoutMode, setPayoutMode] = useState<"auto" | "manual">("manual");
  const [payoutMethod, setPayoutMethod] = useState("");
  const [payoutReference, setPayoutReference] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  useEffect(() => {
    fetchPayouts();
  }, [filter, page]);

  useEffect(() => {
    if (activeTab === "completed") {
      fetchCompletedPayouts();
    }
  }, [activeTab, completedPage]);

  const fetchPayouts = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("accessToken");
      console.warn(
        "[PayoutsSection] Fetching payouts with token:",
        token ? "present" : "missing",
      );

      const response = await fetch(
        `/api/admin/pending-payouts?status=${filter}&page=${page}&limit=10`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      console.warn("[PayoutsSection] Response status:", response.status);

      if (response.ok) {
        const data = await response.json();
        console.warn("[PayoutsSection] Payouts count:", data.payouts?.length || 0);
        console.warn("[PayoutsSection] Summary:", data.summary);

        setPayouts(data.payouts || []);
        setSummary(data.summary);
        setTotalPages(data.pagination?.totalPages || 1);
      } else {
        const errorData = await response.json();
        console.error(
          "💰 [PayoutsSection] Failed to fetch payouts:",
          errorData,
        );
      }
    } catch (error) {
      console.error("💰 [PayoutsSection] Error fetching payouts:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCompletedPayouts = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("accessToken");
      console.warn(
        "[PayoutsSection] Fetching completed payouts with token:",
        token ? "present" : "missing",
      );

      const response = await fetch(
        `/api/admin/payout-history?page=${completedPage}&limit=10`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      console.warn(
        "[PayoutsSection] Completed payouts response status:",
        response.status,
      );

      if (response.ok) {
        const data = await response.json();
        console.warn("[PayoutsSection] Completed payouts count:", data.payouts?.length || 0);

        setCompletedPayouts(data.payouts || []);
        setCompletedSummary(data.summary);
        setCompletedTotalPages(data.pagination?.totalPages || 1);
      } else {
        const errorData = await response.json();
        console.error(
          "💰 [PayoutsSection] Failed to fetch completed payouts:",
          errorData,
        );
      }
    } catch (error) {
      console.error(
        "💰 [PayoutsSection] Error fetching completed payouts:",
        error,
      );
    } finally {
      setLoading(false);
    }
  };

  const openProcessDialog = (payout: Payout) => {
    setSelectedPayout(payout);
    setProcessDialogOpen(true);
    // Default to auto if vendor has Razorpay setup, otherwise manual
    setPayoutMode(payout.vendor?.canUseAutoPayout ? "auto" : "manual");
    setPayoutMethod("");
    setPayoutReference("");
    setAdminNotes("");
  };

  const handleProcessPayout = async () => {
    // Validation
    if (!selectedPayout) return;
    if (payoutMode === "manual" && !payoutMethod) {
      toast({ title: "Please select a payout method", variant: "destructive" });
      return;
    }

    try {
      setProcessing(true);
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/admin/process-payout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactionId: selectedPayout.transactionId,
          payoutMode: payoutMode,
          manualPayoutMethod:
            payoutMode === "manual" ? payoutMethod : undefined,
          manualPayoutReference:
            payoutMode === "manual" ? payoutReference : undefined,
          adminNotes,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        if (result.fallbackToManual) {
          // Automatic payout failed, suggest manual
          toast({
            title: "Automatic payout failed",
            description: `${result.message}. Try processing manually instead.`,
            variant: "destructive",
          });
          setPayoutMode("manual");
          return;
        } else {
          toast({
            title: "Payout processed",
            description:
              payoutMode === "auto"
                ? "Automatic payout initiated! You'll receive updates via webhook."
                : "Manual payout processed successfully!",
          });
          setProcessDialogOpen(false);
          fetchPayouts(); // Refresh the list
        }
      } else {
        toast({
          title: "Payout failed",
          description: result.message || "Unknown error",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error processing payout:", error);
      toast({
        title: "Error",
        description: "An error occurred while processing the payout",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge
            variant="outline"
            className="bg-yellow-50 text-yellow-700 border-yellow-200"
          >
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
      case "failed":
        return (
          <Badge
            variant="outline"
            className="bg-red-50 text-red-700 border-red-200"
          >
            <AlertCircle className="w-3 h-3 mr-1" />
            Failed
          </Badge>
        );
      case "completed":
        return (
          <Badge
            variant="outline"
            className="bg-green-50 text-green-700 border-green-200"
          >
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Completed
          </Badge>
        );
      default:
        return <Badge>{status}</Badge>;
    }
  };

  if (loading && payouts.length === 0 && completedPayouts.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground">
            Loading payouts...
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs
        value={activeTab}
        onValueChange={(value: any) => setActiveTab(value)}
        className="w-full"
      >
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="pending">
            <Clock className="w-4 h-4 mr-2" />
            Pending ({summary?.totalPending || 0})
          </TabsTrigger>
          <TabsTrigger value="completed">
            <CheckCircle2 className="w-4 h-4 mr-2" />
            Completed ({completedSummary?.totalPayouts || 0})
          </TabsTrigger>
        </TabsList>

        {/* PENDING PAYOUTS TAB */}
        <TabsContent value="pending" className="space-y-6">
          {/* Summary Cards */}
          {summary && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Pending Payouts</CardDescription>
                  <CardTitle className="text-2xl">
                    {summary.totalPending}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    ₹{summary.totalVendorPayout?.toLocaleString()}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Failed Transfers</CardDescription>
                  <CardTitle className="text-2xl text-red-600">
                    {summary.totalFailed}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    Requires attention
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Total Platform Revenue</CardDescription>
                  <CardTitle className="text-2xl text-green-600">
                    ₹{summary.totalPlatformCommission?.toLocaleString()}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    {summary.totalAmount > 0
                      ? `${Math.round((summary.totalPlatformCommission / summary.totalAmount) * 100)}%`
                      : "--"}{" "}
                    Avg. Commission
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Filters */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Manual Payouts Required</CardTitle>
                  <CardDescription>
                    Process pending and failed transfers
                  </CardDescription>
                </div>
                <Select
                  value={filter}
                  onValueChange={(value: any) => setFilter(value)}
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {payouts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No payouts requiring manual processing
                </div>
              ) : (
                <div className="space-y-4">
                  {payouts.map((payout) => (
                    <Card
                      key={payout.transactionId}
                      className="border-l-4 border-l-yellow-500"
                    >
                      <CardContent className="pt-6">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          {/* Vendor Info */}
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">
                              Vendor
                            </div>
                            <div className="font-medium">
                              {payout.vendor?.businessName}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {payout.vendor?.email}
                            </div>
                          </div>

                          {/* Booking Info */}
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">
                              Booking
                            </div>
                            <div className="font-medium">
                              {payout.booking?.serviceName}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {payout.booking?.customerName}
                            </div>
                          </div>

                          {/* Amount Info */}
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">
                              Payout Amount
                            </div>
                            <div className="font-bold text-lg text-green-600">
                              ₹{payout.vendorPayout?.toLocaleString()}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Total: ₹{payout.amount?.toLocaleString()}
                            </div>
                          </div>

                          {/* Status & Action */}
                          <div className="flex flex-col items-end justify-between">
                            <div className="space-y-2">
                              {getStatusBadge(payout.transferStatus)}
                              {payout.transferFailureReason && (
                                <div className="text-xs text-red-600 max-w-xs">
                                  {payout.transferFailureReason}
                                </div>
                              )}
                              {!payout.vendor?.hasLinkedAccount && (
                                <div className="text-xs text-yellow-600">
                                  No linked bank account
                                </div>
                              )}
                            </div>
                            <Button
                              size="sm"
                              onClick={() => openProcessDialog(payout)}
                              className="mt-2"
                            >
                              <DollarSign className="w-4 h-4 mr-1" />
                              Process Payout
                            </Button>
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t text-xs text-muted-foreground">
                          Transaction ID: {payout.transactionId} | Created:{" "}
                          {format(
                            new Date(payout.createdAt),
                            "MMM dd, yyyy HH:mm",
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Process Payout Modal (Simple Card Overlay) */}
          {processDialogOpen && selectedPayout && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <Card className="w-full max-w-[500px] max-h-[90vh] overflow-y-auto">
                <CardHeader>
                  <CardTitle>Process Payout</CardTitle>
                  <CardDescription>
                    Process payout for {selectedPayout?.vendor?.businessName}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Amount Display */}
                  <div className="rounded-lg bg-muted p-4">
                    <div className="text-sm text-muted-foreground mb-1">
                      Payout Amount
                    </div>
                    <div className="text-2xl font-bold text-green-600">
                      ₹{selectedPayout?.vendorPayout?.toLocaleString()}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Platform commission: ₹
                      {selectedPayout?.platformCommission?.toLocaleString()}
                    </div>
                  </div>

                  {/* Payout Mode Selection */}
                  <div className="space-y-2">
                    <Label>Payout Mode</Label>
                    {selectedPayout?.vendor?.canUseAutoPayout ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 p-2 rounded-lg bg-green-50 border border-green-200">
                          <CheckCircle2 className="w-4 h-4 text-green-600" />
                          <span className="text-sm text-green-700">
                            ✓ Automatic payout available (via Razorpay)
                          </span>
                        </div>
                        <Select
                          value={payoutMode}
                          onValueChange={(value: "auto" | "manual") =>
                            setPayoutMode(value)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="auto">
                              🚀 Automatic Razorpay Payout (Recommended)
                            </SelectItem>
                            <SelectItem value="manual">
                              👤 Manual Payout
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        {payoutMode === "auto" && (
                          <div className="text-xs text-muted-foreground p-2 bg-blue-50 rounded">
                            Money will be transferred automatically to vendor's
                            bank account via{" "}
                            {selectedPayout?.vendor?.preferredPayoutMode ||
                              "IMPS"}
                            . You'll receive updates via webhook.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200">
                          <AlertCircle className="w-4 h-4 text-amber-600" />
                          <span className="text-sm text-amber-700">
                            ⚠️ Manual payout only - vendor bank details not
                            verified
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Manual Payout Fields (Only show if manual mode) */}
                  {payoutMode === "manual" && (
                    <>
                      {/* Payout Method */}
                      <div className="space-y-2">
                        <Label htmlFor="payoutMethod">Payout Method *</Label>
                        <Select
                          value={payoutMethod}
                          onValueChange={setPayoutMethod}
                        >
                          <SelectTrigger id="payoutMethod">
                            <SelectValue placeholder="Select payout method" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="bank_transfer">
                              Bank Transfer
                            </SelectItem>
                            <SelectItem value="check">Check</SelectItem>
                            <SelectItem value="digital_wallet">
                              Digital Wallet
                            </SelectItem>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Reference Number */}
                      <div className="space-y-2">
                        <Label htmlFor="reference">Reference Number</Label>
                        <Input
                          id="reference"
                          placeholder="Transaction reference (optional)"
                          value={payoutReference}
                          onChange={(e) => setPayoutReference(e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {/* Admin Notes */}
                  <div className="space-y-2">
                    <Label htmlFor="notes">Admin Notes</Label>
                    <textarea
                      id="notes"
                      placeholder="Add any notes about this payout (optional)"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      rows={3}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                  </div>

                  {/* Vendor Contact Info */}
                  <div className="rounded-lg bg-blue-50 p-3 text-sm">
                    <div className="font-medium text-blue-900 mb-1">
                      Vendor Contact
                    </div>
                    <div className="text-blue-700">
                      {selectedPayout?.vendor?.email}
                    </div>
                    {selectedPayout?.vendor?.phone && (
                      <div className="text-blue-700">
                        {selectedPayout.vendor.phone}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-4">
                    <Button
                      variant="outline"
                      onClick={() => setProcessDialogOpen(false)}
                      disabled={processing}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleProcessPayout}
                      disabled={
                        processing || (payoutMode === "manual" && !payoutMethod)
                      }
                      className="flex-1"
                    >
                      {processing ? "Processing..." : "Confirm Payout"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* COMPLETED PAYOUTS TAB */}
        <TabsContent value="completed" className="space-y-6">
          {/* Summary Cards */}
          {completedSummary && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Total Completed Payouts</CardDescription>
                  <CardTitle className="text-2xl">
                    {completedSummary.totalPayouts}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">All time</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Total Vendor Payouts</CardDescription>
                  <CardTitle className="text-2xl text-green-600">
                    ₹{completedSummary.totalVendorPayout?.toLocaleString()}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    Paid to vendors
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Platform Commission</CardDescription>
                  <CardTitle className="text-2xl text-blue-600">
                    ₹
                    {completedSummary.totalPlatformCommission?.toLocaleString()}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    {completedSummary.totalAmount > 0
                      ? `${Math.round((completedSummary.totalPlatformCommission / completedSummary.totalAmount) * 100)}%`
                      : "--"}{" "}
                    Avg. Commission
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Completed Payouts List */}
          <Card>
            <CardHeader>
              <CardTitle>Completed Payouts History</CardTitle>
              <CardDescription>All processed vendor payouts</CardDescription>
            </CardHeader>
            <CardContent>
              {loading && completedPayouts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Loading completed payouts...
                </div>
              ) : completedPayouts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No completed payouts yet
                </div>
              ) : (
                <div className="space-y-4">
                  {completedPayouts.map((payout) => (
                    <Card
                      key={payout._id}
                      className="border-l-4 border-l-green-500"
                    >
                      <CardContent className="pt-6">
                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                          {/* Vendor Info */}
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">
                              Vendor
                            </div>
                            <div className="font-medium">
                              {payout.vendor?.businessName || "Unknown"}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {payout.vendor?.email}
                            </div>
                          </div>

                          {/* Processed Date */}
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">
                              Processed Date
                            </div>
                            <div className="font-medium">
                              {format(
                                new Date(payout.processedAt),
                                "MMM dd, yyyy",
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {format(new Date(payout.processedAt), "hh:mm a")}
                            </div>
                          </div>

                          {/* Amount Info */}
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">
                              Payout Amount
                            </div>
                            <div className="font-bold text-lg text-green-600">
                              ₹{payout.vendorPayout?.toLocaleString()}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Total: ₹{payout.amount?.toLocaleString()}
                            </div>
                          </div>

                          {/* Method & Reference */}
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">
                              Payment Method
                            </div>
                            <div className="space-y-1">
                              {/* Payout Type Badge */}
                              {payout.payoutType === "razorpay_auto" ? (
                                <Badge className="bg-purple-50 text-purple-700 border-purple-200">
                                  🚀 Automatic
                                </Badge>
                              ) : (
                                <Badge className="bg-blue-50 text-blue-700 border-blue-200">
                                  👤 Manual
                                </Badge>
                              )}
                              <div className="font-medium mt-1">
                                {payout.method}
                              </div>
                              {payout.reference && (
                                <div className="text-sm text-muted-foreground">
                                  Ref: {payout.reference}
                                </div>
                              )}
                              {/* Razorpay Status & UTR */}
                              {payout.razorpayStatus && (
                                <div className="text-xs text-muted-foreground">
                                  Status: {payout.razorpayStatus}
                                  {payout.razorpayUtr &&
                                    ` | UTR: ${payout.razorpayUtr}`}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Status Badge */}
                          <div className="flex items-center justify-end">
                            <Badge
                              variant="outline"
                              className="bg-green-50 text-green-700 border-green-200"
                            >
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Completed
                            </Badge>
                          </div>
                        </div>

                        {/* Admin Notes */}
                        {payout.adminNotes && (
                          <div className="mt-4 pt-4 border-t">
                            <div className="text-sm text-muted-foreground mb-1">
                              Admin Notes
                            </div>
                            <div className="text-sm">{payout.adminNotes}</div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {completedTotalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCompletedPage((p) => Math.max(1, p - 1))}
                    disabled={completedPage === 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {completedPage} of {completedTotalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setCompletedPage((p) =>
                        Math.min(completedTotalPages, p + 1),
                      )
                    }
                    disabled={completedPage === completedTotalPages}
                  >
                    Next
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
