"use client";

import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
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
  Headphones,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageSquare,
  Clock,
  CheckCircle,
  AlertCircle,
  Plus,
  Phone,
  BookOpen,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { FeedbackReportDialog } from "@/components/feedback/FeedbackReportDialog";

interface Report {
  _id: string;
  issueType: string;
  message: string;
  status: "open" | "in_review" | "resolved";
  adminResponse?: string;
  createdAt: string;
  resolvedAt?: string;
  relatedBookingId?: string;
}

const statusConfig = {
  open: {
    label: "Open",
    icon: AlertCircle,
    color: "bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800",
  },
  in_review: {
    label: "In Review",
    icon: Clock,
    color: "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  },
  resolved: {
    label: "Resolved",
    icon: CheckCircle,
    color: "bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800",
  },
};

const issueTypeLabels: Record<string, string> = {
  booking_issue: "Booking Issue",
  payment_issue: "Payment Issue",
  vendor_complaint: "Vendor Complaint",
  technical_issue: "Technical Issue",
  other: "Other",
};

export function VendorSupportSection() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("accessToken");
      const response = await fetch(
        `/api/feedback/report?page=${page}&limit=10`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.ok) {
        const data = await response.json();
        setReports(data.reports || []);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (error) {
      console.error("Failed to fetch reports:", error);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Support</h2>
          <p className="text-muted-foreground">
            Submit reports and track your support requests
          </p>
        </div>
        <FeedbackReportDialog
          trigger={
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              New Report
            </Button>
          }
          onOpenChange={(open) => {
            if (!open) {
              // Refresh list after submission
              setTimeout(fetchReports, 500);
            }
          }}
        />
      </div>

      {/* Reports List */}
      <Card>
        <CardHeader>
          <CardTitle>Your Reports</CardTitle>
          <CardDescription>
            View the status of your submitted reports and admin responses
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : reports.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Headphones className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">No reports yet</p>
              <p className="text-sm mt-1">
                Submit a report if you need help or want to report an issue.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => {
                const status = statusConfig[report.status];
                const StatusIcon = status.icon;

                return (
                  <div
                    key={report._id}
                    className="p-4 rounded-lg border hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() =>
                      setSelectedReport(
                        selectedReport?._id === report._id ? null : report,
                      )
                    }
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className={status.color}>
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {status.label}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            {issueTypeLabels[report.issueType] ||
                              report.issueType}
                          </Badge>
                        </div>
                        <p className="text-sm mt-2 line-clamp-2">
                          {report.message}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Submitted{" "}
                          {format(
                            new Date(report.createdAt),
                            "MMM dd, yyyy 'at' h:mm a",
                          )}
                          {report.resolvedAt &&
                            ` · Resolved ${format(new Date(report.resolvedAt), "MMM dd, yyyy")}`}
                        </p>
                      </div>
                      <MessageSquare className="h-4 w-4 text-muted-foreground ml-2 flex-shrink-0 mt-1" />
                    </div>

                    {/* Expanded view with admin response */}
                    {selectedReport?._id === report._id && (
                      <div className="mt-4 pt-4 border-t">
                        <div className="space-y-3">
                          <div>
                            <h4 className="text-sm font-medium text-muted-foreground mb-1">
                              Your Message
                            </h4>
                            <p className="text-sm bg-muted/50 p-3 rounded-md whitespace-pre-wrap">
                              {report.message}
                            </p>
                          </div>
                          {report.adminResponse ? (
                            <div>
                              <h4 className="text-sm font-medium text-primary mb-1">
                                Admin Response
                              </h4>
                              <p className="text-sm bg-primary/5 border border-primary/20 p-3 rounded-md whitespace-pre-wrap">
                                {report.adminResponse}
                              </p>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground italic">
                              No response yet. Our team will review your report
                              and get back to you.
                            </p>
                          )}
                          {report.relatedBookingId && (
                            <p className="text-xs text-muted-foreground">
                              Related Booking: {report.relatedBookingId}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* FAQ & Policies */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <CardTitle>FAQ & Policies</CardTitle>
          </div>
          <CardDescription>Common questions and platform rules</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {[
            {
              q: "When do I receive my payouts?",
              a: "Payouts are processed weekly every Monday. After a booking is completed and payment is confirmed, your earnings (minus platform commission) are queued for the next payout cycle.",
            },
            {
              q: "What is the platform commission rate?",
              a: "The standard commission is 20% of the customer-payable amount (service price after any discount, plus 18% GST). On top of the commission, 18% GST is charged on the commission itself. Your payout is the customer-payable amount minus commission and commission GST.",
            },
            {
              q: "How do I handle a customer dispute?",
              a: "Go to Support → New Report → select 'Booking Issue' or 'Payment Issue'. Provide the booking ID and details. Our team reviews disputes within 24-48 hours.",
            },
            {
              q: "Can I cancel a confirmed booking?",
              a: "Yes, but repeated vendor cancellations may affect your visibility and ranking. If you must cancel, do so as early as possible and provide a reason so we can notify the customer.",
            },
            {
              q: "How do I update my service prices?",
              a: "Go to Services in your dashboard sidebar. Click on any service to edit its price, duration, and description. Changes take effect immediately for new bookings.",
            },
            {
              q: "What happens if my KYC is rejected?",
              a: "You'll receive a notification explaining why. Common reasons include blurry documents or mismatched names. Re-upload corrected documents from your profile settings.",
            },
          ].map((faq, idx) => (
            <div key={idx} className="border rounded-lg">
              <button
                className="w-full flex items-center justify-between p-3 text-left hover:bg-accent/50 transition-colors"
                onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
              >
                <span className="text-sm font-medium pr-2">{faq.q}</span>
                {expandedFaq === idx ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </button>
              {expandedFaq === idx && (
                <div className="px-3 pb-3">
                  <p className="text-sm text-muted-foreground">{faq.a}</p>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Emergency Contact */}
      <Card className="border-red-200/50 dark:border-red-800/50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-red-500" />
            <CardTitle className="text-red-600 dark:text-red-400">Emergency Contact</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="p-3 rounded-lg bg-red-50/50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <p className="text-sm font-medium">Platform Support</p>
              <p className="text-sm text-muted-foreground mt-1">
                For urgent issues during business hours
              </p>
              <p className="text-sm font-semibold mt-2">support@zynkio.com</p>
            </div>
            <div className="p-3 rounded-lg bg-red-50/50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
              <p className="text-sm font-medium">Safety Concerns</p>
              <p className="text-sm text-muted-foreground mt-1">
                Report safety incidents immediately
              </p>
              <p className="text-sm font-semibold mt-2">safety@zynkio.com</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            For non-urgent issues, please use the &quot;New Report&quot; button
            above. Response time: 24-48 hours.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
