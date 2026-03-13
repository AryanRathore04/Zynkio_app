"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  CheckCircle,
  AlertTriangle,
  Info,
  Building2,
  CreditCard,
  Shield,
} from "lucide-react";
import { toast } from "sonner";

interface PayoutSettings {
  accountNumber?: string;
  ifscCode?: string;
  accountHolderName?: string;
  bankName?: string;
  accountType?: "savings" | "current";
  upiId?: string;
  isVerified: boolean;
  verifiedAt?: string;
  lastUpdated?: string;
}

interface PayoutSettingsFormProps {
  onSuccess?: () => void;
}

export default function PayoutSettingsForm({
  onSuccess,
}: PayoutSettingsFormProps) {
  const [loading, setLoading] = useState(false);
  const [fetchingSettings, setFetchingSettings] = useState(true);
  const [existingSettings, setExistingSettings] =
    useState<PayoutSettings | null>(null);
  const [formData, setFormData] = useState({
    accountNumber: "",
    confirmAccountNumber: "",
    ifscCode: "",
    accountHolderName: "",
    bankName: "",
    accountType: "savings" as "savings" | "current",
    upiId: "",
    panNumber: "",
    gstNumber: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchPayoutSettings();
  }, []);

  const fetchPayoutSettings = async () => {
    try {
      setFetchingSettings(true);
      const response = await fetch("/api/vendor/payouts/connect");
      const result = await response.json();

      if (result.success && result.data) {
        setExistingSettings(result.data);
      }
    } catch (error) {
      console.error("Error fetching payout settings:", error);
    } finally {
      setFetchingSettings(false);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // Account number validation
    if (!formData.accountNumber || formData.accountNumber.length < 9) {
      newErrors.accountNumber = "Account number must be at least 9 digits";
    }

    if (formData.accountNumber !== formData.confirmAccountNumber) {
      newErrors.confirmAccountNumber = "Account numbers do not match";
    }

    // IFSC code validation
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!ifscRegex.test(formData.ifscCode)) {
      newErrors.ifscCode = "Invalid IFSC code format (e.g., SBIN0001234)";
    }

    // Account holder name validation
    if (!formData.accountHolderName || formData.accountHolderName.length < 3) {
      newErrors.accountHolderName = "Account holder name is required";
    }

    // PAN validation (optional but recommended)
    if (formData.panNumber) {
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      if (!panRegex.test(formData.panNumber)) {
        newErrors.panNumber = "Invalid PAN format (e.g., ABCDE1234F)";
      }
    }

    // GST validation (optional)
    if (formData.gstNumber) {
      const gstRegex =
        /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstRegex.test(formData.gstNumber)) {
        newErrors.gstNumber = "Invalid GST format";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/vendor/payouts/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          accountNumber: formData.accountNumber,
          ifscCode: formData.ifscCode.toUpperCase(),
          accountHolderName: formData.accountHolderName,
          bankName: formData.bankName,
          accountType: formData.accountType,
          upiId: formData.upiId || undefined,
          panNumber: formData.panNumber.toUpperCase() || undefined,
          gstNumber: formData.gstNumber.toUpperCase() || undefined,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.details || "Failed to connect bank account",
        );
      }

      toast.success("Bank account connected successfully!");

      // Refresh settings
      await fetchPayoutSettings();

      // Reset form
      setFormData({
        accountNumber: "",
        confirmAccountNumber: "",
        ifscCode: "",
        accountHolderName: "",
        bankName: "",
        accountType: "savings",
        upiId: "",
        panNumber: "",
        gstNumber: "",
      });

      onSuccess?.();
    } catch (error: any) {
      console.error("Error connecting bank account:", error);
      toast.error(error.message || "Failed to connect bank account");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  if (fetchingSettings) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  // If settings already exist, show them
  if (existingSettings) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Bank Account Details
              </CardTitle>
              <CardDescription>
                Your bank account for receiving payouts
              </CardDescription>
            </div>
            {existingSettings.isVerified && (
              <Badge
                variant="secondary"
                className="flex items-center gap-1 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100"
              >
                <CheckCircle className="h-3 w-3" />
                Verified
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <Shield className="h-4 w-4" />
            <AlertDescription>
              Your bank account is securely connected. You will receive your
              payout (booking amount minus commission and GST) automatically.
            </AlertDescription>
          </Alert>

          <div className="grid gap-4">
            <div>
              <Label className="text-sm text-muted-foreground">
                Account Number
              </Label>
              <div className="text-lg font-mono">
                {existingSettings.accountNumber}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-muted-foreground">
                  IFSC Code
                </Label>
                <div className="text-lg font-mono">
                  {existingSettings.ifscCode}
                </div>
              </div>

              <div>
                <Label className="text-sm text-muted-foreground">
                  Account Type
                </Label>
                <div className="text-lg capitalize">
                  {existingSettings.accountType}
                </div>
              </div>
            </div>

            <div>
              <Label className="text-sm text-muted-foreground">
                Account Holder Name
              </Label>
              <div className="text-lg">
                {existingSettings.accountHolderName}
              </div>
            </div>

            {existingSettings.bankName && (
              <div>
                <Label className="text-sm text-muted-foreground">
                  Bank Name
                </Label>
                <div className="text-lg">{existingSettings.bankName}</div>
              </div>
            )}

            {existingSettings.upiId && (
              <div>
                <Label className="text-sm text-muted-foreground">UPI ID</Label>
                <div className="text-lg font-mono">
                  {existingSettings.upiId}
                </div>
              </div>
            )}

            {existingSettings.verifiedAt && (
              <div>
                <Label className="text-sm text-muted-foreground">
                  Verified On
                </Label>
                <div className="text-sm">
                  {new Date(existingSettings.verifiedAt).toLocaleString()}
                </div>
              </div>
            )}
          </div>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              To update your bank account details, please contact support.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  // Show form if no settings exist
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Connect Your Bank Account
        </CardTitle>
        <CardDescription>
          Add your bank account to receive payouts automatically. You'll receive
          your payout after commission and GST deduction.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <Alert>
            <Shield className="h-4 w-4" />
            <AlertDescription>
              Your bank details are encrypted and securely stored. Only the last
              4 digits will be visible.
            </AlertDescription>
          </Alert>

          {/* Account Number */}
          <div className="space-y-2">
            <Label htmlFor="accountNumber">
              Bank Account Number <span className="text-destructive">*</span>
            </Label>
            <Input
              id="accountNumber"
              type="text"
              value={formData.accountNumber}
              onChange={(e) =>
                handleInputChange("accountNumber", e.target.value)
              }
              placeholder="Enter your account number"
              maxLength={20}
              className={errors.accountNumber ? "border-destructive" : ""}
            />
            {errors.accountNumber && (
              <p className="text-sm text-destructive">{errors.accountNumber}</p>
            )}
          </div>

          {/* Confirm Account Number */}
          <div className="space-y-2">
            <Label htmlFor="confirmAccountNumber">
              Confirm Account Number <span className="text-destructive">*</span>
            </Label>
            <Input
              id="confirmAccountNumber"
              type="text"
              value={formData.confirmAccountNumber}
              onChange={(e) =>
                handleInputChange("confirmAccountNumber", e.target.value)
              }
              placeholder="Re-enter your account number"
              maxLength={20}
              className={
                errors.confirmAccountNumber ? "border-destructive" : ""
              }
            />
            {errors.confirmAccountNumber && (
              <p className="text-sm text-destructive">
                {errors.confirmAccountNumber}
              </p>
            )}
          </div>

          {/* IFSC Code */}
          <div className="space-y-2">
            <Label htmlFor="ifscCode">
              IFSC Code <span className="text-destructive">*</span>
            </Label>
            <Input
              id="ifscCode"
              type="text"
              value={formData.ifscCode}
              onChange={(e) =>
                handleInputChange("ifscCode", e.target.value.toUpperCase())
              }
              placeholder="SBIN0001234"
              maxLength={11}
              className={errors.ifscCode ? "border-destructive" : ""}
            />
            {errors.ifscCode && (
              <p className="text-sm text-destructive">{errors.ifscCode}</p>
            )}
          </div>

          {/* Account Holder Name */}
          <div className="space-y-2">
            <Label htmlFor="accountHolderName">
              Account Holder Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="accountHolderName"
              type="text"
              value={formData.accountHolderName}
              onChange={(e) =>
                handleInputChange("accountHolderName", e.target.value)
              }
              placeholder="As per bank records"
              className={errors.accountHolderName ? "border-destructive" : ""}
            />
            {errors.accountHolderName && (
              <p className="text-sm text-destructive">
                {errors.accountHolderName}
              </p>
            )}
          </div>

          {/* Bank Name */}
          <div className="space-y-2">
            <Label htmlFor="bankName">Bank Name</Label>
            <Input
              id="bankName"
              type="text"
              value={formData.bankName}
              onChange={(e) => handleInputChange("bankName", e.target.value)}
              placeholder="e.g., State Bank of India"
            />
          </div>

          {/* Account Type */}
          <div className="space-y-2">
            <Label htmlFor="accountType">
              Account Type <span className="text-destructive">*</span>
            </Label>
            <select
              id="accountType"
              value={formData.accountType}
              onChange={(e) => handleInputChange("accountType", e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
            >
              <option value="savings">Savings</option>
              <option value="current">Current</option>
            </select>
          </div>

          {/* UPI ID (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="upiId">UPI ID (Optional)</Label>
            <Input
              id="upiId"
              type="text"
              value={formData.upiId}
              onChange={(e) => handleInputChange("upiId", e.target.value)}
              placeholder="yourname@upi"
            />
          </div>

          {/* PAN Number */}
          <div className="space-y-2">
            <Label htmlFor="panNumber">
              PAN Number{" "}
              <span className="text-muted-foreground">
                (Recommended for KYC)
              </span>
            </Label>
            <Input
              id="panNumber"
              type="text"
              value={formData.panNumber}
              onChange={(e) =>
                handleInputChange("panNumber", e.target.value.toUpperCase())
              }
              placeholder="ABCDE1234F"
              maxLength={10}
              className={errors.panNumber ? "border-destructive" : ""}
            />
            {errors.panNumber && (
              <p className="text-sm text-destructive">{errors.panNumber}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Required for transfers above ₹2,000 per day
            </p>
          </div>

          {/* GST Number (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="gstNumber">
              GST Number (Optional - For Businesses)
            </Label>
            <Input
              id="gstNumber"
              type="text"
              value={formData.gstNumber}
              onChange={(e) =>
                handleInputChange("gstNumber", e.target.value.toUpperCase())
              }
              placeholder="22AAAAA0000A1Z5"
              maxLength={15}
              className={errors.gstNumber ? "border-destructive" : ""}
            />
            {errors.gstNumber && (
              <p className="text-sm text-destructive">{errors.gstNumber}</p>
            )}
          </div>

          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Please double-check all details. Incorrect information may delay
              your payouts.
            </AlertDescription>
          </Alert>

          <Button type="submit" disabled={loading} className="w-full" size="lg">
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Connecting Account...
              </>
            ) : (
              <>
                <Shield className="mr-2 h-4 w-4" />
                Connect Bank Account Securely
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
