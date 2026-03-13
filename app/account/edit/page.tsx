"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Camera,
  Loader2,
  MapPin,
  Building2,
  Save,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  profileImage?: string;
  description?: string;
  businessName?: string;
  businessType?: string;
  businessAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
}

export default function EditProfilePage() {
  const { user, userProfile, refreshUserProfile } = useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [formData, setFormData] = useState<UserProfile>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    profileImage: "",
    description: "",
    businessName: "",
    businessType: "",
    businessAddress: {
      street: "",
      city: "",
      state: "",
      zipCode: "",
    },
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Fetch user profile on mount
  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) {
        router.push("/signin" as Route);
        return;
      }

      try {
        const token = localStorage.getItem("accessToken");
        if (!token) {
          router.push("/signin" as Route);
          return;
        }

        const response = await fetch("/api/user/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setFormData({
            firstName: data.user.firstName || "",
            lastName: data.user.lastName || "",
            email: data.user.email || "",
            phone: data.user.phone || "",
            profileImage: data.user.profileImage || "",
            description: data.user.description || "",
            businessName: data.user.businessName || "",
            businessType: data.user.businessType || "",
            businessAddress: data.user.businessAddress || {
              street: "",
              city: "",
              state: "",
              zipCode: "",
            },
          });
          setImagePreview(data.user.profileImage || null);
        } else {
          setError("Failed to load profile data");
        }
      } catch (err) {
        console.error("Error fetching profile:", err);
        setError("Unable to load profile. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [user, router]);

  // Warn about unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setHasUnsavedChanges(true);
    setFormErrors((prev) => ({ ...prev, [name]: "" }));

    if (name.startsWith("businessAddress.")) {
      const field = name.split(".")[1];
      setFormData((prev) => ({
        ...prev,
        businessAddress: {
          ...prev.businessAddress!,
          [field]: value,
        },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    // Name validation: letters, spaces, hyphens, apostrophes only (XSS prevention)
    const nameRegex = /^[A-Za-z\s'\-]+$/;

    if (!formData.firstName.trim()) {
      errors.firstName = "First name is required";
    } else if (formData.firstName.trim().length < 2) {
      errors.firstName = "First name must be at least 2 characters";
    } else if (formData.firstName.trim().length > 50) {
      errors.firstName = "First name must be less than 50 characters";
    } else if (!nameRegex.test(formData.firstName.trim())) {
      errors.firstName = "First name can only contain letters, spaces, hyphens, and apostrophes";
    }

    if (!formData.lastName.trim()) {
      errors.lastName = "Last name is required";
    } else if (formData.lastName.trim().length < 2) {
      errors.lastName = "Last name must be at least 2 characters";
    } else if (formData.lastName.trim().length > 50) {
      errors.lastName = "Last name must be less than 50 characters";
    } else if (!nameRegex.test(formData.lastName.trim())) {
      errors.lastName = "Last name can only contain letters, spaces, hyphens, and apostrophes";
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = "Invalid email format";
    }

    // Phone validation: must be exactly 10 digits (after stripping formatting)
    if (formData.phone) {
      const cleanPhone = formData.phone.replace(/[\s\-\.\(\)\+]/g, "");
      const phoneDigits = cleanPhone.startsWith("91") && cleanPhone.length === 12
        ? cleanPhone.slice(2)
        : cleanPhone;
      if (!/^\d{10}$/.test(phoneDigits)) {
        errors.phone = "Phone number must be exactly 10 digits";
      }
    }

    // Vendor-specific validations
    if (user?.userType === "vendor") {
      if (!formData.businessName?.trim()) {
        errors.businessName = "Business name is required for vendors";
      } else if (formData.businessName.trim().length > 100) {
        errors.businessName = "Business name must be less than 100 characters";
      }
      if (!formData.businessType?.trim()) {
        errors.businessType = "Business type is required for vendors";
      }

      // Pincode/ZIP validation
      if (formData.businessAddress?.zipCode) {
        const zip = formData.businessAddress.zipCode.trim();
        if (zip && !/^\d{5,6}$/.test(zip)) {
          errors["businessAddress.zipCode"] = "ZIP/Postal code must be 5 or 6 digits";
        }
      }
    }

    // Description length check
    if (formData.description && formData.description.length > 1000) {
      errors.description = "Description must be less than 1000 characters";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setError("Please select a valid image file (JPEG, PNG, or WebP)");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5MB");
      return;
    }

    setIsUploadingImage(true);
    setError(null);

    try {
      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      // Upload image
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload/image", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to upload image");
      }

      const data = await response.json();
      setFormData((prev) => ({ ...prev, profileImage: data.url }));
      setHasUnsavedChanges(true);
      setSuccess("Image uploaded successfully! Don't forget to save.");
    } catch (err) {
      console.error("Error uploading image:", err);
      setError("Failed to upload image. Please try again.");
      setImagePreview(formData.profileImage || null);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!validateForm()) {
      setError("Please fix the errors in the form");
      return;
    }

    setIsSaving(true);

    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        throw new Error("No authentication token found");
      }

      const updateData: any = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phone: formData.phone.trim() || undefined,
        profileImage: formData.profileImage || undefined,
        description: formData.description?.trim() || undefined,
      };

      // Add vendor-specific fields
      if (user?.userType === "vendor") {
        updateData.businessName = formData.businessName?.trim();
        updateData.businessType = formData.businessType?.trim();
        updateData.businessAddress = formData.businessAddress;
      }

      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update profile");
      }

      setSuccess("Profile updated successfully!");
      setHasUnsavedChanges(false);

      // Refresh user profile in context
      if (refreshUserProfile) {
        await refreshUserProfile();
      }

      // Redirect after a short delay
      setTimeout(() => {
        router.push("/account" as Route);
      }, 1500);
    } catch (err: any) {
      console.error("Error updating profile:", err);
      setError(err.message || "Failed to update profile. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-secondary to-accent">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-rose-500 mx-auto mb-4" />
          <div className="text-muted-foreground">Loading profile...</div>
        </div>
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
              onClick={() => {
                if (hasUnsavedChanges) {
                  if (
                    confirm(
                      "You have unsaved changes. Are you sure you want to leave?",
                    )
                  ) {
                    router.back();
                  }
                } else {
                  router.back();
                }
              }}
              className="p-2 hover:bg-white/20 rounded-full transition-all"
            >
              <ArrowLeft className="h-5 w-5 text-white" />
            </Button>
            <h1 className="text-lg font-bold text-white">Edit Profile</h1>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 pb-20">
        {/* Success Message */}
        {success && (
          <div className="mb-4 bg-green-50 border-l-4 border-green-400 p-4 rounded-lg shadow-sm">
            <div className="flex items-center">
              <CheckCircle className="h-5 w-5 text-green-400 mr-2 flex-shrink-0" />
              <p className="text-sm text-green-700 font-medium">{success}</p>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-4 bg-red-50 border-l-4 border-red-400 p-4 rounded-lg shadow-sm">
            <div className="flex items-center">
              <AlertCircle className="h-5 w-5 text-red-400 mr-2 flex-shrink-0" />
              <p className="text-sm text-red-700 font-medium">{error}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Profile Image Section */}
          <div className="bg-background rounded-2xl shadow-sm p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Camera className="h-5 w-5 text-rose-600" />
              Profile Picture
            </h2>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative">
                <div className="w-32 h-32 rounded-full overflow-hidden bg-gradient-to-br from-rose-400 to-pink-600 flex items-center justify-center shadow-lg ring-4 ring-white">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="h-16 w-16 text-white" />
                  )}
                </div>
                {isUploadingImage && (
                  <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 text-center sm:text-left">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleImageSelect}
                  className="hidden"
                  disabled={isUploadingImage}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="mb-2"
                >
                  <Camera className="h-4 w-4 mr-2" />
                  {isUploadingImage ? "Uploading..." : "Change Photo"}
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  JPG, PNG or WebP. Max size 5MB.
                </p>
              </div>
            </div>
          </div>

          {/* Basic Information */}
          <div className="bg-background rounded-2xl shadow-sm p-6">
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <User className="h-5 w-5 text-rose-600" />
              Basic Information
            </h2>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label
                    htmlFor="firstName"
                    className="text-sm font-medium text-foreground"
                  >
                    First Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="firstName"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleInputChange}
                    className={cn(
                      "mt-1",
                      formErrors.firstName && "border-red-500",
                    )}
                    placeholder="John"
                  />
                  {formErrors.firstName && (
                    <p className="text-xs text-red-500 mt-1">
                      {formErrors.firstName}
                    </p>
                  )}
                </div>

                <div>
                  <Label
                    htmlFor="lastName"
                    className="text-sm font-medium text-foreground"
                  >
                    Last Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="lastName"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleInputChange}
                    className={cn(
                      "mt-1",
                      formErrors.lastName && "border-red-500",
                    )}
                    placeholder="Doe"
                  />
                  {formErrors.lastName && (
                    <p className="text-xs text-red-500 mt-1">
                      {formErrors.lastName}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <Label
                  htmlFor="email"
                  className="text-sm font-medium text-foreground flex items-center gap-2"
                >
                  <Mail className="h-4 w-4" />
                  Email
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className={cn("mt-1", formErrors.email && "border-red-500")}
                  placeholder="john.doe@example.com"
                  disabled
                />
                {formErrors.email && (
                  <p className="text-xs text-red-500 mt-1">
                    {formErrors.email}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Email cannot be changed for security reasons
                </p>
              </div>

              <div>
                <Label
                  htmlFor="phone"
                  className="text-sm font-medium text-foreground flex items-center gap-2"
                >
                  <Phone className="h-4 w-4" />
                  Phone Number
                </Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleInputChange}
                  className={cn("mt-1", formErrors.phone && "border-red-500")}
                  placeholder="+1 (555) 123-4567"
                />
                {formErrors.phone && (
                  <p className="text-xs text-red-500 mt-1">
                    {formErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <Label
                  htmlFor="description"
                  className="text-sm font-medium text-foreground"
                >
                  About / Bio
                </Label>
                <Textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  className="mt-1"
                  placeholder="Tell us a little about yourself..."
                  rows={3}
                />
              </div>
            </div>
          </div>

          {/* Vendor-Specific Fields */}
          {user?.userType === "vendor" && (
            <>
              <div className="bg-background rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-rose-600" />
                  Business Information
                </h2>

                <div className="space-y-4">
                  <div>
                    <Label
                      htmlFor="businessName"
                      className="text-sm font-medium text-foreground"
                    >
                      Business Name <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="businessName"
                      name="businessName"
                      value={formData.businessName}
                      onChange={handleInputChange}
                      className={cn(
                        "mt-1",
                        formErrors.businessName && "border-red-500",
                      )}
                      placeholder="My Beauty Salon"
                    />
                    {formErrors.businessName && (
                      <p className="text-xs text-red-500 mt-1">
                        {formErrors.businessName}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label
                      htmlFor="businessType"
                      className="text-sm font-medium text-foreground"
                    >
                      Business Type <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="businessType"
                      name="businessType"
                      value={formData.businessType}
                      onChange={handleInputChange}
                      className={cn(
                        "mt-1",
                        formErrors.businessType && "border-red-500",
                      )}
                      placeholder="Salon, Spa, etc."
                    />
                    {formErrors.businessType && (
                      <p className="text-xs text-red-500 mt-1">
                        {formErrors.businessType}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-background rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-rose-600" />
                  Business Address
                </h2>

                <div className="space-y-4">
                  <div>
                    <Label
                      htmlFor="businessAddress.street"
                      className="text-sm font-medium text-foreground"
                    >
                      Street Address
                    </Label>
                    <Input
                      id="businessAddress.street"
                      name="businessAddress.street"
                      value={formData.businessAddress?.street}
                      onChange={handleInputChange}
                      className="mt-1"
                      placeholder="123 Main Street"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label
                        htmlFor="businessAddress.city"
                        className="text-sm font-medium text-foreground"
                      >
                        City
                      </Label>
                      <Input
                        id="businessAddress.city"
                        name="businessAddress.city"
                        value={formData.businessAddress?.city}
                        onChange={handleInputChange}
                        className="mt-1"
                        placeholder="New York"
                      />
                    </div>

                    <div>
                      <Label
                        htmlFor="businessAddress.state"
                        className="text-sm font-medium text-foreground"
                      >
                        State/Province
                      </Label>
                      <Input
                        id="businessAddress.state"
                        name="businessAddress.state"
                        value={formData.businessAddress?.state}
                        onChange={handleInputChange}
                        className="mt-1"
                        placeholder="NY"
                      />
                    </div>
                  </div>

                  <div>
                    <Label
                      htmlFor="businessAddress.zipCode"
                      className="text-sm font-medium text-foreground"
                    >
                      ZIP/Postal Code
                    </Label>
                    <Input
                      id="businessAddress.zipCode"
                      name="businessAddress.zipCode"
                      value={formData.businessAddress?.zipCode}
                      onChange={handleInputChange}
                      className="mt-1"
                      placeholder="10001"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Save Button */}
          <div className="bg-background rounded-2xl shadow-sm p-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                type="submit"
                disabled={isSaving || isUploadingImage}
                className="flex-1 bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (hasUnsavedChanges) {
                    if (
                      confirm(
                        "You have unsaved changes. Are you sure you want to cancel?",
                      )
                    ) {
                      router.push("/account" as Route);
                    }
                  } else {
                    router.push("/account" as Route);
                  }
                }}
                disabled={isSaving}
                className="sm:w-32"
              >
                Cancel
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
