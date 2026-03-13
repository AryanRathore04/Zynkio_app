"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/hooks/use-toast";
import {
  Settings,
  MapPin,
  Bell,
  MessageSquare,
  Loader2,
  Save,
} from "lucide-react";

interface VendorSettingsSectionProps {
  vendorId: string;
}

export function VendorSettingsSection({ vendorId }: VendorSettingsSectionProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Travel Radius Settings
  const [travelRadius, setTravelRadius] = useState(10); // km
  const [homeServiceEnabled, setHomeServiceEnabled] = useState(false);

  // Auto-Reminder Settings
  const [smsReminders, setSmsReminders] = useState(false);
  const [whatsappReminders, setWhatsappReminders] = useState(false);
  const [emailReminders, setEmailReminders] = useState(true);
  const [reminderTiming, setReminderTiming] = useState(24); // hours before appointment

  const handleSaveSettings = async () => {
    try {
      setSaving(true);
      const token = localStorage.getItem("accessToken");

      const response = await fetch("/api/vendor/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          travelRadius,
          homeServiceEnabled,
          reminderSettings: {
            sms: smsReminders,
            whatsapp: whatsappReminders,
            email: emailReminders,
            timingHours: reminderTiming,
          },
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save settings");
      }

      toast({
        title: "Settings saved",
        description: "Your preferences have been updated successfully.",
      });
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast({
        title: "Failed to save",
        description: "Could not update settings. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
          <p className="text-muted-foreground">
            Manage your service area and notification preferences
          </p>
        </div>
        <Button onClick={handleSaveSettings} disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save Changes
            </>
          )}
        </Button>
      </div>

      {/* Travel Radius Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            <CardTitle>Home Service Area</CardTitle>
          </div>
          <CardDescription>
            Set your travel radius for home service appointments
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="home-service" className="text-sm font-medium">
                Offer Home Services
              </Label>
              <p className="text-xs text-muted-foreground mt-1">
                Allow customers to book services at their location
              </p>
            </div>
            <Switch
              id="home-service"
              checked={homeServiceEnabled}
              onCheckedChange={setHomeServiceEnabled}
            />
          </div>

          {homeServiceEnabled && (
            <div className="space-y-4 pt-2">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <Label className="text-sm font-medium">
                    Maximum Travel Distance
                  </Label>
                  <span className="text-sm font-bold text-primary">
                    {travelRadius} km
                  </span>
                </div>
                <Slider
                  value={[travelRadius]}
                  onValueChange={(value) => setTravelRadius(value[0])}
                  min={1}
                  max={50}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-2">
                  <span>1 km</span>
                  <span>25 km</span>
                  <span>50 km</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  <strong>Note:</strong> Customers within {travelRadius} km of
                  your business location will be able to book home services.
                  Travel charges can be configured per service.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Auto-Reminder Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            <CardTitle>Auto-Reminders</CardTitle>
          </div>
          <CardDescription>
            Automatically send appointment reminders to customers
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            {/* SMS Reminders */}
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-green-500" />
                <div>
                  <Label htmlFor="sms-reminder" className="text-sm font-medium">
                    SMS Reminders
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Send text message reminders
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-orange-500 font-medium">
                  Coming Soon
                </span>
                <Switch
                  id="sms-reminder"
                  checked={smsReminders}
                  onCheckedChange={setSmsReminders}
                  disabled
                />
              </div>
            </div>

            {/* WhatsApp Reminders */}
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-green-600" />
                <div>
                  <Label
                    htmlFor="whatsapp-reminder"
                    className="text-sm font-medium"
                  >
                    WhatsApp Reminders
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Send reminders via WhatsApp
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-orange-500 font-medium">
                  Coming Soon
                </span>
                <Switch
                  id="whatsapp-reminder"
                  checked={whatsappReminders}
                  onCheckedChange={setWhatsappReminders}
                  disabled
                />
              </div>
            </div>

            {/* Email Reminders */}
            <div className="flex items-center justify-between p-3 rounded-lg border">
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-blue-500" />
                <div>
                  <Label
                    htmlFor="email-reminder"
                    className="text-sm font-medium"
                  >
                    Email Reminders
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Send email notifications
                  </p>
                </div>
              </div>
              <Switch
                id="email-reminder"
                checked={emailReminders}
                onCheckedChange={setEmailReminders}
              />
            </div>
          </div>

          {/* Reminder Timing */}
          <div className="space-y-4 pt-2">
            <div>
              <div className="flex items-center justify-between mb-4">
                <Label className="text-sm font-medium">
                  Send Reminder Before Appointment
                </Label>
                <span className="text-sm font-bold text-primary">
                  {reminderTiming}h
                </span>
              </div>
              <Slider
                value={[reminderTiming]}
                onValueChange={(value) => setReminderTiming(value[0])}
                min={1}
                max={72}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-2">
                <span>1 hour</span>
                <span>24 hours</span>
                <span>72 hours</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-muted/50 border">
            <p className="text-xs text-muted-foreground">
              <strong>How it works:</strong> When a booking is confirmed, the
              system will automatically send a reminder to the customer{" "}
              {reminderTiming} hour{reminderTiming > 1 ? "s" : ""} before the
              scheduled appointment via the channels you've enabled above.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
