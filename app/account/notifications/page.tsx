"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Bell,
  BellRing,
  Mail,
  MessageSquare,
  Calendar,
  Tag,
  TrendingUp,
  Volume2,
  Loader2,
  Save,
  Settings,
  Shield,
  DollarSign,
  Users,
  FileText,
  AlertTriangle,
} from "lucide-react";

interface NotificationPreferences {
  channels: {
    email: boolean;
    sms: boolean;
    push: boolean;
    inApp: boolean;
  };
  categories: {
    bookingConfirmations: boolean;
    bookingReminders: boolean;
    bookingCancellations: boolean;
    paymentConfirmations: boolean;
    promotionalOffers: boolean;
    newMessages: boolean;
    reviewRequests: boolean;
    systemAnnouncements: boolean;
    newBookingAlerts: boolean;
    customerMessages: boolean;
    payoutNotifications: boolean;
    adminMessages: boolean;
    newVendorSignups: boolean;
    kycSubmissions: boolean;
    disputeAlerts: boolean;
    paymentIssues: boolean;
  };
  timing: {
    quietHoursEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
    reminderBefore24h: boolean;
    reminderBefore2h: boolean;
    reminderBefore30m: boolean;
  };
  soundEnabled: boolean;
}

const DEFAULT_PREFS: NotificationPreferences = {
  channels: { email: true, sms: false, push: true, inApp: true },
  categories: {
    bookingConfirmations: true,
    bookingReminders: true,
    bookingCancellations: true,
    paymentConfirmations: true,
    promotionalOffers: false,
    newMessages: true,
    reviewRequests: true,
    systemAnnouncements: true,
    newBookingAlerts: true,
    customerMessages: true,
    payoutNotifications: true,
    adminMessages: true,
    newVendorSignups: true,
    kycSubmissions: true,
    disputeAlerts: true,
    paymentIssues: true,
  },
  timing: {
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "08:00",
    reminderBefore24h: true,
    reminderBefore2h: false,
    reminderBefore30m: false,
  },
  soundEnabled: true,
};

