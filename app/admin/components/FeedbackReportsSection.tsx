"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  MessageSquare,
  AlertCircle,
  CheckCircle,
  Clock,
  User,
  Mail,
  Calendar,
  FileText,
  RefreshCw,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface FeedbackReport {
  _id: string;
  role: "vendor" | "customer" | "anonymous";
  userId?: string;
  userName: string;
  userEmail: string;
  issueType: string;
  message: string;
  relatedBookingId?: string;
  status: "open" | "in_review" | "resolved";
  adminResponse?: string;
  adminId?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export function FeedbackReportsSection() {
  const [reports, setReports] = useState<FeedbackReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [selectedReport, setSelectedReport] = useState<FeedbackReport | null>(
    null,
  );
  const [responseDialogOpen, setResponseDialogOpen] = useState(false);
  const [adminResponse, setAdminResponse] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusCounts, setStatusCounts] = useState({
    open: 0,
    in_review: 0,
    resolved: 0,
  });

  useEffect(() => {
    loadReports();
  }, [statusFilter, roleFilter]);

  const loadReports = async () => {
    try {
      setLoading(true);
      let token = localStorage.getItem("accessToken");

      if (!token) {
        toast({
          title: "Authentication required",
          description: "Please log in to view reports",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      const queryParams = new URLSearchParams();
      if (statusFilter !== "all") queryParams.append("status", statusFilter);
      if (roleFilter !== "all") queryParams.append("role", roleFilter);

      let response = await fetch(
        `/api/feedback/admin/reports?${queryParams.toString()}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      // Handle token expiration
      if (response.status === 401 || response.status === 403) {
        try {
          const refreshResponse = await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "include",
          });

          if (refreshResponse.ok) {
            const refreshData = await refreshResponse.json();
            const newToken = refreshData.accessToken;
            if (newToken) {
              token = newToken;
              localStorage.setItem("accessToken", newToken);

              // Retry with new token
              response = await fetch(
                `/api/feedback/admin/reports?${queryParams.toString()}`,
                {
                  headers: { Authorization: `Bearer ${newToken}` },
                },
              );
            }
          }
        } catch (refreshError) {
          console.error("Token refresh failed:", refreshError);
        }
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to fetch reports");
      }

      const data = await response.json();
      setReports(data.reports || []);
      setStatusCounts(data.statusCounts || { open: 0, in_review: 0, resolved: 0 });
    } catch (error: any) {
      console.error("Error loading reports:", error);
      toast({
        title: "Failed to load reports",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenResponseDialog = (report: FeedbackReport) => {
    setSelectedReport(report);
    setAdminResponse(report.adminResponse || "");
    setNewStatus(report.status);
    setResponseDialogOpen(true);
  };

  const handleSubmitResponse = async () => {
    if (!selectedReport) return;

    setSubmitting(true);
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch(
        `/api/feedback/admin/${selectedReport._id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: newStatus,
            adminResponse: adminResponse.trim() || undefined,
          }),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to update report");
      }

      toast({
        title: "Report updated successfully",
        description: "The user will be notified of your response.",
      });

      setResponseDialogOpen(false);
      setSelectedReport(null);
      setAdminResponse("");
      loadReports(); // Refresh list
    } catch (error: any) {
      console.error("Error updating report:", error);
      toast({
        title: "Failed to update report",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return (
          <Badge variant="destructive" className="gap-1">
            <AlertCircle className="h-3 w-3" />
            Open
          </Badge>
        );
      case "in_review":
        return (
          <Badge variant="default" className="gap-1 bg-yellow-500">
            <Clock className="h-3 w-3" />
            In Review
          </Badge>
        );
      case "resolved":
        return (
          <Badge variant="default" className="gap-1 bg-green-500">
            <CheckCircle className="h-3 w-3" />
            Resolved
          </Badge>
        );
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      vendor: "bg-purple-500",
      customer: "bg-blue-500",
      anonymous: "bg-gray-500",
    };

    return (
      <Badge className={colors[role] || "bg-gray-500"}>
        {role.charAt(0).toUpperCase() + role.slice(1)}
      </Badge>
    );
  };

  const getIssueTypeLabel = (type: string) => {
    return type
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  return (
    <div className="space-y-6">
      {/* Header with Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Reports
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {statusCounts.open +
                statusCounts.in_review +
                statusCounts.resolved}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Open
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500 dark:text-red-400">
              {statusCounts.open}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              In Review
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-500 dark:text-yellow-400">
              {statusCounts.in_review}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Resolved
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500 dark:text-green-400">
              {statusCounts.resolved}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Reports Table */}
      <Card className="bg-card border-border">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <MessageSquare className="h-5 w-5" />
                Feedback & Problem Reports
              </CardTitle>
              <CardDescription>
                Manage user feedback and support tickets
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadReports}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex gap-4 mb-4">
            <div className="flex-1">
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label>Role</Label>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="vendor">Vendor</SelectItem>
                  <SelectItem value="customer">Customer</SelectItem>
                  <SelectItem value="anonymous">Anonymous</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Reports Table */}
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading reports...
            </div>
          ) : reports.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No reports found
            </div>
          ) : (
            <div className="border rounded-lg border-border bg-background">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Issue Type</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.map((report) => (
                    <TableRow key={report._id}>
                      <TableCell>{getStatusBadge(report.status)}</TableCell>
                      <TableCell>{getRoleBadge(report.role)}</TableCell>
                      <TableCell className="font-medium">
                        {getIssueTypeLabel(report.issueType)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="text-sm font-medium">
                            {report.userName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {report.userEmail}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md">
                        <div className="text-sm line-clamp-2">
                          {report.message}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(report.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenResponseDialog(report)}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Response Dialog */}
      <Dialog open={responseDialogOpen} onOpenChange={setResponseDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-card border-border text-foreground">
          {selectedReport && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Feedback Report Details
                </DialogTitle>
                <DialogDescription>
                  Review and respond to this feedback report
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                {/* Report Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Status</Label>
                    <div className="mt-1">
                      {getStatusBadge(selectedReport.status)}
                    </div>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Role</Label>
                    <div className="mt-1">
                      {getRoleBadge(selectedReport.role)}
                    </div>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Issue Type</Label>
                    <div className="mt-1 font-medium">
                      {getIssueTypeLabel(selectedReport.issueType)}
                    </div>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Created</Label>
                    <div className="mt-1">
                      {format(
                        new Date(selectedReport.createdAt),
                        "MMM d, yyyy 'at' h:mm a",
                      )}
                    </div>
                  </div>
                </div>

                {/* User Info */}
                <div className="border-t pt-4 border-border">
                  <Label className="text-muted-foreground mb-2 block">
                    User Information
                  </Label>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span>{selectedReport.userName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span>{selectedReport.userEmail}</span>
                    </div>
                  </div>
                </div>

                {/* Message */}
                <div className="border-t pt-4 border-border">
                  <Label className="text-muted-foreground mb-2 block">
                    Message
                  </Label>
                  <div className="bg-muted/50 p-4 rounded-lg">
                    <p className="text-sm whitespace-pre-wrap text-foreground">
                      {selectedReport.message}
                    </p>
                  </div>
                </div>

                {/* Related Booking */}
                {selectedReport.relatedBookingId && (
                  <div className="border-t pt-4 border-border">
                    <Label className="text-muted-foreground mb-2 block">
                      Related Booking
                    </Label>
                    <code className="text-sm bg-muted/50 px-2 py-1 rounded text-foreground">
                      {selectedReport.relatedBookingId}
                    </code>
                  </div>
                )}

                {/* Admin Actions */}
                <div className="border-t pt-4 border-border">
                  <Label className="mb-2 block text-foreground">Update Status</Label>
                  <Select value={newStatus} onValueChange={setNewStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_review">In Review</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="mb-2 block text-foreground">Admin Response</Label>
                  <Textarea
                    value={adminResponse}
                    onChange={(e) => setAdminResponse(e.target.value)}
                    placeholder="Type your response to the user (optional)..."
                    rows={5}
                    maxLength={2000}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {adminResponse.length}/2000 characters
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setResponseDialogOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button onClick={handleSubmitResponse} disabled={submitting}>
                  {submitting ? "Updating..." : "Update Report"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
