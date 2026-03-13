"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Upload, X, ImageIcon } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { LocationPicker } from "@/components/LocationPicker";

interface VendorProfile {
  businessName: string;
  businessType: string;
  businessAddress: string;
  area?: string; // NEW: Area/Locality field
  city: string;
  state: string;
  zipCode: string;
  country: string;
  phone: string;
  email: string;
  description: string;
  amenities: string[];
  profileImage?: string;
  images?: string[];
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  structuredVendorId?: string; // Read-only: shown only to vendor e.g. SAL452012001
}

interface ProfileSectionProps {
  profile: VendorProfile;
  onUpdateProfile: (profile: any) => Promise<void>;
  onUploadThumbnail: (file: File) => Promise<void>;
  onUploadImages: (files: FileList) => Promise<void>;
  onDeleteImage: (imageUrl: string) => Promise<void>;
}

export function ProfileSection({
  profile,
  onUpdateProfile,
  onUploadThumbnail,
  onUploadImages,
  onDeleteImage,
}: ProfileSectionProps) {
  const [formData, setFormData] = useState(profile);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onUpdateProfile(formData);
      toast({
        title: "Success",
        description: "Profile updated successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    }
  };

  const handleThumbnailUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingThumbnail(true);
    try {
      await onUploadThumbnail(file);
      toast({
        title: "Success",
        description: "Thumbnail uploaded successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload thumbnail",
        variant: "destructive",
      });
    } finally {
      setUploadingThumbnail(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingImages(true);
    try {
      await onUploadImages(files);
      toast({
        title: "Success",
        description: "Images uploaded successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload images",
        variant: "destructive",
      });
    } finally {
      setUploadingImages(false);
    }
  };

  const handleDeleteImage = async (imageUrl: string) => {
    if (confirm("Are you sure you want to delete this image?")) {
      try {
        await onDeleteImage(imageUrl);
        toast({
          title: "Success",
          description: "Image deleted successfully",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete image",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      <Card className="bg-card border-border">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-foreground">Business Profile</CardTitle>
            {profile.structuredVendorId && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">Vendor ID</span>
                <Badge variant="outline" className="font-mono text-sm bg-primary/10 text-primary border-primary/20 px-3 py-1 select-all cursor-text">
                  {profile.structuredVendorId}
                </Badge>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="businessName">Business Name</Label>
                  <Input
                    id="businessName"
                    value={formData.businessName || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, businessName: e.target.value })
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="businessType">Business Type</Label>
                  <Input
                    id="businessType"
                    value={formData.businessType || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, businessType: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  rows={4}
                  placeholder="Tell customers about your business"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email || ""}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
            </div>

            {/* Address */}
            <div className="space-y-4 border-t border-border pt-6">
              <LocationPicker
                address={formData.businessAddress || ""}
                area={formData.area || ""}
                city={formData.city || ""}
                state={formData.state || ""}
                zipCode={formData.zipCode || ""}
                country={formData.country || ""}
                coordinates={formData.coordinates || null}
                onAddressChange={(value) =>
                  setFormData((prev) => ({ ...prev, businessAddress: value }))
                }
                onAreaChange={(value) =>
                  setFormData((prev) => ({ ...prev, area: value }))
                }
                onCityChange={(value) =>
                  setFormData((prev) => ({ ...prev, city: value }))
                }
                onStateChange={(value) =>
                  setFormData((prev) => ({ ...prev, state: value }))
                }
                onZipCodeChange={(value) =>
                  setFormData((prev) => ({ ...prev, zipCode: value }))
                }
                onCountryChange={(value) =>
                  setFormData((prev) => ({ ...prev, country: value }))
                }
                onCoordinatesChange={(coords) =>
                  setFormData((prev) => ({ ...prev, coordinates: coords }))
                }
              />
            </div>

            {/* Featured Thumbnail */}
            <div className="space-y-4 border-t border-border pt-6">
              <Label className="text-lg font-semibold text-foreground">
                Featured Thumbnail
              </Label>
              <p className="text-sm text-muted-foreground">
                Upload a featured image that represents your business
              </p>
              <div className="flex items-center gap-4">
                <label
                  htmlFor="thumbnail-upload"
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg cursor-pointer hover:bg-primary/90 transition-colors"
                >
                  <Upload className="h-4 w-4" />
                  {uploadingThumbnail ? "Uploading..." : "Upload Thumbnail"}
                </label>
                <input
                  id="thumbnail-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleThumbnailUpload}
                  disabled={uploadingThumbnail}
                  className="hidden"
                />
              </div>
              <div className="mt-4">
                {profile.profileImage ? (
                  <div className="relative w-full max-w-md aspect-video rounded-lg overflow-hidden border">
                    <img
                      src={profile.profileImage}
                      alt="Business thumbnail"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-border rounded-lg p-8 text-center bg-muted/30">
                    <ImageIcon className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground text-sm">
                      No featured thumbnail set yet.
                    </p>
                    <p className="text-muted-foreground text-xs mt-1">
                      Upload a featured image to make your business stand out!
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Business Gallery */}
            <div className="space-y-4 border-t border-border pt-6">
              <Label className="text-lg font-semibold text-foreground">
                Business Gallery
              </Label>
              <p className="text-sm text-muted-foreground">
                Upload multiple images to showcase your business, services, and
                facilities.
              </p>
              <div className="flex items-center gap-4">
                <label
                  htmlFor="image-upload"
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg cursor-pointer hover:bg-primary/90 transition-colors"
                >
                  <Upload className="h-4 w-4" />
                  {uploadingImages ? "Uploading..." : "Upload Images"}
                </label>
                <input
                  id="image-upload"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  disabled={uploadingImages}
                  className="hidden"
                />
                <span className="text-sm text-muted-foreground">
                  Upload multiple images of your business
                </span>
              </div>

              {/* Image Gallery */}
              {profile.images && profile.images.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {profile.images.map((imageUrl, index) => (
                    <div
                      key={index}
                      className="relative group aspect-square rounded-lg overflow-hidden border hover:border-primary transition-colors"
                    >
                      <img
                        src={imageUrl}
                        alt={`Business image ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteImage(imageUrl)}
                        className="absolute top-2 right-2 bg-destructive text-destructive-foreground p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive/90"
                        title="Delete image"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                  <ImageIcon className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">
                    No images uploaded yet. Add images to showcase your
                    business!
                  </p>
                </div>
              )}
            </div>

            <Button type="submit" className="w-full">
              Update Profile
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