export default function AccountNotificationsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_PREFS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const fetchPrefs = useCallback(async () => {
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) return;

      const res = await fetch("/api/notifications/preferences", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          setPrefs({
            channels: { ...DEFAULT_PREFS.channels, ...data.data.channels },
            categories: {
              ...DEFAULT_PREFS.categories,
              ...data.data.categories,
            },
            timing: { ...DEFAULT_PREFS.timing, ...data.data.timing },
            soundEnabled: data.data.soundEnabled ?? DEFAULT_PREFS.soundEnabled,
          });
        }
      }
    } catch (err) {
      console.error("Failed to load notification preferences:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrefs();
  }, [fetchPrefs]);

  if (!user) {
    router.push("/signin" as Route);
    return null;
  }

  const toggleChannel = (key: keyof NotificationPreferences["channels"]) => {
    setPrefs((p) => ({
      ...p,
      channels: { ...p.channels, [key]: !p.channels[key] },
    }));
    setHasChanges(true);
  };

  const toggleCategory = (
    key: keyof NotificationPreferences["categories"],
  ) => {
    setPrefs((p) => ({
      ...p,
      categories: { ...p.categories, [key]: !p.categories[key] },
    }));
    setHasChanges(true);
  };

  const toggleTiming = (key: keyof NotificationPreferences["timing"]) => {
    setPrefs((p) => ({
      ...p,
      timing: { ...p.timing, [key]: !p.timing[key] },
    }));
    setHasChanges(true);
  };

  const setTimingValue = (
    key: keyof NotificationPreferences["timing"],
    value: string,
  ) => {
    setPrefs((p) => ({
      ...p,
      timing: { ...p.timing, [key]: value },
    }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const token = localStorage.getItem("accessToken");
      if (!token) throw new Error("Not authenticated");

      const res = await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(prefs),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");

      toast({
        title: "Preferences saved",
        description: "Your notification preferences have been updated.",
      });
      setHasChanges(false);
    } catch (err: any) {
      toast({
        title: "Save failed",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-rose-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-secondary to-accent">
      {/* Header */}
      <header className="bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-4 shadow-md sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="p-2 hover:bg-white/20 rounded-full transition-all"
            >
              <ArrowLeft className="h-5 w-5 text-white" />
            </Button>
            <div className="flex items-center gap-2">
              <Settings className="h-6 w-6 text-white" />
              <h1 className="text-lg font-bold text-white">
                Notification Settings
              </h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 pb-20">
        {/* Notification Channels */}
        <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Notification Channels
          </h2>
          <div className="space-y-4">
            <ToggleItem
              icon={<Mail className="h-5 w-5 text-blue-600" />}
              title="Email Notifications"
              description="Receive updates via email"
              enabled={prefs.channels.email}
              onToggle={() => toggleChannel("email")}
            />
            <ToggleItem
              icon={<MessageSquare className="h-5 w-5 text-green-600" />}
              title="SMS Notifications"
              description="Get alerts via text message"
              enabled={prefs.channels.sms}
              onToggle={() => toggleChannel("sms")}
            />
            <ToggleItem
              icon={<BellRing className="h-5 w-5 text-rose-600" />}
              title="Push Notifications"
              description="Browser desktop notifications"
              enabled={prefs.channels.push}
              onToggle={() => toggleChannel("push")}
            />
            <ToggleItem
              icon={<Bell className="h-5 w-5 text-indigo-600" />}
              title="In-App Notifications"
              description="Notifications within the app"
              enabled={prefs.channels.inApp}
              onToggle={() => toggleChannel("inApp")}
            />
          </div>
        </div>

        {/* What to Notify About */}
        <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            What to Notify About
          </h2>
          <div className="space-y-4">
            <ToggleItem
              icon={<Calendar className="h-5 w-5 text-purple-600" />}
              title="Booking Confirmations"
              description="When your booking is confirmed"
              enabled={prefs.categories.bookingConfirmations}
              onToggle={() => toggleCategory("bookingConfirmations")}
            />
            <ToggleItem
              icon={<Calendar className="h-5 w-5 text-amber-600" />}
              title="Booking Reminders"
              description="Reminders before appointments"
              enabled={prefs.categories.bookingReminders}
              onToggle={() => toggleCategory("bookingReminders")}
            />
            <ToggleItem
              icon={<Calendar className="h-5 w-5 text-red-600" />}
              title="Booking Cancellations"
              description="When bookings are cancelled"
              enabled={prefs.categories.bookingCancellations}
              onToggle={() => toggleCategory("bookingCancellations")}
            />
            <ToggleItem
              icon={<DollarSign className="h-5 w-5 text-green-600" />}
              title="Payment Confirmations"
              description="Payment receipts and confirmations"
              enabled={prefs.categories.paymentConfirmations}
              onToggle={() => toggleCategory("paymentConfirmations")}
            />
            <ToggleItem
              icon={<Tag className="h-5 w-5 text-amber-600" />}
              title="Promotional Offers"
              description="Special deals and discounts"
              enabled={prefs.categories.promotionalOffers}
              onToggle={() => toggleCategory("promotionalOffers")}
            />
            <ToggleItem
              icon={<MessageSquare className="h-5 w-5 text-teal-600" />}
              title="New Messages"
              description="Chat messages from vendors"
              enabled={prefs.categories.newMessages}
              onToggle={() => toggleCategory("newMessages")}
            />
            <ToggleItem
              icon={<TrendingUp className="h-5 w-5 text-indigo-600" />}
              title="Review Requests"
              description="Requests to review completed services"
              enabled={prefs.categories.reviewRequests}
              onToggle={() => toggleCategory("reviewRequests")}
            />
            <ToggleItem
              icon={<Bell className="h-5 w-5 text-muted-foreground" />}
              title="System Announcements"
              description="Important platform updates"
              enabled={prefs.categories.systemAnnouncements}
              onToggle={() => toggleCategory("systemAnnouncements")}
            />
          </div>
        </div>

        {/* Vendor-Specific Categories */}
        {(user.userType === "vendor" || user.userType === "admin") && (
          <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Shield className="h-5 w-5 text-rose-600" />
              Vendor Notifications
            </h2>
            <div className="space-y-4">
              <ToggleItem
                icon={<BellRing className="h-5 w-5 text-blue-600" />}
                title="New Booking Alerts"
                description="When a customer books your service"
                enabled={prefs.categories.newBookingAlerts}
                onToggle={() => toggleCategory("newBookingAlerts")}
              />
              <ToggleItem
                icon={<MessageSquare className="h-5 w-5 text-teal-600" />}
                title="Customer Messages"
                description="Messages from customers"
                enabled={prefs.categories.customerMessages}
                onToggle={() => toggleCategory("customerMessages")}
              />
              <ToggleItem
                icon={<DollarSign className="h-5 w-5 text-green-600" />}
                title="Payout Notifications"
                description="Payment transfers and payout updates"
                enabled={prefs.categories.payoutNotifications}
                onToggle={() => toggleCategory("payoutNotifications")}
              />
              <ToggleItem
                icon={<Shield className="h-5 w-5 text-purple-600" />}
                title="Admin Messages"
                description="Messages from platform admin"
                enabled={prefs.categories.adminMessages}
                onToggle={() => toggleCategory("adminMessages")}
              />
            </div>
          </div>
        )}

        {/* Admin-Specific Categories */}
        {user.userType === "admin" && (
          <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Shield className="h-5 w-5 text-amber-600" />
              Admin Notifications
            </h2>
            <div className="space-y-4">
              <ToggleItem
                icon={<Users className="h-5 w-5 text-blue-600" />}
                title="New Vendor Signups"
                description="When a new vendor registers"
                enabled={prefs.categories.newVendorSignups}
                onToggle={() => toggleCategory("newVendorSignups")}
              />
              <ToggleItem
                icon={<FileText className="h-5 w-5 text-purple-600" />}
                title="KYC Submissions"
                description="When vendors submit KYC documents"
                enabled={prefs.categories.kycSubmissions}
                onToggle={() => toggleCategory("kycSubmissions")}
              />
              <ToggleItem
                icon={<AlertTriangle className="h-5 w-5 text-red-600" />}
                title="Dispute Alerts"
                description="When disputes are raised"
                enabled={prefs.categories.disputeAlerts}
                onToggle={() => toggleCategory("disputeAlerts")}
              />
              <ToggleItem
                icon={<DollarSign className="h-5 w-5 text-amber-600" />}
                title="Payment Issues"
                description="Failed transfers and payment problems"
                enabled={prefs.categories.paymentIssues}
                onToggle={() => toggleCategory("paymentIssues")}
              />
            </div>
          </div>
        )}

        {/* Reminder Timing */}
        <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Reminder Timing
          </h2>
          <div className="space-y-4">
            <ToggleItem
              icon={<Calendar className="h-5 w-5 text-blue-600" />}
              title="24 Hours Before"
              description="Get reminded a day before"
              enabled={prefs.timing.reminderBefore24h as boolean}
              onToggle={() => toggleTiming("reminderBefore24h")}
            />
            <ToggleItem
              icon={<Calendar className="h-5 w-5 text-amber-600" />}
              title="2 Hours Before"
              description="Get reminded 2 hours before"
              enabled={prefs.timing.reminderBefore2h as boolean}
              onToggle={() => toggleTiming("reminderBefore2h")}
            />
            <ToggleItem
              icon={<Calendar className="h-5 w-5 text-red-600" />}
              title="30 Minutes Before"
              description="Last-minute reminder"
              enabled={prefs.timing.reminderBefore30m as boolean}
              onToggle={() => toggleTiming("reminderBefore30m")}
            />

            <Separator />

            <ToggleItem
              icon={<Bell className="h-5 w-5 text-muted-foreground" />}
              title="Quiet Hours"
              description="Pause non-urgent notifications"
              enabled={prefs.timing.quietHoursEnabled as boolean}
              onToggle={() => toggleTiming("quietHoursEnabled")}
            />
            {prefs.timing.quietHoursEnabled && (
              <div className="grid grid-cols-2 gap-4 pl-8">
                <div>
                  <Label className="text-sm text-muted-foreground">
                    From
                  </Label>
                  <input
                    type="time"
                    value={prefs.timing.quietHoursStart as string}
                    onChange={(e) =>
                      setTimingValue("quietHoursStart", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">
                    Until
                  </Label>
                  <input
                    type="time"
                    value={prefs.timing.quietHoursEnd as string}
                    onChange={(e) =>
                      setTimingValue("quietHoursEnd", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sound Settings */}
        <div className="bg-background rounded-2xl shadow-sm p-6 mb-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Sound & Alerts
          </h2>
          <ToggleItem
            icon={<Volume2 className="h-5 w-5 text-rose-600" />}
            title="Notification Sounds"
            description="Play sound for notifications"
            enabled={prefs.soundEnabled}
            onToggle={() => {
              setPrefs((p) => ({ ...p, soundEnabled: !p.soundEnabled }));
              setHasChanges(true);
            }}
          />
        </div>

        {/* Save Button */}
        <Button
          onClick={handleSave}
          disabled={isSaving || !hasChanges}
          className="w-full bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white"
        >
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              {hasChanges ? "Save Preferences" : "No Changes"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

function ToggleItem({
  icon,
  title,
  description,
  enabled,
  onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-start gap-3 pb-4 border-b border-border last:border-0 last:pb-0">
      <div className="flex-shrink-0 mt-1">{icon}</div>
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-foreground text-sm mb-1">
          {title}
        </h3>
        <p className="text-xs text-muted-foreground">
          {description}
        </p>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`
          relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full
          border-2 border-transparent transition-colors duration-200 ease-in-out
          focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2
          ${enabled ? "bg-rose-600" : "bg-muted"}
        `}
        role="switch"
        aria-checked={enabled}
      >
        <span
          className={`
            pointer-events-none inline-block h-5 w-5 transform rounded-full
            bg-white shadow ring-0 transition duration-200 ease-in-out
            ${enabled ? "translate-x-5" : "translate-x-0"}
          `}
        />
      </button>
    </div>
  );
}
