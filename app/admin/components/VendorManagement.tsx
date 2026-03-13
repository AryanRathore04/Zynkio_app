"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  Eye,
  Trash2,
  Star,
  IndianRupee,
  ArrowLeft,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ToggleLeft,
  ToggleRight,
  UserCog,
  Pencil,
  Ban,
  CheckCircle2,
  Store,
  Phone,
  MapPin,
  Clock,
  Tag,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

// Types
interface VendorSummary {
  _id: string;
  vendorId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  businessName?: string;
  businessType?: string;
  businessAddress?: {
    street?: string;
    area?: string;
    city?: string;
    state?: string;
    zipCode?: string;
  };
  status: string;
  vendorStatus?: string;
  verified?: boolean;
  averageRating?: number;
  ratingCount?: number;
  profileImage?: string;
  images?: string[];
  createdAt: string;
  servicesSummary: { total: number; active: number };
  bookingsSummary: { total: number; completed: number; revenue: number };
  reviewsSummary: { total: number; avgRating: number };
}

interface ServiceData {
  _id: string;
  name: string;
  description?: string;
  price: number;
  displayPrice?: number;
  duration: number;
  category?: string;
  isActive: boolean;
  images?: string[];
  features?: string[];
}

interface BookingData {
  _id: string;
  customerId: string;
  serviceId: string;
  datetime: string;
  status: string;
  totalPrice: number;
  paymentStatus?: string;
  createdAt: string;
}

interface ReviewData {
  _id: string;
  customerId: string;
  rating: number;
  reviewText: string;
  status: string;
  createdAt: string;
}

interface KYCDocument {
  type: string;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
  verified: boolean;
  verifiedAt?: string;
  rejectionReason?: string;
}

interface KYCVerification {
  _id: string;
  status: string;
  businessName?: string;
  businessType?: string;
  documents: KYCDocument[];
  submittedAt?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

interface VendorDetail {
  vendor: VendorSummary & {
    serviceType?: string;
    description?: string;
    kycStatus?: string;
    onboardingCompleted?: boolean;
    approvedAt?: string;
    phoneVerified?: boolean;
    payoutSettings?: Record<string, unknown>;
    location?: { coordinates?: { latitude: number; longitude: number } };
  };
  services: ServiceData[];
  bookings: BookingData[];
  reviews: ReviewData[];
  stats: {
    totalBookings: number;
    totalRevenue: number;
    completedBookings: number;
    cancelledBookings: number;
  };
  kycVerification: KYCVerification | null;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function VendorManagement() {
  const { refreshToken } = useAuth();
  const [vendors, setVendors] = useState<VendorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: 50,
    totalPages: 0,
  });

  // Detail view
  const [selectedVendor, setSelectedVendor] = useState<VendorDetail | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState(false);

  // Edit dialog
  const [editDialog, setEditDialog] = useState<{
    open: boolean;
    type: "profile" | "service";
    vendorId?: string;
    serviceId?: string;
  }>({ open: false, type: "profile" });
  const [editFormData, setEditFormData] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Auth fetch helper
  const authenticatedFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const token = localStorage.getItem("accessToken");
      if (!token) throw new Error("No access token found");

