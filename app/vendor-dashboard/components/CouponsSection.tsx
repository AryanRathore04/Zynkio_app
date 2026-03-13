"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AppScrollArea } from "@/components/ui/AppScrollArea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Edit2,
  Trash2,
  Copy,
  CheckCircle,
  XCircle,
  Loader2,
  Tag,
  Calendar,
  Users,
  TrendingUp,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Coupon {
  _id: string;
  code: string;
  title: string;
  description?: string;
  category:
    | "Hair"
    | "Makeup"
    | "Facial"
    | "Spa"
    | "Nails"
    | "General"
    | "First Booking";
  type: "percentage" | "fixed_amount";
  value: number;
  minimumAmount?: number;
  maximumDiscount?: number;
  maxUses?: number;
  maxUsesPerCustomer: number;
  currentUses: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt: string;
  usedBy?: Array<{
    customerId: string;
    bookingId: string;
    usedAt: string;
    discountAmount: number;
  }>;
}

interface CouponFormData {
  code: string;
  title: string;
  description: string;
  category:
    | "Hair"
    | "Makeup"
    | "Facial"
    | "Spa"
    | "Nails"
    | "General"
    | "First Booking";
  type: "percentage" | "fixed_amount";
  value: number;
  minimumAmount: number;
  maximumDiscount: number;
  maxUses: number;
  maxUsesPerCustomer: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

const CATEGORIES = [
  "Hair",
  "Makeup",
  "Facial",
  "Spa",
  "Nails",
  "General",
  "First Booking",
];

export function CouponsSection() {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [deletingCoupon, setDeletingCoupon] = useState<Coupon | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeFilter, setActiveFilter] = useState<
    "all" | "active" | "expired"
  >("all");

