"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, DollarSign, Bell, Shield, Mail } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export function SettingsSection() {
  const [settings, setSettings] = useState({
    // Platform Settings
    platformName: "Zynkio",
    platformEmail: "support@zynkio.com",
    platformPhone: "+91 1234567890",

    // Commission Settings
    platformCommission: 20,
    paymentGatewayFee: 2.5,

    // Booking Settings
    maxBookingDays: 30,
    minBookingAdvance: 2,
    cancellationHours: 24,

    // Notification Settings
    emailNotifications: true,
    smsNotifications: false,
    pushNotifications: true,

    // Vendor Settings
    autoApproveVendors: false,
    minVendorRating: 3.5,
    requiredDocuments: true,

    // Security Settings
    twoFactorAuth: false,
    sessionTimeout: 30,
    maxLoginAttempts: 5,
  });

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/admin/settings", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.settings) {
          setSettings((prev) => ({
            ...prev,
            platformName: data.settings.platformName || prev.platformName,
            platformEmail: data.settings.supportEmail || prev.platformEmail,
            platformCommission:
              data.settings.commissionRate || prev.platformCommission,
            emailNotifications:
              data.settings.emailNotifications ?? prev.emailNotifications,
            smsNotifications:
              data.settings.smsNotifications ?? prev.smsNotifications,
            pushNotifications:
              data.settings.pushNotifications ?? prev.pushNotifications,
            autoApproveVendors:
              data.settings.autoApproveVendors ?? prev.autoApproveVendors,
            twoFactorAuth: data.settings.enableTwoFactor ?? prev.twoFactorAuth,
            sessionTimeout: data.settings.sessionTimeout || prev.sessionTimeout,
            maxLoginAttempts:
              data.settings.maxLoginAttempts || prev.maxLoginAttempts,
          }));
        }
      }
    } catch (error) {
      console.error("Error loading settings:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (section: string) => {
    setSaving(true);
    try {
      const token = localStorage.getItem("accessToken");

      // Map frontend settings to backend format
      const backendSettings = {
        platformName: settings.platformName,
        supportEmail: settings.platformEmail,
        commissionRate: settings.platformCommission,
        emailNotifications: settings.emailNotifications,
        smsNotifications: settings.smsNotifications,
        pushNotifications: settings.pushNotifications,
        autoApproveVendors: settings.autoApproveVendors,
        enableTwoFactor: settings.twoFactorAuth,
        sessionTimeout: settings.sessionTimeout,
        maxLoginAttempts: settings.maxLoginAttempts,
      };

      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(backendSettings),
      });

      if (response.ok) {
        toast({
          title: "Success",
          description:
            "Settings saved successfully. Changes will reflect across the platform.",
        });

        // Clear site settings cache so frontend picks up new values
        if (typeof window !== "undefined") {
          localStorage.removeItem("site_settings_cache");
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to save settings");
      }
    } catch (error: any) {
      console.error("Error saving settings:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to save settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="platform" className="space-y-6">
        <TabsList className="grid w-full grid-cols-5 bg-muted">
          <TabsTrigger
            value="platform"
            className="data-[state=active]:bg-background"
          >
            <Settings className="h-4 w-4 mr-2" />
            Platform
          </TabsTrigger>
          <TabsTrigger
            value="payments"
            className="data-[state=active]:bg-background"
          >
            <DollarSign className="h-4 w-4 mr-2" />
            Payments
          </TabsTrigger>
          <TabsTrigger
            value="notifications"
            className="data-[state=active]:bg-background"
          >
            <Bell className="h-4 w-4 mr-2" />
            Notifications
          </TabsTrigger>
          <TabsTrigger
            value="vendors"
            className="data-[state=active]:bg-background"
          >
            <Shield className="h-4 w-4 mr-2" />
            Vendors
          </TabsTrigger>
          <TabsTrigger
            value="security"
            className="data-[state=active]:bg-background"
          >
            <Shield className="h-4 w-4 mr-2" />
            Security
          </TabsTrigger>
        </TabsList>

        {/* Platform Settings */}
        <TabsContent value="platform">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Platform Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-foreground">Platform Name</Label>
                <Input
                  value={settings.platformName}
                  onChange={(e) =>
                    setSettings({ ...settings, platformName: e.target.value })
                  }
                  className="bg-background text-foreground border-border"
                />
              </div>
              <div>
                <Label className="text-foreground">Support Email</Label>
                <Input
                  type="email"
                  value={settings.platformEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, platformEmail: e.target.value })
                  }
                  className="bg-background text-foreground border-border"
                />
              </div>
              <div>
                <Label className="text-foreground">Support Phone</Label>
                <Input
                  value={settings.platformPhone}
                  onChange={(e) =>
                    setSettings({ ...settings, platformPhone: e.target.value })
                  }
                  className="bg-background text-foreground border-border"
                />
              </div>
              <Button onClick={() => handleSave("platform")} disabled={saving}>
                {saving ? "Saving..." : "Save Platform Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payment Settings */}
        <TabsContent value="payments">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Payment & Commission Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-foreground">
                  Platform Commission (%)
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={settings.platformCommission}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!isNaN(val) && val >= 0 && val <= 100) {
                      setSettings({
                        ...settings,
                        platformCommission: val,
                      });
                    }
                  }}
                  className="bg-background text-foreground border-border"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Commission charged on each booking (0-100%)
                </p>
              </div>
              <div>
                <Label className="text-foreground">
                  Payment Gateway Fee (%)
                </Label>
                <Input
                  type="number"
                  value={settings.paymentGatewayFee}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentGatewayFee: parseFloat(e.target.value),
                    })
                  }
                  className="bg-background text-foreground border-border"
                />
              </div>
              <div>
                <Label className="text-foreground">
                  Cancellation Window (hours)
                </Label>
                <Input
                  type="number"
                  value={settings.cancellationHours}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      cancellationHours: parseInt(e.target.value),
                    })
                  }
                  className="bg-background text-foreground border-border"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Users must cancel at least this many hours before booking
                </p>
              </div>
              <Button onClick={() => handleSave("payments")} disabled={saving}>
                {saving ? "Saving..." : "Save Payment Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notification Settings */}
        <TabsContent value="notifications">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Notification Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-foreground">Email Notifications</Label>
                  <p className="text-xs text-muted-foreground">
                    Send email notifications to users
                  </p>
                </div>
                <Switch
                  checked={settings.emailNotifications}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, emailNotifications: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-foreground">SMS Notifications</Label>
                  <p className="text-xs text-muted-foreground">
                    Send SMS notifications to users
                  </p>
                </div>
                <Switch
                  checked={settings.smsNotifications}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, smsNotifications: checked })
                  }
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-foreground">Push Notifications</Label>
                  <p className="text-xs text-muted-foreground">
                    Send push notifications to mobile apps
                  </p>
                </div>
                <Switch
                  checked={settings.pushNotifications}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, pushNotifications: checked })
                  }
                />
              </div>
              <Button
                onClick={() => handleSave("notifications")}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Notification Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Vendor Settings */}
        <TabsContent value="vendors">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Vendor Management Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-foreground">
                    Auto-Approve Vendors
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Automatically approve new vendor registrations
                  </p>
                </div>
                <Switch
                  checked={settings.autoApproveVendors}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, autoApproveVendors: checked })
                  }
                />
              </div>
              <div>
                <Label className="text-foreground">Minimum Vendor Rating</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={settings.minVendorRating}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      minVendorRating: parseFloat(e.target.value),
                    })
                  }
                  className="bg-background text-foreground border-border"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Vendors below this rating will be flagged
                </p>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-foreground">Require Documents</Label>
                  <p className="text-xs text-muted-foreground">
                    Require vendors to upload verification documents
                  </p>
                </div>
                <Switch
                  checked={settings.requiredDocuments}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, requiredDocuments: checked })
                  }
                />
              </div>
              <Button onClick={() => handleSave("vendors")} disabled={saving}>
                {saving ? "Saving..." : "Save Vendor Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Settings */}
        <TabsContent value="security">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground">
                Security Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-foreground">
                    Two-Factor Authentication
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Require 2FA for admin users
                  </p>
                </div>
                <Switch
                  checked={settings.twoFactorAuth}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, twoFactorAuth: checked })
                  }
                />
              </div>
              <div>
                <Label className="text-foreground">
                  Session Timeout (minutes)
                </Label>
                <Input
                  type="number"
                  value={settings.sessionTimeout}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      sessionTimeout: parseInt(e.target.value),
                    })
                  }
                  className="bg-background text-foreground border-border"
                />
              </div>
              <div>
                <Label className="text-foreground">Max Login Attempts</Label>
                <Input
                  type="number"
                  value={settings.maxLoginAttempts}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      maxLoginAttempts: parseInt(e.target.value),
                    })
                  }
                  className="bg-background text-foreground border-border"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Account will be locked after this many failed attempts
                </p>
              </div>
              <Button onClick={() => handleSave("security")} disabled={saving}>
                {saving ? "Saving..." : "Save Security Settings"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