      let response = await fetch(url, {
        ...options,
        headers: {
          ...options.headers,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.status === 401) {
        await refreshToken();
        const newToken = localStorage.getItem("accessToken");
        if (!newToken) throw new Error("Session expired");
        response = await fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            Authorization: `Bearer ${newToken}`,
            "Content-Type": "application/json",
          },
        });
      }

      return response;
    },
    [refreshToken],
  );

  // Load vendors
  const loadVendors = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", "50");
        if (searchTerm) params.set("search", searchTerm);
        if (statusFilter !== "all") params.set("status", statusFilter);

        const response = await authenticatedFetch(
          `/api/admin/vendors?${params}`,
        );
        if (!response.ok) throw new Error("Failed to load vendors");

        const data = await response.json();
        setVendors(data.vendors || []);
        setPagination(data.pagination || { total: 0, page: 1, limit: 50, totalPages: 0 });
      } catch (error) {
        console.error("Error loading vendors:", error);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load vendors",
        });
      } finally {
        setLoading(false);
      }
    },
    [authenticatedFetch, searchTerm, statusFilter],
  );

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  // Load vendor detail
  const loadVendorDetail = async (vendorId: string) => {
    setDetailLoading(true);
    setShowDetail(true);
    try {
      const response = await authenticatedFetch(
        `/api/admin/vendors/${vendorId}`,
      );
      if (!response.ok) throw new Error("Failed to load vendor details");

      const data = await response.json();
      setSelectedVendor(data);
    } catch (error) {
      console.error("Error loading vendor detail:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load vendor details",
      });
      setShowDetail(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // Vendor actions
  const handleToggleVendor = async (
    vendorId: string,
    currentStatus: string,
  ) => {
    const action =
      currentStatus === "suspended" || currentStatus === "rejected"
        ? "enable"
        : "disable";
    try {
      const response = await authenticatedFetch(
        `/api/admin/vendors/${vendorId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ action }),
        },
      );
      if (!response.ok) throw new Error(`Failed to ${action} vendor`);

      toast({ title: `Vendor ${action}d successfully` });
      loadVendors(pagination.page);
      if (selectedVendor?.vendor._id === vendorId) {
        loadVendorDetail(vendorId);
      }
    } catch (error) {
      console.error(`Error ${action}ing vendor:`, error);
      toast({
        variant: "destructive",
        title: "Error",
        description: `Failed to ${action} vendor`,
      });
    }
  };

  const handleRemoveImage = async (vendorId: string, imageUrl: string) => {
    try {
      const response = await authenticatedFetch(
        `/api/admin/vendors/${vendorId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ action: "removeImage", imageUrl }),
        },
      );
      if (!response.ok) throw new Error("Failed to remove image");

      toast({ title: "Image removed" });
      if (selectedVendor?.vendor._id === vendorId) {
        loadVendorDetail(vendorId);
      }
    } catch (error) {
      console.error("Error removing image:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to remove image",
      });
    }
  };

  // Regenerate vendor ID using current profile data
  const handleRegenerateVendorId = async () => {
    if (!selectedVendor) return;
    setRegeneratingId(true);
    try {
      const response = await authenticatedFetch("/api/admin/fix-vendor-ids", {
        method: "POST",
        body: JSON.stringify({
          mongoId: selectedVendor.vendor._id,
          dryRun: false,
        }),
      });
      if (!response.ok) throw new Error("Failed to regenerate vendor ID");
      const data = await response.json();
      const result = data.results?.[0];
      toast({
        title: "Vendor ID regenerated",
        description: result
          ? `${result.oldVendorId} → ${result.newVendorId}`
          : "ID updated successfully",
      });
      loadVendorDetail(selectedVendor.vendor._id);
    } catch (error) {
      console.error("Error regenerating vendor ID:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to regenerate vendor ID",
      });
    } finally {
      setRegeneratingId(false);
    }
  };

  // Profile edit
  const openProfileEdit = (vendor: VendorDetail["vendor"]) => {
    setEditFormData({
      firstName: vendor.firstName || "",
      lastName: vendor.lastName || "",
      phone: vendor.phone || "",
      businessName: vendor.businessName || "",
      businessType: vendor.businessType || "",
      description: vendor.description || "",
      street: vendor.businessAddress?.street || "",
      city: vendor.businessAddress?.city || "",
      state: vendor.businessAddress?.state || "",
      zipCode: vendor.businessAddress?.zipCode || "",
    });
    setEditDialog({
      open: true,
      type: "profile",
      vendorId: vendor._id,
    });
  };

  const openServiceEdit = (vendorId: string, service: ServiceData) => {
    setEditFormData({
      name: service.name || "",
      description: service.description || "",
      price: String(service.price || 0),
      duration: String(service.duration || 0),
      category: service.category || "",
    });
    setEditDialog({
      open: true,
      type: "service",
      vendorId,
      serviceId: service._id,
    });
  };

  const handleSaveEdit = async () => {
    setSaving(true);
    try {
      if (editDialog.type === "profile" && editDialog.vendorId) {
        const updates: Record<string, unknown> = {};
        for (const key of [
          "firstName",
          "lastName",
          "phone",
          "businessName",
          "businessType",
          "description",
        ]) {
          if (editFormData[key] !== undefined) updates[key] = editFormData[key];
        }
        if (
          editFormData.street ||
          editFormData.city ||
          editFormData.state ||
          editFormData.zipCode
        ) {
          updates.businessAddress = {
            street: editFormData.street,
            city: editFormData.city,
            state: editFormData.state,
            zipCode: editFormData.zipCode,
          };
        }

        const response = await authenticatedFetch(
          `/api/admin/vendors/${editDialog.vendorId}`,
          {
            method: "PATCH",
            body: JSON.stringify({ updates }),
          },
        );
        if (!response.ok) throw new Error("Failed to update vendor profile");

        toast({ title: "Vendor profile updated" });
      }

      if (
        editDialog.type === "service" &&
        editDialog.vendorId &&
        editDialog.serviceId
      ) {
        const serviceUpdates: Record<string, unknown> = {
          name: editFormData.name,
          description: editFormData.description,
          price: parseFloat(editFormData.price) || 0,
          duration: parseInt(editFormData.duration) || 30,
          category: editFormData.category,
        };

        const response = await authenticatedFetch(
          `/api/admin/vendors/${editDialog.vendorId}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              action: "updateService",
              serviceId: editDialog.serviceId,
              serviceUpdates,
            }),
          },
        );
        if (!response.ok) throw new Error("Failed to update service");

        toast({ title: "Service updated" });
      }

      setEditDialog({ open: false, type: "profile" });
      if (editDialog.vendorId) {
        loadVendorDetail(editDialog.vendorId);
      }
      loadVendors(pagination.page);
    } catch (error) {
      console.error("Error saving:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save changes",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleService = async (
    vendorId: string,
    serviceId: string,
    isActive: boolean,
  ) => {
    try {
      const response = await authenticatedFetch(
        `/api/admin/vendors/${vendorId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "updateService",
            serviceId,
            serviceUpdates: { isActive: !isActive },
          }),
        },
      );
      if (!response.ok) throw new Error("Failed to toggle service");

      toast({ title: `Service ${isActive ? "deactivated" : "activated"}` });
      if (selectedVendor) loadVendorDetail(vendorId);
    } catch (error) {
      console.error("Error toggling service:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to toggle service",
      });
    }
  };

  // Status badge
  const getStatusBadge = (status: string) => {
    const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      approved: { label: "Active", variant: "default" },
      active: { label: "Active", variant: "default" },
      pending_approval: { label: "Pending", variant: "secondary" },
      rejected: { label: "Rejected", variant: "destructive" },
      suspended: { label: "Suspended", variant: "destructive" },
    };
    const badge = map[status] || { label: status, variant: "outline" as const };
    return <Badge variant={badge.variant}>{badge.label}</Badge>;
  };

  // ======== DETAIL VIEW ========
  if (showDetail) {
    if (detailLoading) {
      return (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">
            Loading vendor details...
          </span>
        </div>
      );
    }

    if (!selectedVendor) {
      return (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Vendor not found</p>
          <Button
            variant="outline"
            onClick={() => setShowDetail(false)}
            className="mt-4"
          >
            Back to list
          </Button>
        </div>
      );
    }

    const v = selectedVendor.vendor;

    return (
      <div className="space-y-6">
        {/* Header with back button */}
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDetail(false)}
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
          <div className="flex-1">
            <h2 className="text-xl font-bold">
              {v.businessName || `${v.firstName} ${v.lastName}`}
            </h2>
            <p className="text-sm text-muted-foreground">
              {v.vendorId || v._id} &bull; {v.email}
            </p>
          </div>
          <div className="flex gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openProfileEdit(v)}
                    className="gap-1.5"
                  >
                    <UserCog className="h-4 w-4" />
                    Edit Profile
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Edit vendor profile details</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            {v.status === "suspended" || v.status === "rejected" ? (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="sm"
                      onClick={() => handleToggleVendor(v._id, v.status)}
                      className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Enable
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Re-activate this vendor account</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleToggleVendor(v._id, v.status)}
                      className="gap-1.5"
                    >
                      <Ban className="h-4 w-4" />
                      Disable
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Suspend this vendor account</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold">
                {selectedVendor.stats.totalBookings}
              </div>
              <p className="text-xs text-muted-foreground">Total Bookings</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold">
                ₹{selectedVendor.stats.totalRevenue.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">Total Revenue</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold flex items-center gap-1">
                <Star className="h-4 w-4 text-yellow-500" />
                {v.averageRating?.toFixed(1) || "N/A"}
              </div>
              <p className="text-xs text-muted-foreground">
                {v.ratingCount || 0} ratings
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="text-2xl font-bold">
                {selectedVendor.services.length}
              </div>
              <p className="text-xs text-muted-foreground">Services</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabbed Content */}
        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid grid-cols-6 w-full">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="services">Services</TabsTrigger>
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="reviews">Reviews</TabsTrigger>
            <TabsTrigger value="images">Images</TabsTrigger>
            <TabsTrigger value="kyc">KYC Docs</TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle>Vendor Profile</CardTitle>
                <CardDescription>
                  Full vendor information — {getStatusBadge(v.status)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Name:
                    </span>
                    <p>
                      {v.firstName} {v.lastName}
                    </p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Email:
                    </span>
                    <p>{v.email}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Phone:
                    </span>
                    <p>{v.phone || "Not provided"}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Vendor ID:
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-sm">
                        {v.vendorId || "Not assigned"}
                      </span>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 shrink-0"
                              onClick={handleRegenerateVendorId}
                              disabled={regeneratingId}
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${regeneratingId ? "animate-spin" : ""}`}
                              />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            Regenerate vendor ID from current profile data
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Business Name:
                    </span>
                    <p>{v.businessName || "Not set"}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Business Type:
                    </span>
                    <p>{v.businessType || "Not set"}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Service Type:
                    </span>
                    <p>{v.serviceType || "Not set"}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      KYC Status:
                    </span>
                    <p>{v.kycStatus || "Not started"}</p>
                  </div>
                  <div className="md:col-span-2">
                    <span className="font-medium text-muted-foreground">
                      Address:
                    </span>
                    <p>
                      {[
                        v.businessAddress?.street,
                        v.businessAddress?.area,
                        v.businessAddress?.city,
                        v.businessAddress?.state,
                        v.businessAddress?.zipCode,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Not provided"}
                    </p>
                  </div>
                  <div className="md:col-span-2">
                    <span className="font-medium text-muted-foreground">
                      Description:
                    </span>
                    <p>{v.description || "No description"}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Phone Verified:
                    </span>
                    <p>{v.phoneVerified ? "Yes" : "No"}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Onboarding Completed:
                    </span>
                    <p>{v.onboardingCompleted ? "Yes" : "No"}</p>
                  </div>
                  <div>
                    <span className="font-medium text-muted-foreground">
                      Joined:
                    </span>
                    <p>{new Date(v.createdAt).toLocaleDateString()}</p>
                  </div>
                  {v.approvedAt && (
                    <div>
                      <span className="font-medium text-muted-foreground">
                        Approved At:
                      </span>
                      <p>{new Date(v.approvedAt).toLocaleDateString()}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Services Tab */}
          <TabsContent value="services">
            <Card>
              <CardHeader>
                <CardTitle>
                  Services ({selectedVendor.services.length})
                </CardTitle>
                <CardDescription>
                  All services offered by this vendor
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedVendor.services.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">
                    No services found
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedVendor.services.map((svc) => (
                        <TableRow key={svc._id}>
                          <TableCell className="font-medium">
                            {svc.name}
                          </TableCell>
                          <TableCell>{svc.category || "-"}</TableCell>
                          <TableCell>₹{svc.price}</TableCell>
                          <TableCell>{svc.duration} min</TableCell>
                          <TableCell>
                            <Badge
                              variant={svc.isActive ? "default" : "secondary"}
                            >
                              {svc.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => openServiceEdit(v._id, svc)}
                                      className="h-7 w-7 p-0 hover:bg-blue-500/10 hover:text-blue-400"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Edit service details</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() =>
                                        handleToggleService(v._id, svc._id, svc.isActive)
                                      }
                                      className={`h-7 w-7 p-0 ${
                                        svc.isActive
                                          ? "hover:bg-red-500/10 hover:text-red-400"
                                          : "hover:bg-emerald-500/10 hover:text-emerald-400"
                                      }`}
                                    >
                                      {svc.isActive ? (
                                        <ToggleRight className="h-3.5 w-3.5 text-emerald-400" />
                                      ) : (
                                        <ToggleLeft className="h-3.5 w-3.5 text-muted-foreground" />
                                      )}
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    {svc.isActive ? "Deactivate service" : "Activate service"}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bookings Tab */}
          <TabsContent value="bookings">
            <Card>
              <CardHeader>
                <CardTitle>
                  Recent Bookings ({selectedVendor.bookings.length})
                </CardTitle>
                <CardDescription>
                  {selectedVendor.stats.completedBookings} completed &bull;{" "}
                  {selectedVendor.stats.cancelledBookings} cancelled
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedVendor.bookings.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">
                    No bookings found
                  </p>
                ) : (
                  <ScrollArea className="h-[400px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Payment</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedVendor.bookings.map((bkg) => (
                          <TableRow key={bkg._id}>
                            <TableCell>
                              {new Date(
                                bkg.datetime || bkg.createdAt,
                              ).toLocaleDateString()}
                            </TableCell>
                            <TableCell>₹{bkg.totalPrice}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{bkg.status}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">
                                {bkg.paymentStatus || "N/A"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Reviews Tab */}
          <TabsContent value="reviews">
            <Card>
              <CardHeader>
                <CardTitle>
                  Reviews ({selectedVendor.reviews.length})
                </CardTitle>
                <CardDescription>
                  Average: {v.averageRating?.toFixed(1) || "N/A"} stars
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedVendor.reviews.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">
                    No reviews found
                  </p>
                ) : (
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-4">
                      {selectedVendor.reviews.map((review) => (
                        <div
                          key={review._id}
                          className="border rounded-lg p-4"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-1">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`h-3 w-3 ${i < review.rating ? "text-yellow-500 fill-yellow-500" : "text-muted-foreground"}`}
                                />
                              ))}
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {new Date(review.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm">{review.reviewText}</p>
                          <Badge variant="outline" className="mt-2 text-xs">
                            {review.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Images Tab */}
          <TabsContent value="images">
            <Card>
              <CardHeader>
                <CardTitle>Vendor Images</CardTitle>
                <CardDescription>
                  Profile image and gallery — click trash to remove
                </CardDescription>
              </CardHeader>
              <CardContent>
                {v.profileImage && (
                  <div className="mb-6">
                    <h4 className="text-sm font-medium mb-2">Profile Image</h4>
                    <div className="relative inline-block">
                      <img
                        src={v.profileImage}
                        alt="Profile"
                        className="w-32 h-32 rounded-lg object-cover"
                      />
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="absolute -top-2 -right-2 h-6 w-6 p-0"
                              onClick={() =>
                                handleRemoveImage(v._id, v.profileImage!)
                              }
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Remove profile image</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>
                )}

                <h4 className="text-sm font-medium mb-2">Gallery Images</h4>
                {!v.images || v.images.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">
                    No gallery images
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {v.images.map((img, idx) => (
                      <div key={idx} className="relative">
                        <img
                          src={img}
                          alt={`Gallery ${idx + 1}`}
                          className="w-full h-32 rounded-lg object-cover"
                        />
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="destructive"
                                size="sm"
                                className="absolute -top-2 -right-2 h-6 w-6 p-0"
                                onClick={() => handleRemoveImage(v._id, img)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Remove this image</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    ))}
                  </div>
                )}

                {/* Service Images */}
                {selectedVendor.services.some(
                  (s) => s.images && s.images.length > 0,
                ) && (
                  <div className="mt-6">
                    <h4 className="text-sm font-medium mb-2">
                      Service Images
                    </h4>
                    {selectedVendor.services
                      .filter((s) => s.images && s.images.length > 0)
                      .map((svc) => (
                        <div key={svc._id} className="mb-4">
                          <p className="text-xs text-muted-foreground mb-1">
                            {svc.name}
                          </p>
                          <div className="flex gap-2 flex-wrap">
                            {svc.images!.map((img, idx) => (
                              <img
                                key={idx}
                                src={img}
                                alt={`${svc.name} ${idx + 1}`}
                                className="w-24 h-24 rounded object-cover"
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* KYC Documents Tab */}
          <TabsContent value="kyc">
            <Card>
              <CardHeader>
                <CardTitle>KYC Documents</CardTitle>
                <CardDescription>
                  Identity and business verification documents submitted by this vendor
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!selectedVendor.kycVerification ? (
                  <p className="text-muted-foreground text-center py-6">
                    No KYC documents submitted yet
                  </p>
                ) : (
                  <div className="space-y-4">
                    {/* Summary row */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                      <div>
                        <span className="text-xs font-medium text-muted-foreground uppercase">Status</span>
                        <p className="mt-0.5">
                          <Badge variant={
                            selectedVendor.kycVerification.status === "approved" ? "default" :
                            selectedVendor.kycVerification.status === "rejected" ? "destructive" : "secondary"
                          }>
                            {selectedVendor.kycVerification.status}
                          </Badge>
                        </p>
                      </div>
                      <div>
                        <span className="text-xs font-medium text-muted-foreground uppercase">Documents</span>
                        <p className="mt-0.5 text-sm">{selectedVendor.kycVerification.documents?.length ?? 0} uploaded</p>
                      </div>
                      {selectedVendor.kycVerification.submittedAt && (
                        <div>
                          <span className="text-xs font-medium text-muted-foreground uppercase">Submitted</span>
                          <p className="mt-0.5 text-sm">{new Date(selectedVendor.kycVerification.submittedAt).toLocaleDateString()}</p>
                        </div>
                      )}
                      {selectedVendor.kycVerification.reviewedAt && (
                        <div>
                          <span className="text-xs font-medium text-muted-foreground uppercase">Reviewed</span>
                          <p className="mt-0.5 text-sm">{new Date(selectedVendor.kycVerification.reviewedAt).toLocaleDateString()}</p>
                        </div>
                      )}
                    </div>

                    {/* Document list */}
                    {!selectedVendor.kycVerification.documents || selectedVendor.kycVerification.documents.length === 0 ? (
                      <p className="text-muted-foreground text-center py-4">No documents found</p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Document Type</TableHead>
                            <TableHead>File Name</TableHead>
                            <TableHead>Uploaded</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>View</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {selectedVendor.kycVerification.documents.map((doc, idx) => {
                            const docStatus = doc.rejectionReason ? "rejected" : doc.verified ? "approved" : "pending";
                            const typeLabel: Record<string, string> = {
                              identity_proof: "Government ID",
                              business_license: "Business License",
                              address_proof: "Address Proof",
                              tax_certificate: "Tax Certificate",
                              insurance_policy: "Insurance Policy",
                              health_permit: "Health Permit",
                              professional_certification: "Professional Certification",
                              other: "Other",
                            };
                            return (
                              <TableRow key={idx}>
                                <TableCell className="font-medium">{typeLabel[doc.type] ?? doc.type}</TableCell>
                                <TableCell className="max-w-[200px] truncate">{doc.fileName}</TableCell>
                                <TableCell>{new Date(doc.uploadedAt).toLocaleDateString()}</TableCell>
                                <TableCell>
                                  <Badge variant={docStatus === "approved" ? "default" : docStatus === "rejected" ? "destructive" : "secondary"}>
                                    {docStatus}
                                  </Badge>
                                  {doc.rejectionReason && (
                                    <p className="text-xs text-destructive mt-1">{doc.rejectionReason}</p>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2"
                                    onClick={() => window.open(`/api/vendor/kyc/view?url=${encodeURIComponent(doc.fileUrl)}`, "_blank")}
                                  >
                                    View
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Edit Dialog */}
        {/* ── Dark-mode Edit Dialog ── */}
        <Dialog
          open={editDialog.open}
          onOpenChange={(open) =>
            setEditDialog((prev) => ({ ...prev, open }))
          }
        >
          <DialogContent className="max-w-lg bg-[#111318] border border-[#2a2d35] text-white shadow-2xl">
            <DialogHeader className="pb-2 border-b border-[#2a2d35]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#1e2330] flex items-center justify-center">
                  {editDialog.type === "profile" ? (
                    <UserCog className="h-4.5 w-4.5 text-[#7c8cff]" />
                  ) : (
                    <Store className="h-4.5 w-4.5 text-[#7c8cff]" />
                  )}
                </div>
                <div>
                  <DialogTitle className="text-white text-base">
                    {editDialog.type === "profile" ? "Edit Vendor Profile" : "Edit Service"}
                  </DialogTitle>
                  <DialogDescription className="text-[#6b7280] text-xs mt-0.5">
                    Changes are applied silently as system updates.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <ScrollArea className="max-h-[60vh]">
              <div className="space-y-4 px-1 py-2">
                {editDialog.type === "profile" && (
                  <>
                    {/* Name row */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[#9ca3af] uppercase tracking-wide">First Name</label>
                        <input
                          className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                          value={editFormData.firstName || ""}
                          onChange={(e) => setEditFormData((prev) => ({ ...prev, firstName: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-[#9ca3af] uppercase tracking-wide">Last Name</label>
                        <input
                          className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                          value={editFormData.lastName || ""}
                          onChange={(e) => setEditFormData((prev) => ({ ...prev, lastName: e.target.value }))}
                        />
                      </div>
                    </div>

                    {/* Phone */}
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] uppercase tracking-wide">
                        <Phone className="h-3 w-3" /> Phone
                      </label>
                      <input
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                        value={editFormData.phone || ""}
                        onChange={(e) => setEditFormData((prev) => ({ ...prev, phone: e.target.value }))}
                      />
                    </div>

                    {/* Business name */}
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] uppercase tracking-wide">
                        <Store className="h-3 w-3" /> Business Name
                      </label>
                      <input
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                        value={editFormData.businessName || ""}
                        onChange={(e) => setEditFormData((prev) => ({ ...prev, businessName: e.target.value }))}
                      />
                    </div>

                    {/* Business type */}
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] uppercase tracking-wide">
                        <Tag className="h-3 w-3" /> Business Type
                      </label>
                      <input
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                        value={editFormData.businessType || ""}
                        onChange={(e) => setEditFormData((prev) => ({ ...prev, businessType: e.target.value }))}
                      />
                    </div>

                    {/* Description */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#9ca3af] uppercase tracking-wide">Description</label>
                      <textarea
                        rows={3}
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all resize-none"
                        value={editFormData.description || ""}
                        onChange={(e) => setEditFormData((prev) => ({ ...prev, description: e.target.value }))}
                      />
                    </div>

                    {/* Address section */}
                    <div className="pt-1">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] uppercase tracking-wide mb-3">
                        <MapPin className="h-3 w-3" /> Address
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs text-[#6b7280]">Street</label>
                          <input
                            className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                            value={editFormData.street || ""}
                            onChange={(e) => setEditFormData((prev) => ({ ...prev, street: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs text-[#6b7280]">City</label>
                          <input
                            className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                            value={editFormData.city || ""}
                            onChange={(e) => setEditFormData((prev) => ({ ...prev, city: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs text-[#6b7280]">State</label>
                          <input
                            className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                            value={editFormData.state || ""}
                            onChange={(e) => setEditFormData((prev) => ({ ...prev, state: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs text-[#6b7280]">Pincode</label>
                          <input
                            className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                            value={editFormData.zipCode || ""}
                            onChange={(e) => setEditFormData((prev) => ({ ...prev, zipCode: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {editDialog.type === "service" && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#9ca3af] uppercase tracking-wide">Service Name</label>
                      <input
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                        value={editFormData.name || ""}
                        onChange={(e) => setEditFormData((prev) => ({ ...prev, name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#9ca3af] uppercase tracking-wide">Description</label>
                      <textarea
                        rows={3}
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all resize-none"
                        value={editFormData.description || ""}
                        onChange={(e) => setEditFormData((prev) => ({ ...prev, description: e.target.value }))}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] uppercase tracking-wide">
                          <IndianRupee className="h-3 w-3" /> Price (₹)
                        </label>
                        <input
                          type="number"
                          className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                          value={editFormData.price || ""}
                          onChange={(e) => setEditFormData((prev) => ({ ...prev, price: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] uppercase tracking-wide">
                          <Clock className="h-3 w-3" /> Duration (min)
                        </label>
                        <input
                          type="number"
                          className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                          value={editFormData.duration || ""}
                          onChange={(e) => setEditFormData((prev) => ({ ...prev, duration: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#9ca3af] uppercase tracking-wide">
                        <Tag className="h-3 w-3" /> Category
                      </label>
                      <input
                        className="w-full px-3 py-2 rounded-lg bg-[#1a1d25] border border-[#2a2d35] text-white text-sm placeholder-[#4b5563] focus:outline-none focus:ring-1 focus:ring-[#7c8cff] focus:border-[#7c8cff] transition-all"
                        value={editFormData.category || ""}
                        onChange={(e) => setEditFormData((prev) => ({ ...prev, category: e.target.value }))}
                      />
                    </div>
                  </>
                )}
              </div>
            </ScrollArea>

            <DialogFooter className="pt-3 border-t border-[#2a2d35] gap-2">
              <button
                onClick={() => setEditDialog((prev) => ({ ...prev, open: false }))}
                className="px-4 py-2 rounded-lg border border-[#2a2d35] text-[#9ca3af] hover:text-white hover:border-[#3a3d45] text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#7c8cff] hover:bg-[#6b7aee] text-white text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Save Changes
                  </>
                )}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ======== LIST VIEW ========
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Vendor Management</CardTitle>
          <CardDescription>
            Full visibility and control over all vendors — {pagination.total}{" "}
            total
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Search and Filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, phone, business, vendor ID, city..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              {["all", "approved", "pending_approval", "suspended", "rejected"].map(
                (s) => (
                  <Button
                    key={s}
                    variant={statusFilter === s ? "default" : "outline"}
                    size="sm"
                    onClick={() => setStatusFilter(s)}
                  >
                    {s === "all"
                      ? "All"
                      : s === "pending_approval"
                        ? "Pending"
                        : s.charAt(0).toUpperCase() + s.slice(1)}
                  </Button>
                ),
              )}
            </div>
          </div>

          {/* Vendor Table */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading...</span>
            </div>
          ) : vendors.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No vendors found</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Services</TableHead>
                    <TableHead>Bookings</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendors.map((vendor) => (
                    <TableRow key={vendor._id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">
                            {vendor.businessName ||
                              `${vendor.firstName} ${vendor.lastName}`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {vendor.vendorId || vendor._id.slice(-8)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs">
                          <p>{vendor.email}</p>
                          <p className="text-muted-foreground">
                            {vendor.phone || "-"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {vendor.businessAddress?.city || "-"}
                      </TableCell>
                      <TableCell>{getStatusBadge(vendor.status)}</TableCell>
                      <TableCell className="text-sm">
                        {vendor.servicesSummary.active}/
                        {vendor.servicesSummary.total}
                      </TableCell>
                      <TableCell className="text-sm">
                        {vendor.bookingsSummary.total}
                      </TableCell>
                      <TableCell className="text-sm">
                        ₹{vendor.bookingsSummary.revenue.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <Star className="h-3 w-3 text-yellow-500" />
                          {vendor.reviewsSummary.avgRating || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => loadVendorDetail(vendor._id)}
                                  className="h-8 w-8 p-0 hover:bg-blue-500/10 hover:text-blue-400"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>View vendor details</TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    handleToggleVendor(vendor._id, vendor.status)
                                  }
                                  className={`h-8 w-8 p-0 ${
                                    vendor.status === "suspended" || vendor.status === "rejected"
                                      ? "hover:bg-emerald-500/10 hover:text-emerald-400"
                                      : "hover:bg-red-500/10 hover:text-red-400"
                                  }`}
                                >
                                  {vendor.status === "suspended" || vendor.status === "rejected" ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                  ) : (
                                    <Ban className="h-4 w-4 text-red-500" />
                                  )}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {vendor.status === "suspended" || vendor.status === "rejected"
                                  ? "Enable vendor account"
                                  : "Disable vendor account"}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Page {pagination.page} of {pagination.totalPages} (
                    {pagination.total} vendors)
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.page <= 1}
                      onClick={() => loadVendors(pagination.page - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => loadVendors(pagination.page + 1)}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