  const [formData, setFormData] = useState<CouponFormData>({
    code: "",
    title: "",
    description: "",
    category: "General",
    type: "percentage",
    value: 10,
    minimumAmount: 0,
    maximumDiscount: 0,
    maxUses: 100,
    maxUsesPerCustomer: 1,
    startDate: new Date().toISOString().slice(0, 16),
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16),
    isActive: true,
  });

  useEffect(() => {
    fetchCoupons();
  }, []);

  const fetchCoupons = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/vendor/coupons", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setCoupons(data.coupons || []);
      } else {
        throw new Error("Failed to fetch coupons");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load coupons",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const token = localStorage.getItem("accessToken");
      const url = editingCoupon
        ? `/api/vendor/coupons/${editingCoupon._id}`
        : "/api/vendor/coupons";

      const method = editingCoupon ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...formData,
          code: formData.code.toUpperCase(),
          startDate: new Date(formData.startDate).toISOString(),
          endDate: new Date(formData.endDate).toISOString(),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast({
          title: "Success",
          description: editingCoupon
            ? "Coupon updated successfully"
            : "Coupon created successfully",
        });
        setIsFormOpen(false);
        resetForm();
        fetchCoupons();
      } else {
        throw new Error(data.error || "Failed to save coupon");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setFormData({
      code: coupon.code,
      title: coupon.title,
      description: coupon.description || "",
      category: coupon.category,
      type: coupon.type,
      value: coupon.value,
      minimumAmount: coupon.minimumAmount || 0,
      maximumDiscount: coupon.maximumDiscount || 0,
      maxUses: coupon.maxUses || 100,
      maxUsesPerCustomer: coupon.maxUsesPerCustomer,
      startDate: new Date(coupon.startDate).toISOString().slice(0, 16),
      endDate: new Date(coupon.endDate).toISOString().slice(0, 16),
      isActive: coupon.isActive,
    });
    setIsFormOpen(true);
  };

  const handleDelete = async () => {
    if (!deletingCoupon) return;

    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch(
        `/api/vendor/coupons/${deletingCoupon._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.ok) {
        toast({
          title: "Success",
          description: "Coupon deleted successfully",
        });
        fetchCoupons();
      } else {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete coupon");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsDeleteDialogOpen(false);
      setDeletingCoupon(null);
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch(`/api/vendor/coupons/${coupon._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isActive: !coupon.isActive,
        }),
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: `Coupon ${
            !coupon.isActive ? "activated" : "deactivated"
          }`,
        });
        fetchCoupons();
      } else {
        const data = await response.json();
        throw new Error(data.error || "Failed to update coupon");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update coupon status",
        variant: "destructive",
      });
    }
  };

  const copyCouponCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({
      title: "Copied!",
      description: `Coupon code "${code}" copied to clipboard`,
    });
  };

  const resetForm = () => {
    setEditingCoupon(null);
    setFormData({
      code: "",
      title: "",
      description: "",
      category: "General",
      type: "percentage",
      value: 10,
      minimumAmount: 0,
      maximumDiscount: 0,
      maxUses: 100,
      maxUsesPerCustomer: 1,
      startDate: new Date().toISOString().slice(0, 16),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16),
      isActive: true,
    });
  };

  const isExpired = (endDate: string) => new Date(endDate) < new Date();

  const getUniqueUserCount = (coupon: Coupon): number => {
    if (!coupon.usedBy || coupon.usedBy.length === 0) return 0;
    const uniqueUserIds = new Set(
      coupon.usedBy.map((usage) => usage.customerId),
    );
    return uniqueUserIds.size;
  };

  const filteredCoupons = coupons.filter((coupon) => {
    if (activeFilter === "active")
      return coupon.isActive && !isExpired(coupon.endDate);
    if (activeFilter === "expired") return isExpired(coupon.endDate);
    return true;
  });

  const stats = {
    total: coupons.length,
    active: coupons.filter((c) => c.isActive && !isExpired(c.endDate)).length,
    expired: coupons.filter((c) => isExpired(c.endDate)).length,
    totalUses: coupons.reduce((sum, c) => sum + c.currentUses, 0),
    totalUniqueUsers: coupons.reduce(
      (sum, c) => sum + getUniqueUserCount(c),
      0,
    ),
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm  font-medium text-muted-foreground">
              Total Coupons
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {stats.total}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Coupons
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.active}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Expired Coupons
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">
              {stats.expired}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Uses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {stats.totalUses}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Unique Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {stats.totalUniqueUsers}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Coupons</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Create and manage discount coupons for your customers
          </p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setIsFormOpen(true);
          }}
          className="bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Coupon
        </Button>
      </div>

      {/* Filter Tabs */}
      <Tabs
        value={activeFilter}
        onValueChange={(v) => setActiveFilter(v as any)}
      >
        <TabsList>
          <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
          <TabsTrigger value="active">Active ({stats.active})</TabsTrigger>
          <TabsTrigger value="expired">Expired ({stats.expired})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Coupons List */}
      {filteredCoupons.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-12 text-center">
            <Tag className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No coupons found
            </h3>
            <p className="text-muted-foreground mb-4">
              {activeFilter === "all"
                ? "Create your first coupon to start offering discounts"
                : `No ${activeFilter} coupons`}
            </p>
            {activeFilter === "all" && (
              <Button
                onClick={() => {
                  resetForm();
                  setIsFormOpen(true);
                }}
                variant="outline"
                className="border-border"
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Coupon
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredCoupons.map((coupon) => (
            <Card
              key={coupon._id}
              className={`bg-card border-border ${
                isExpired(coupon.endDate) ? "opacity-60" : ""
              }`}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-foreground">
                        {coupon.title}
                      </h3>
                      <Badge
                        variant="outline"
                        className="text-xs border-border bg-background text-foreground"
                      >
                        {coupon.category}
                      </Badge>
                      {coupon.isActive && !isExpired(coupon.endDate) ? (
                        <Badge className="bg-emerald-600/20 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-400 border-0">
                          Active
                        </Badge>
                      ) : isExpired(coupon.endDate) ? (
                        <Badge
                          variant="secondary"
                          className="bg-muted text-muted-foreground"
                        >
                          Expired
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="bg-muted text-muted-foreground"
                        >
                          Inactive
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <code className="px-3 py-1 bg-muted rounded-md text-sm font-mono font-semibold text-foreground">
                        {coupon.code}
                      </code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyCouponCode(coupon.code)}
                        className="h-7 text-foreground hover:bg-accent hover:text-accent-foreground"
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>

                    {coupon.description && (
                      <p className="text-sm text-muted-foreground mb-3">
                        {coupon.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Tag className="h-4 w-4" />
                        <span>
                          {coupon.type === "percentage"
                            ? `${coupon.value}% off`
                            : `₹${coupon.value} off`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        <span>
                          {getUniqueUserCount(coupon)}{" "}
                          {getUniqueUserCount(coupon) === 1 ? "user" : "users"}{" "}
                          ({coupon.currentUses} uses)
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        <span>
                          Valid until{" "}
                          {new Date(coupon.endDate).toLocaleDateString()}
                        </span>
                      </div>
                      {coupon.minimumAmount && coupon.minimumAmount > 0 && (
                        <div className="flex items-center gap-1">
                          <TrendingUp className="h-4 w-4" />
                          <span>Min ₹{coupon.minimumAmount}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 ml-4">
                    <Switch
                      checked={coupon.isActive}
                      onCheckedChange={() => handleToggleActive(coupon)}
                      disabled={isExpired(coupon.endDate)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(coupon)}
                      disabled={isExpired(coupon.endDate)}
                      className="text-foreground hover:bg-accent hover:text-accent-foreground"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDeletingCoupon(coupon);
                        setIsDeleteDialogOpen(true);
                      }}
                      className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30"
                      disabled={coupon.currentUses > 0}
                      title={
                        coupon.currentUses > 0
                          ? "Cannot delete coupon that has been used"
                          : ""
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="bg-card border-border max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {editingCoupon ? "Edit Coupon" : "Create New Coupon"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {editingCoupon
                ? "Update your coupon details"
                : "Create a discount coupon for your customers"}
            </DialogDescription>
          </DialogHeader>

          <AppScrollArea maxHeight="calc(90vh - 180px)">
            <form onSubmit={handleSubmit} className="space-y-4 pr-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="code" className="text-foreground">
                    Coupon Code *
                  </Label>
                  <Input
                    id="code"
                    value={formData.code}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        code: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="SAVE20"
                    required
                    maxLength={20}
                    pattern="[A-Z0-9]+"
                    title="Only uppercase letters and numbers"
                    className="bg-background border-border text-foreground"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="category" className="text-foreground">
                    Category *
                  </Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value: any) => {
                      const updates: Partial<CouponFormData> = {
                        category: value,
                      };
                      // Auto-fill for First Booking category
                      if (value === "First Booking") {
                        updates.title = "First Booking Offer";
                        updates.description =
                          "Special discount for your first booking with us";
                        updates.type = "percentage";
                        updates.value = 10;
                        updates.minimumAmount = 0;
                        updates.maximumDiscount = 0;
                        updates.maxUsesPerCustomer = 1;
                      }
                      setFormData({ ...formData, ...updates });
                    }}
                  >
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      {CATEGORIES.map((cat) => (
                        <SelectItem
                          key={cat}
                          value={cat}
                          className="text-foreground"
                        >
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="title" className="text-foreground">
                  Title *
                </Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  placeholder="20% Off Your First Service"
                  required
                  maxLength={100}
                  className="bg-background border-border text-foreground"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-foreground">
                  Description
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Get 20% off on your first booking"
                  maxLength={500}
                  rows={3}
                  className="bg-background border-border text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type" className="text-foreground">
                    Discount Type *
                  </Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value: any) =>
                      setFormData({ ...formData, type: value })
                    }
                  >
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      <SelectItem
                        value="percentage"
                        className="text-foreground"
                      >
                        Percentage
                      </SelectItem>
                      <SelectItem
                        value="fixed_amount"
                        className="text-foreground"
                      >
                        Fixed Amount
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="value" className="text-foreground">
                    {formData.type === "percentage"
                      ? "Percentage"
                      : "Amount (₹)"}{" "}
                    *
                  </Label>
                  <Input
                    id="value"
                    type="number"
                    value={formData.value}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        value: Number(e.target.value),
                      })
                    }
                    min={0}
                    max={formData.type === "percentage" ? 100 : undefined}
                    required
                    className="bg-background border-border text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="minimumAmount" className="text-foreground">
                    Minimum Order Amount (₹)
                  </Label>
                  <Input
                    id="minimumAmount"
                    type="number"
                    value={formData.minimumAmount}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        minimumAmount: Number(e.target.value),
                      })
                    }
                    min={0}
                    className="bg-background border-border text-foreground"
                  />
                </div>

                {formData.type === "percentage" && (
                  <div className="space-y-2">
                    <Label
                      htmlFor="maximumDiscount"
                      className="text-foreground"
                    >
                      Maximum Discount (₹)
                    </Label>
                    <Input
                      id="maximumDiscount"
                      type="number"
                      value={formData.maximumDiscount}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          maximumDiscount: Number(e.target.value),
                        })
                      }
                      min={0}
                      className="bg-background border-border text-foreground"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="maxUses" className="text-foreground">
                    Maximum Total Uses
                  </Label>
                  <Input
                    id="maxUses"
                    type="number"
                    value={formData.maxUses}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        maxUses: Number(e.target.value),
                      })
                    }
                    min={1}
                    className="bg-background border-border text-foreground"
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="maxUsesPerCustomer"
                    className="text-foreground"
                  >
                    Max Uses Per Customer
                  </Label>
                  <Input
                    id="maxUsesPerCustomer"
                    type="number"
                    value={formData.maxUsesPerCustomer}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        maxUsesPerCustomer: Number(e.target.value),
                      })
                    }
                    min={1}
                    className="bg-background border-border text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate" className="text-foreground">
                    Start Date *
                  </Label>
                  <Input
                    id="startDate"
                    type="datetime-local"
                    value={formData.startDate}
                    onChange={(e) =>
                      setFormData({ ...formData, startDate: e.target.value })
                    }
                    required
                    className="bg-background border-border text-foreground"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="endDate" className="text-foreground">
                    End Date *
                  </Label>
                  <Input
                    id="endDate"
                    type="datetime-local"
                    value={formData.endDate}
                    onChange={(e) =>
                      setFormData({ ...formData, endDate: e.target.value })
                    }
                    required
                    className="bg-background border-border text-foreground"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, isActive: checked })
                  }
                />
                <Label htmlFor="isActive" className="text-foreground">
                  Active
                </Label>
              </div>
            </form>
          </AppScrollArea>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsFormOpen(false);
                resetForm();
              }}
              className="bg-background border-border text-foreground hover:bg-accent hover:text-accent-foreground"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                const form = document.querySelector("form");
                if (form) form.requestSubmit();
              }}
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>{editingCoupon ? "Update" : "Create"} Coupon</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Delete Coupon</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Are you sure you want to delete this coupon? This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
              className="border-border"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
