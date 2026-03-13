"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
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
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Plus, Pencil, Trash2, Home, Store, ArrowLeftRight } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Service {
  id: string;
  name: string;
  description: string;
  category: string;
  duration: number;
  price: number;
  active: boolean;
  homeServiceAvailable?: boolean;
  serviceType?: "instore" | "home" | "both";
}

interface ServicesSectionProps {
  services: Service[];
  vendorServiceType?: "home" | "in_store" | "both";
  onAddService: (service: any) => Promise<void>;
  onUpdateService: (id: string, service: Partial<Service>) => Promise<void>;
  onDeleteService: (id: string) => Promise<void>;
  onToggleStoreHomeService?: (enabled: boolean) => Promise<void>;
}

export function ServicesSection({
  services,
  vendorServiceType = "in_store",
  onAddService,
  onUpdateService,
  onDeleteService,
  onToggleStoreHomeService,
}: ServicesSectionProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [updatingService, setUpdatingService] = useState<string | null>(null);
  const [togglingStore, setTogglingStore] = useState(false);
  const isFullHomeService = vendorServiceType === "home";
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    category: "haircut",
    duration: 30,
    price: 0,
    active: true,
    homeServiceAvailable: false,
    serviceType: "instore" as "instore" | "home" | "both",
  });

  const handleToggleActive = async (serviceId: string, currentValue: boolean) => {
    setUpdatingService(serviceId);
    try {
      await onUpdateService(serviceId, { active: !currentValue });
      toast({
        title: "Success",
        description: `Service ${!currentValue ? "activated" : "deactivated"}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update service status",
        variant: "destructive",
      });
    } finally {
      setUpdatingService(null);
    }
  };

  const handleToggleHomeService = async (serviceId: string, currentValue: boolean) => {
    setUpdatingService(serviceId);
    try {
      await onUpdateService(serviceId, { homeServiceAvailable: !currentValue });
      toast({
        title: "Success",
        description: `Home service ${!currentValue ? "enabled" : "disabled"}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update home service availability",
        variant: "destructive",
      });
    } finally {
      setUpdatingService(null);
    }
  };

  const handleToggleStoreToHomeService = async () => {
    if (!onToggleStoreHomeService) return;
    setTogglingStore(true);
    try {
      await onToggleStoreHomeService(!isFullHomeService);
      toast({
        title: "Success",
        description: isFullHomeService
          ? "Store reverted to in-store services"
          : "Store converted to full home service",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update store service type",
        variant: "destructive",
      });
    } finally {
      setTogglingStore(false);
    }
  };

  const categories = [
    "haircut",
    "coloring",
    "styling",
    "treatment",
    "spa",
    "massage",
    "facial",
    "manicure",
    "pedicure",
    "other",
  ];

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      category: "haircut",
      duration: 30,
      price: 0,
      active: true,
      homeServiceAvailable: false,
      serviceType: "instore",
    });
    setEditingService(null);
  };

  const handleOpenDialog = (service?: Service) => {
    if (service) {
      setEditingService(service);
      setFormData({
        name: service.name,
        description: service.description,
        category: service.category,
        duration: service.duration,
        price: service.price,
        active: service.active,
        homeServiceAvailable: service.homeServiceAvailable || false,
        serviceType: service.serviceType || "instore",
      });
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingService) {
        await onUpdateService(editingService.id, formData);
        toast({
          title: "Success",
          description: "Service updated successfully",
        });
      } else {
        await onAddService(formData);
        toast({
          title: "Success",
          description: "Service added successfully",
        });
      }
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save service",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this service?")) {
      try {
        await onDeleteService(id);
        toast({
          title: "Success",
          description: "Service deleted successfully",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete service",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Store-level Home Service Toggle */}
      {onToggleStoreHomeService && (
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${isFullHomeService ? "bg-green-500/10" : "bg-muted"}`}>
                  <ArrowLeftRight className={`h-5 w-5 ${isFullHomeService ? "text-green-500" : "text-muted-foreground"}`} />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Convert entire store to Home Service</h3>
                  <p className="text-sm text-muted-foreground">
                    {isFullHomeService
                      ? "All services are currently set as home service only. In-store services are disabled."
                      : "Enable this to make all your services available as home service only."}
                  </p>
                </div>
              </div>
              <Switch
                checked={isFullHomeService}
                onCheckedChange={handleToggleStoreToHomeService}
                disabled={togglingStore}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Service Button */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-foreground">Services</h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="mr-2 h-4 w-4" />
              Add Service
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-border max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingService ? "Edit Service" : "Add New Service"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Service Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  rows={3}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) =>
                      setFormData({ ...formData, category: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="duration">Duration (minutes)</Label>
                  <Input
                    id="duration"
                    type="number"
                    value={formData.duration}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        duration: parseInt(e.target.value),
                      })
                    }
                    min="15"
                    step="15"
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="price">Price (₹)</Label>
                <Input
                  id="price"
                  type="number"
                  value={formData.price}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      price: parseFloat(e.target.value),
                    })
                  }
                  min="0"
                  step="10"
                  required
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="active"
                  checked={formData.active}
                  onChange={(e) =>
                    setFormData({ ...formData, active: e.target.checked })
                  }
                  className="rounded"
                />
                <Label htmlFor="active">Service is active</Label>
              </div>
              <div>
                <Label htmlFor="serviceType" className="flex items-center gap-2 mb-2">
                  Service Type
                </Label>
                <Select
                  value={formData.serviceType}
                  onValueChange={(value: "instore" | "home" | "both") =>
                    setFormData({ ...formData, serviceType: value, homeServiceAvailable: value === "home" || value === "both" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="instore">
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4" />
                        In-store
                      </div>
                    </SelectItem>
                    <SelectItem value="home">
                      <div className="flex items-center gap-2">
                        <Home className="h-4 w-4" />
                        Home Service
                      </div>
                    </SelectItem>
                    <SelectItem value="both">
                      <div className="flex items-center gap-2">
                        <ArrowLeftRight className="h-4 w-4" />
                        Both
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingService ? "Update" : "Add"} Service
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Services Table */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">All Services ({services.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-muted/50">
                <TableHead className="text-foreground">Service Name</TableHead>
                <TableHead className="text-foreground">Category</TableHead>
                <TableHead className="text-foreground">Duration</TableHead>
                <TableHead className="text-foreground">Price</TableHead>
                <TableHead className="text-foreground">On / Off</TableHead>
                <TableHead className="text-foreground">Service Type</TableHead>
                <TableHead className="text-right text-foreground">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center text-muted-foreground"
                  >
                    No services found. Add your first service to get started!
                  </TableCell>
                </TableRow>
              ) : (
                services.map((service) => (
                  <TableRow
                    key={service.id}
                    className="border-border hover:bg-muted/50"
                  >
                    <TableCell className="font-medium text-foreground">
                      {service.name}
                    </TableCell>
                    <TableCell className="capitalize text-foreground">
                      {service.category}
                    </TableCell>
                    <TableCell className="text-foreground">
                      {service.duration} min
                    </TableCell>
                    <TableCell className="text-foreground">
                      ₹{service.price}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={service.active}
                          onCheckedChange={() => handleToggleActive(service.id, service.active)}
                          disabled={updatingService === service.id}
                        />
                        <Badge
                          className={service.active ? "bg-green-500 dark:bg-green-600 text-white" : "bg-gray-500 dark:bg-gray-600 text-white"}
                        >
                          {service.active ? "ON" : "OFF"}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          (service.serviceType || "instore") === "home"
                            ? "bg-blue-500 text-white"
                            : (service.serviceType || "instore") === "both"
                              ? "bg-purple-500 text-white"
                              : "bg-gray-500 text-white"
                        }
                      >
                        {(service.serviceType || "instore") === "home" && (
                          <Home className="h-3 w-3 mr-1" />
                        )}
                        {(service.serviceType || "instore") === "instore" && (
                          <Store className="h-3 w-3 mr-1" />
                        )}
                        {(service.serviceType || "instore") === "both" && (
                          <ArrowLeftRight className="h-3 w-3 mr-1" />
                        )}
                        {(service.serviceType || "instore") === "home"
                          ? "Home"
                          : (service.serviceType || "instore") === "both"
                            ? "Both"
                            : "In-store"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenDialog(service)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(service.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
