"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { FeedbackReportDialog } from "@/components/feedback/FeedbackReportDialog";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  CheckCircle2,
  Search,
  MessageSquarePlus,
  AlertCircle,
  Loader2,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Report {
  _id: string;
  issueType: string;
  message: string;
  email: string;
  bookingId?: string;
  status: "open" | "in_review" | "resolved";
  adminResponse?: string;
  createdAt: string;
  updatedAt: string;
}

const STATUS_CONFIG = {
  open: {
    label: "Open",
    icon: Clock,
    bg: "bg-yellow-50",
    text: "text-yellow-700",
    border: "border-yellow-200",
    dot: "bg-yellow-400",
  },
  in_review: {
    label: "In Review",
    icon: Search,
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
    dot: "bg-blue-400",
  },
  resolved: {
    label: "Resolved",
    icon: CheckCircle2,
    bg: "bg-green-50",
    text: "text-green-700",
    border: "border-green-200",
    dot: "bg-green-400",
  },
};

const ISSUE_LABELS: Record<string, string> = {
  bug: "Bug Report",
  feature: "Feature Request",
  complaint: "Complaint",
  billing: "Billing Issue",
  other: "Other",
  account: "Account Issue",
  booking: "Booking Issue",
  service: "Service Issue",
};

export default function CustomerReportsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("accessToken");
      if (!token) {
        setError("Please sign in to view your reports");
        return;
      }

      const params = new URLSearchParams({
        page: page.toString(),
        limit: "10",
      });
      if (statusFilter !== "all") {
        params.set("status", statusFilter);
      }

      const res = await fetch(`/api/feedback/report?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error("Failed to fetch reports");
      }

      const data = await res.json();
      setReports(data.reports || []);
      setTotalPages(data.pagination?.pages || 1);
    } catch (err) {
      console.error("Error fetching reports:", err);
      setError("Unable to load your reports. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    if (user) {
      fetchReports();
    }
  }, [user, fetchReports]);

  useEffect(() => {
    if (!user && !loading) {
      router.push("/signin" as Route);
    }
  }, [user, loading, router]);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const handleNewReport = () => {
    // Refresh after submitting a new report
    setTimeout(() => fetchReports(), 1000);
  };

  return (
    <div className="min-h-screen bg-secondary">
      {/* Header */}
      <header className="bg-gradient-to-r from-primary to-primary/80 px-4 py-4 shadow-sm">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="p-2 hover:bg-white/20 rounded-full transition-all"
              >
                <ArrowLeft className="h-5 w-5 text-white" />
              </Button>
              <h1 className="text-lg font-bold text-white">My Reports</h1>
            </div>
            <FeedbackReportDialog
              trigger={
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/20"
                >
                  <MessageSquarePlus className="h-5 w-5 mr-1" />
                  New
                </Button>
              }
              onOpenChange={(open) => {
                if (!open) handleNewReport();
              }}
            />
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 pb-20">
        {/* Status Filter Tabs */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {[
            { value: "all", label: "All" },
            { value: "open", label: "Open" },
            { value: "in_review", label: "In Review" },
            { value: "resolved", label: "Resolved" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all",
                statusFilter === tab.value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-background text-muted-foreground hover:bg-accent border border-border",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Error State */}
        {error && (
          <div className="mt-4 bg-red-50 border-l-4 border-red-400 p-3 rounded-lg">
            <div className="flex items-center">
              <AlertCircle className="h-5 w-5 text-red-400 mr-2 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary mr-2" />
            <span className="text-muted-foreground">Loading reports...</span>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && reports.length === 0 && (
          <div className="mt-8 text-center py-12 bg-background rounded-2xl shadow-sm border border-border">
            <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
            <h3 className="font-semibold text-foreground mb-1">
              No reports yet
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {statusFilter !== "all"
                ? `No ${statusFilter.replace("_", " ")} reports found`
                : "Submit a report if you need help or want to share feedback"}
            </p>
            <FeedbackReportDialog
              trigger={
                <Button className="bg-primary hover:bg-primary/85 text-primary-foreground">
                  <MessageSquarePlus className="h-4 w-4 mr-2" />
                  Submit a Report
                </Button>
              }
              onOpenChange={(open) => {
                if (!open) handleNewReport();
              }}
            />
          </div>
        )}

        {/* Reports List */}
        {!loading && reports.length > 0 && (
          <div className="mt-4 space-y-3">
            {reports.map((report) => {
              const status = STATUS_CONFIG[report.status] || STATUS_CONFIG.open;
              const StatusIcon = status.icon;
              const isExpanded = expandedId === report._id;

              return (
                <div
                  key={report._id}
                  className="bg-background rounded-xl shadow-sm border border-border overflow-hidden"
                >
                  {/* Report Header - always visible */}
                  <button
                    onClick={() =>
                      setExpandedId(isExpanded ? null : report._id)
                    }
                    className="w-full flex items-center gap-3 p-4 text-left hover:bg-accent transition-colors"
                  >
                    <div
                      className={cn(
                        "flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center",
                        status.bg,
                      )}
                    >
                      <StatusIcon className={cn("h-5 w-5", status.text)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground text-sm truncate">
                          {ISSUE_LABELS[report.issueType] || report.issueType}
                        </span>
                        <span
                          className={cn(
                            "text-xs px-2 py-0.5 rounded-full font-medium",
                            status.bg,
                            status.text,
                          )}
                        >
                          {status.label}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatDate(report.createdAt)}
                        {report.bookingId && ` · Booking: ${report.bookingId}`}
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    )}
                  </button>

                  {/* Expanded Detail */}
                  {isExpanded && (
                    <div className="border-t border-border px-4 py-3 space-y-3">
                      {/* Message */}
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                          Your Message
                        </p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">
                          {report.message}
                        </p>
                      </div>

                      {/* Admin Response */}
                      {report.adminResponse && (
                        <div className="bg-teal-50 border border-teal-100 rounded-lg p-3">
                          <p className="text-xs font-semibold text-teal-700 uppercase tracking-wider mb-1">
                            Admin Response
                          </p>
                          <p className="text-sm text-teal-800 whitespace-pre-wrap">
                            {report.adminResponse}
                          </p>
                        </div>
                      )}

                      {/* No response yet */}
                      {!report.adminResponse &&
                        report.status !== "resolved" && (
                          <p className="text-xs text-muted-foreground/70 italic">
                            Awaiting admin response...
                          </p>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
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
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
