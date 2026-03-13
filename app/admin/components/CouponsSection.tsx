"use client";

import { useState, useEffect } from "react";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/app/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Edit,
  Trash2,
  Copy,
  TrendingUp,
  Users,
  Calendar,
  DollarSign,
  Tag,
  Clock,
  AlertCircle,
  CheckCircle,
  BarChart3,
  Filter,
  Download,
  RefreshCw,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Coupon {
  _id: string;
  code: string;
  title: string;
  description?: string;
  backgroundImage?: string;
  type: "percentage" | "fixed_amount" | "free_service";
  value: number;
  minimumAmount?: number;
  maximumDiscount?: number;
  vendorId?: string;
  serviceCategories?: string[];
  serviceIds?: string[];
  maxUses?: number;
  maxUsesPerCustomer?: number;
  currentUses: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  firstTimeCustomersOnly?: boolean;
  minimumRating?: number;
  daysOfWeek?: number[];
  timeSlots?: Array<{ start: string; end: string }>;
  createdBy: string;
  usedBy: Array<{
    customerId: string;
    bookingId: string;
    usedAt: string;
    discountAmount: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface CouponFormData {
  code: string;
  title: string;
  description: string;
  type: "percentage" | "fixed_amount" | "free_service";
  value: string;
  minimumAmount: string;
  maximumDiscount: string;
  maxUses: string;
  maxUsesPerCustomer: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  firstTimeCustomersOnly: boolean;
  serviceCategories: string[];
  daysOfWeek: number[];
}

const serviceCategories = [
  "Hair",
  "Spa",
  "Nails",
  "Makeup",
  "Massage",
  "Facial",
  "Waxing",
  "Beauty",
];

const daysOfWeekOptions = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

export function CouponsSection() {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [filterTab, setFilterTab] = useState("all");
  const [stats, setStats] = useState({
    totalCoupons: 0,
    activeCoupons: 0,
    totalUsage: 0,
    totalDiscount: 0,
  });

  const [formData, setFormData] = useState<CouponFormData>({
    code: "",
    title: "",
    description: "",
    type: "percentage",
    value: "",
    minimumAmount: "",
    maximumDiscount: "",
    maxUses: "",
    maxUsesPerCustomer: "1",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
    isActive: true,
    firstTimeCustomersOnly: false,
    serviceCategories: [],
    daysOfWeek: [],
  });

  useEffect(() => {
    fetchCoupons();
    fetchStats();
  }, []);

  const fetchCoupons = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/admin/coupons", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setCoupons(data.coupons);
      } else {
        toast({
          title: "Error",
          description: "Failed to fetch coupons",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error fetching coupons:", error);
      toast({
        title: "Error",
        description: "Failed to fetch coupons",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch("/api/admin/coupons/stats", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setStats(data.stats);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.code || formData.code.length < 3) {
      toast({
        title: "Validation Error",
        description: "Coupon code must be at least 3 characters",
        variant: "destructive",
      });
      return;
    }

    if (!formData.title) {
      toast({
        title: "Validation Error",
        description: "Title is required",
        variant: "destructive",
      });
      return;
    }

    const value = parseFloat(formData.value);
    if (isNaN(value) || value <= 0) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid discount value",
        variant: "destructive",
      });
      return;
    }

    if (formData.type === "percentage" && value > 100) {
      toast({
        title: "Validation Error",
        description: "Percentage discount cannot exceed 100%",
        variant: "destructive",
      });
      return;
    }

    try {
      const token = localStorage.getItem("accessToken");
      const payload = {
        code: formData.code.toUpperCase(),
        title: formData.title,
        description: formData.description,
        type: formData.type,
        value: value, // Store in rupees directly (model calculates in rupees)
        minimumAmount: formData.minimumAmount
          ? parseFloat(formData.minimumAmount)
          : undefined,
        maximumDiscount: formData.maximumDiscount
          ? parseFloat(formData.maximumDiscount)
          : undefined,
        maxUses: formData.maxUses ? parseInt(formData.maxUses) : undefined,
        maxUsesPerCustomer: parseInt(formData.maxUsesPerCustomer),
        startDate: new Date(formData.startDate).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
        isActive: formData.isActive,
        firstTimeCustomersOnly: formData.firstTimeCustomersOnly,
        // Explicitly send empty arrays to clear conditions when removed
        serviceCategories:
          formData.serviceCategories.length > 0
            ? formData.serviceCategories
            : [],
        daysOfWeek: formData.daysOfWeek.length > 0 ? formData.daysOfWeek : [],
      };

      const url = editingCoupon
        ? `/api/admin/coupons/${editingCoupon._id}`
        : "/api/admin/coupons";
      const method = editingCoupon ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const result = await response.json();

        toast({
          title: "Success",
          description: `Coupon ${
            editingCoupon ? "updated" : "created"
          } successfully`,
        });
        setDialogOpen(false);
        resetForm();
        fetchCoupons();
        fetchStats();
      } else {
        const error = await response.json();
        toast({
          title: "Error",
          description: error.error || "Failed to save coupon",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error saving coupon:", error);
      toast({
        title: "Error",
        description: "Failed to save coupon",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setFormData({
      code: coupon.code,
      title: coupon.title,
      description: coupon.description || "",
      type: coupon.type,
      value:
        coupon.type === "percentage"
          ? coupon.value.toString()
          : coupon.value.toString(),
      minimumAmount: coupon.minimumAmount
        ? coupon.minimumAmount.toString()
        : "",
      maximumDiscount: coupon.maximumDiscount
        ? coupon.maximumDiscount.toString()
        : "",
      maxUses: coupon.maxUses?.toString() || "",
      maxUsesPerCustomer: coupon.maxUsesPerCustomer?.toString() || "1",
      startDate: new Date(coupon.startDate).toISOString().split("T")[0],
      endDate: new Date(coupon.endDate).toISOString().split("T")[0],
      isActive: coupon.isActive,
      firstTimeCustomersOnly: coupon.firstTimeCustomersOnly || false,
      serviceCategories: coupon.serviceCategories || [],
      daysOfWeek: coupon.daysOfWeek || [],
    });
    setDialogOpen(true);
  };

  const handleDelete = async (couponId: string) => {
    if (!confirm("Are you sure you want to delete this coupon?")) return;

    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch(`/api/admin/coupons/${couponId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: "Coupon deleted successfully",
        });
        fetchCoupons();
        fetchStats();
      } else {
        toast({
          title: "Error",
          description: "Failed to delete coupon",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error deleting coupon:", error);
      toast({
        title: "Error",
        description: "Failed to delete coupon",
        variant: "destructive",
      });
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch(`/api/admin/coupons/${coupon._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: `Coupon ${
            !coupon.isActive ? "activated" : "deactivated"
          }`,
        });
        fetchCoupons();
        fetchStats();
      }
    } catch (error) {
      console.error("Error toggling coupon:", error);
    }
  };

  const handleDuplicate = (coupon: Coupon) => {
    setEditingCoupon(null);
    setFormData({
      code: `${coupon.code}_COPY`,
      title: `${coupon.title} (Copy)`,
      description: coupon.description || "",
      type: coupon.type,
      value:
        coupon.type === "percentage"
          ? coupon.value.toString()
          : coupon.value.toString(),
      minimumAmount: coupon.minimumAmount
        ? coupon.minimumAmount.toString()
        : "",
      maximumDiscount: coupon.maximumDiscount
        ? coupon.maximumDiscount.toString()
        : "",
      maxUses: coupon.maxUses?.toString() || "",
      maxUsesPerCustomer: coupon.maxUsesPerCustomer?.toString() || "1",
      startDate: new Date().toISOString().split("T")[0],
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      isActive: true,
      firstTimeCustomersOnly: coupon.firstTimeCustomersOnly || false,
      serviceCategories: coupon.serviceCategories || [],
      daysOfWeek: coupon.daysOfWeek || [],
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingCoupon(null);
    setFormData({
      code: "",
      title: "",
      description: "",
      type: "percentage",
      value: "",
      minimumAmount: "",
      maximumDiscount: "",
      maxUses: "",
      maxUsesPerCustomer: "1",
      startDate: new Date().toISOString().split("T")[0],
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      isActive: true,
      firstTimeCustomersOnly: false,
      serviceCategories: [],
      daysOfWeek: [],
    });
  };

  const filteredCoupons = coupons.filter((coupon) => {
    if (filterTab === "all") return true;
    if (filterTab === "active") return coupon.isActive;
    if (filterTab === "inactive") return !coupon.isActive;
    if (filterTab === "expired") return new Date(coupon.endDate) < new Date();
    return true;
  });

  const formatValue = (coupon: Coupon) => {
    if (coupon.type === "percentage") return `${coupon.value}%`;
    if (coupon.type === "fixed_amount") return `₹${coupon.value}`;
    return "Free Service";
  };

  const getStatusBadge = (coupon: Coupon) => {
    const now = new Date();
    const startDate = new Date(coupon.startDate);
    const endDate = new Date(coupon.endDate);

    if (!coupon.isActive) {
      return <Badge variant="secondary">Inactive</Badge>;
    }
    if (endDate < now) {
      return <Badge variant="destructive">Expired</Badge>;
    }
    if (startDate > now) {
      return <Badge variant="outline">Scheduled</Badge>;
    }
    if (coupon.maxUses && coupon.currentUses >= coupon.maxUses) {
      return <Badge variant="destructive">Used Up</Badge>;
    }
    return <Badge className="bg-green-500">Active</Badge>;
  };

  const getUsagePercentage = (coupon: Coupon) => {
    if (!coupon.maxUses) return 0;
    return Math.round((coupon.currentUses / coupon.maxUses) * 100);
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Coupons</CardTitle>
            <Tag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCoupons}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Active Coupons
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeCoupons}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Usage</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUsage}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Discount
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{stats.totalDiscount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions Bar */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Coupon Management</CardTitle>
              <CardDescription>
                Create and manage promotional coupons for your platform
              </CardDescription>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={resetForm}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Coupon
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingCoupon ? "Edit Coupon" : "Create New Coupon"}
                  </DialogTitle>
                  <DialogDescription>
                    Configure your coupon settings below. All fields marked with
                    * are required.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <Tabs defaultValue="basic" className="w-full">
                    <TabsList className="grid w-full grid-cols-3">
                      <TabsTrigger value="basic">Basic Info</TabsTrigger>
                      <TabsTrigger value="conditions">Conditions</TabsTrigger>
                      <TabsTrigger value="restrictions">
                        Restrictions
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="basic" className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="code">Coupon Code *</Label>
                          <Input
                            id="code"
                            value={formData.code}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                code: e.target.value.toUpperCase(),
                              })
                            }
                            placeholder="SUMMER2024"
                            maxLength={20}
                            required
                          />
                          <p className="text-xs text-muted-foreground">
                            3-20 characters, letters and numbers only
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="title">Title *</Label>
                          <Input
                            id="title"
                            value={formData.title}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                title: e.target.value,
                              })
                            }
                            placeholder="Summer Sale 2024"
                            maxLength={100}
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="description">Description</Label>
                        <Textarea
                          id="description"
                          value={formData.description}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              description: e.target.value,
                            })
                          }
                          placeholder="Get amazing discounts this summer..."
                          maxLength={500}
                          rows={3}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="type">Discount Type *</Label>
                          <Select
                            value={formData.type}
                            onValueChange={(value: any) =>
                              setFormData({ ...formData, type: value })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="percentage">
                                Percentage Off
                              </SelectItem>
                              <SelectItem value="fixed_amount">
                                Fixed Amount Off
                              </SelectItem>
                              <SelectItem value="free_service">
                                Free Service
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="value">
                            {formData.type === "percentage"
                              ? "Percentage *"
                              : "Amount *"}
                          </Label>
                          <Input
                            id="value"
                            type="number"
                            value={formData.value}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                value: e.target.value,
                              })
                            }
                            placeholder={
                              formData.type === "percentage" ? "20" : "500"
                            }
                            min="0"
                            max={
                              formData.type === "percentage" ? "100" : undefined
                            }
                            step={formData.type === "percentage" ? "1" : "0.01"}
                            required
                          />
                          <p className="text-xs text-muted-foreground">
                            {formData.type === "percentage"
                              ? "0-100%"
                              : "Amount in rupees"}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="minimumAmount">
                            Minimum Order Amount
                          </Label>
                          <Input
                            id="minimumAmount"
                            type="number"
                            value={formData.minimumAmount}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                minimumAmount: e.target.value,
                              })
                            }
                            placeholder="1000"
                            min="0"
                            step="0.01"
                          />
                        </div>

                        {formData.type === "percentage" && (
                          <div className="space-y-2">
                            <Label htmlFor="maximumDiscount">
                              Maximum Discount Cap
                            </Label>
                            <Input
                              id="maximumDiscount"
                              type="number"
                              value={formData.maximumDiscount}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  maximumDiscount: e.target.value,
                                })
                              }
                              placeholder="500"
                              min="0"
                              step="0.01"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="startDate">Start Date *</Label>
                          <Input
                            id="startDate"
                            type="date"
                            value={formData.startDate}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                startDate: e.target.value,
                              })
                            }
                            required
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="endDate">End Date *</Label>
                          <Input
                            id="endDate"
                            type="date"
                            value={formData.endDate}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                endDate: e.target.value,
                              })
                            }
                            required
                          />
                        </div>
                      </div>
                    </TabsContent>

                    <TabsContent value="conditions" className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="maxUses">Total Usage Limit</Label>
                          <Input
                            id="maxUses"
                            type="number"
                            value={formData.maxUses}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                maxUses: e.target.value,
                              })
                            }
                            placeholder="Unlimited"
                            min="1"
                          />
                          <p className="text-xs text-muted-foreground">
                            Leave empty for unlimited
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="maxUsesPerCustomer">
                            Uses Per Customer
                          </Label>
                          <Input
                            id="maxUsesPerCustomer"
                            type="number"
                            value={formData.maxUsesPerCustomer}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                maxUsesPerCustomer: e.target.value,
                              })
                            }
                            placeholder="1"
                            min="1"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Service Categories</Label>
                        <div className="grid grid-cols-2 gap-2">
                          {serviceCategories.map((category) => (
                            <div
                              key={category}
                              className="flex items-center space-x-2"
                            >
                              <input
                                type="checkbox"
                                id={`category-${category}`}
                                checked={formData.serviceCategories.includes(
                                  category,
                                )}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFormData({
                                      ...formData,
                                      serviceCategories: [
                                        ...formData.serviceCategories,
                                        category,
                                      ],
                                    });
                                  } else {
                                    setFormData({
                                      ...formData,
                                      serviceCategories:
                                        formData.serviceCategories.filter(
                                          (c) => c !== category,
                                        ),
                                    });
                                  }
                                }}
                                className="rounded border-gray-300"
                              />
                              <label
                                htmlFor={`category-${category}`}
                                className="text-sm"
                              >
                                {category}
                              </label>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Leave all unchecked for all categories
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label>Valid Days of Week</Label>
                        <div className="grid grid-cols-4 gap-2">
                          {daysOfWeekOptions.map((day) => (
                            <div
                              key={day.value}
                              className="flex items-center space-x-2"
                            >
                              <input
                                type="checkbox"
                                id={`day-${day.value}`}
                                checked={formData.daysOfWeek.includes(
                                  day.value,
                                )}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFormData({
                                      ...formData,
                                      daysOfWeek: [
                                        ...formData.daysOfWeek,
                                        day.value,
                                      ],
                                    });
                                  } else {
                                    setFormData({
                                      ...formData,
                                      daysOfWeek: formData.daysOfWeek.filter(
                                        (d) => d !== day.value,
                                      ),
                                    });
                                  }
                                }}
                                className="rounded border-gray-300"
                              />
                              <label
                                htmlFor={`day-${day.value}`}
                                className="text-sm"
                              >
                                {day.label.slice(0, 3)}
                              </label>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Leave all unchecked for all days
                        </p>
                      </div>
                    </TabsContent>

                    <TabsContent value="restrictions" className="space-y-4">
                      <div className="flex items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <Label>Coupon Active</Label>
                          <p className="text-sm text-muted-foreground">
                            Toggle to activate or deactivate this coupon
                          </p>
                        </div>
                        <Switch
                          checked={formData.isActive}
                          onCheckedChange={(checked) =>
                            setFormData({ ...formData, isActive: checked })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <Label>First Time Customers Only</Label>
                          <p className="text-sm text-muted-foreground">
                            Restrict this coupon to new customers only
                          </p>
                        </div>
                        <Switch
                          checked={formData.firstTimeCustomersOnly}
                          onCheckedChange={(checked) =>
                            setFormData({
                              ...formData,
                              firstTimeCustomersOnly: checked,
                            })
                          }
                        />
                      </div>

                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          <strong>Pro Tips:</strong>
                          <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
                            <li>
                              Use percentage discounts with a maximum cap to
                              control costs
                            </li>
                            <li>
                              Set usage limits to create urgency and scarcity
                            </li>
                            <li>
                              Schedule coupons in advance for planned campaigns
                            </li>
                            <li>
                              Restrict to specific categories to promote certain
                              services
                            </li>
                            <li>
                              Use "First Time Customers Only" to acquire new
                              users
                            </li>
                          </ul>
                        </AlertDescription>
                      </Alert>
                    </TabsContent>
                  </Tabs>

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setDialogOpen(false);
                        resetForm();
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit">
                      {editingCoupon ? "Update Coupon" : "Create Coupon"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={filterTab} onValueChange={setFilterTab}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="inactive">Inactive</TabsTrigger>
              <TabsTrigger value="expired">Expired</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardContent>
      </Card>

      {/* Coupons Table */}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredCoupons.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Tag className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">No coupons found</h3>
              <p className="text-sm text-muted-foreground">
                Create your first coupon to get started
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Valid Period</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCoupons.map((coupon) => (
                  <TableRow key={coupon._id}>
                    <TableCell>
                      <code className="rounded bg-muted px-2 py-1 text-sm font-mono">
                        {coupon.code}
                      </code>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{coupon.title}</div>
                        {coupon.description && (
                          <div className="text-xs text-muted-foreground line-clamp-1">
                            {coupon.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {coupon.type.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatValue(coupon)}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="text-sm">
                          {coupon.currentUses}
                          {coupon.maxUses ? ` / ${coupon.maxUses}` : " uses"}
                        </div>
                        {coupon.maxUses && (
                          <div className="w-full bg-gray-200 rounded-full h-1.5">
                            <div
                              className="bg-primary h-1.5 rounded-full"
                              style={{
                                width: `${getUsagePercentage(coupon)}%`,
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs">
                        <div>
                          {new Date(coupon.startDate).toLocaleDateString()}
                        </div>
                        <div className="text-muted-foreground">
                          to {new Date(coupon.endDate).toLocaleDateString()}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(coupon)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(coupon)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDuplicate(coupon)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggleActive(coupon)}
                        >
                          {coupon.isActive ? (
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-gray-400" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(coupon._id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
