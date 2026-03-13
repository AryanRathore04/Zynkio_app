"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, CheckCircle, MessageSquare } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface FeedbackReportDialogProps {
  trigger?: React.ReactNode;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function FeedbackReportDialog({
  trigger,
  defaultOpen = false,
  onOpenChange,
}: FeedbackReportDialogProps) {
  const { user, userProfile } = useAuth();
  const [open, setOpen] = useState(defaultOpen);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Form state
  const [issueType, setIssueType] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState(user?.email || "");
  const [bookingId, setBookingId] = useState("");

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    onOpenChange?.(newOpen);

    // Reset form when closing
    if (!newOpen) {
      setTimeout(() => {
        setSubmitted(false);
        setIssueType("");
        setMessage("");
        setBookingId("");
      }, 300);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!issueType) {
      toast({
        title: "Issue type required",
        description: "Please select an issue type",
        variant: "destructive",
      });
      return;
    }

    if (!message.trim()) {
      toast({
        title: "Message required",
        description: "Please describe your issue or feedback",
        variant: "destructive",
      });
      return;
    }

    if (!user && !email.trim()) {
      toast({
        title: "Email required",
        description: "Please provide your email address",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);

    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/feedback/report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({
          issueType,
          message: message.trim(),
          email: email.trim(),
          relatedBookingId: bookingId.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to submit report");
      }

      setSubmitted(true);

      toast({
        title: "Report submitted successfully",
        description: "We'll review your feedback and get back to you soon.",
      });

      // Close dialog after 2 seconds
      setTimeout(() => {
        handleOpenChange(false);
      }, 2000);
    } catch (error: any) {
      console.error("Error submitting report:", error);
      toast({
        title: "Failed to submit report",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-[550px]">
        {!submitted ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Report a Problem / Feedback
              </DialogTitle>
              <DialogDescription>
                Let us know about any issues or share your feedback to help us
                improve.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Issue Type */}
              <div className="space-y-2">
                <Label htmlFor="issueType">
                  Issue Type <span className="text-destructive">*</span>
                </Label>
                <Select value={issueType} onValueChange={setIssueType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select issue type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="technical_issue">
                      Technical Issue
                    </SelectItem>
                    <SelectItem value="booking_problem">
                      Booking Problem
                    </SelectItem>
                    <SelectItem value="payment_issue">Payment Issue</SelectItem>
                    <SelectItem value="app_feedback">App Feedback</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Email (if not logged in) */}
              {!user && (
                <div className="space-y-2">
                  <Label htmlFor="email">
                    Email <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              )}

              {/* Message */}
              <div className="space-y-2">
                <Label htmlFor="message">
                  Message / Description{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="message"
                  placeholder="Please describe your issue or feedback in detail..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  maxLength={2000}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  {message.length}/2000 characters
                </p>
              </div>

              {/* Optional Booking ID */}
              <div className="space-y-2">
                <Label htmlFor="bookingId">Related Booking ID (Optional)</Label>
                <Input
                  id="bookingId"
                  placeholder="e.g., BK123456"
                  value={bookingId}
                  onChange={(e) => setBookingId(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  If this issue is related to a specific booking
                </p>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit Report"}
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <div className="py-8 text-center">
            <CheckCircle className="mx-auto h-16 w-16 text-green-500 mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              Report Submitted Successfully!
            </h3>
            <p className="text-muted-foreground">
              Thank you for your feedback. We'll review it and get back to you
              soon.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
