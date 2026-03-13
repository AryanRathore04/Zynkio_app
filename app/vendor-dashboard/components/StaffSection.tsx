"use client";

import { useState, useEffect } from "react";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

// Internal UI state interface (uses simpler field names)
interface StaffFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: "male" | "female" | "";
  specialization: string; // String in UI, will be converted to array for API
  schedule: {
    monday: { available: boolean; start: string; end: string };
    tuesday: { available: boolean; start: string; end: string };
    wednesday: { available: boolean; start: string; end: string };
    thursday: { available: boolean; start: string; end: string };
    friday: { available: boolean; start: string; end: string };
    saturday: { available: boolean; start: string; end: string };
    sunday: { available: boolean; start: string; end: string };
  };
}

// API interface (matches backend structure)
interface Staff {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: "male" | "female";
  specialization: string[]; // Array for API
  schedule: {
    monday: { isAvailable: boolean; startTime: string; endTime: string };
    tuesday: { isAvailable: boolean; startTime: string; endTime: string };
    wednesday: { isAvailable: boolean; startTime: string; endTime: string };
    thursday: { isAvailable: boolean; startTime: string; endTime: string };
    friday: { isAvailable: boolean; startTime: string; endTime: string };
    saturday: { isAvailable: boolean; startTime: string; endTime: string };
    sunday: { isAvailable: boolean; startTime: string; endTime: string };
  };
}

interface StaffSectionProps {
  staff: Staff[];
  services?: Array<{ name: string; category?: string }>; // Add services prop
  onAddStaff: (staff: Omit<Staff, "id">) => Promise<void>;
  onUpdateStaff: (id: string, staff: Partial<Staff>) => Promise<void>;
  onDeleteStaff: (id: string) => Promise<void>;
}

const defaultSchedule = {
  monday: { available: true, start: "09:00", end: "18:00" },
  tuesday: { available: true, start: "09:00", end: "18:00" },
  wednesday: { available: true, start: "09:00", end: "18:00" },
  thursday: { available: true, start: "09:00", end: "18:00" },
  friday: { available: true, start: "09:00", end: "18:00" },
  saturday: { available: true, start: "09:00", end: "18:00" },
  sunday: { available: false, start: "09:00", end: "18:00" },
};

export function StaffSection({
  staff,
  services = [],
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
}: StaffSectionProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([]);
  const [formData, setFormData] = useState<StaffFormData>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    gender: "",
    specialization: "",
    schedule: defaultSchedule,
  });

  const resetForm = () => {
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      gender: "",
      specialization: "",
      schedule: defaultSchedule,
    });
    setEditingStaff(null);
  };

  // Generate suggestions from services (memoized to prevent infinite loop)
  const serviceSuggestions = services.map((service) => service.name);

  // Filter suggestions based on input
  useEffect(() => {
    const inputValue = formData.specialization.toLowerCase();
    const lastCommaIndex = inputValue.lastIndexOf(",");
    const currentInput =
      lastCommaIndex >= 0
        ? inputValue.substring(lastCommaIndex + 1).trim()
        : inputValue;

    if (currentInput.length > 0 && services.length > 0) {
      const filtered = serviceSuggestions.filter(
        (suggestion) =>
          suggestion.toLowerCase().includes(currentInput) &&
          !formData.specialization
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .includes(suggestion.toLowerCase()),
      );
      setFilteredSuggestions(filtered);
      setShowSuggestions(filtered.length > 0);
    } else {
      setShowSuggestions(false);
      setFilteredSuggestions([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.specialization, services]);

  const handleSuggestionClick = (suggestion: string) => {
    const currentSpecs = formData.specialization
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    // Remove the incomplete input and add the selected suggestion
    const lastCommaIndex = formData.specialization.lastIndexOf(",");
    let newSpecialization = "";

    if (lastCommaIndex >= 0) {
      // Has multiple items, replace the last one
      const previousSpecs = formData.specialization
        .substring(0, lastCommaIndex)
        .trim();
      newSpecialization = previousSpecs
        ? `${previousSpecs}, ${suggestion}`
        : suggestion;
    } else {
      // First item
      newSpecialization = suggestion;
    }

    setFormData({
      ...formData,
      specialization: newSpecialization,
    });
    setShowSuggestions(false);
  };

  const handleAutoFillAll = () => {
    const allServices = services.map((service) => service.name).join(", ");
    setFormData({
      ...formData,
      specialization: allServices,
    });
    setShowSuggestions(false);
  };

  const handleOpenDialog = (staffMember?: Staff) => {
    if (staffMember) {
      setEditingStaff(staffMember);
      // Transform API data to UI form data
      setFormData({
        firstName: staffMember.firstName,
        lastName: staffMember.lastName,
        email: staffMember.email,
        phone: staffMember.phone,
        gender: staffMember.gender,
        // Convert array back to comma-separated string
        specialization: staffMember.specialization.join(", "),
        // Transform schedule: isAvailable -> available, startTime/endTime -> start/end
        schedule: Object.fromEntries(
          Object.entries(staffMember.schedule).map(([day, daySchedule]) => [
            day,
            {
              available: daySchedule.isAvailable,
              start: daySchedule.startTime,
              end: daySchedule.endTime,
            },
          ]),
        ) as StaffFormData["schedule"],
      });
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Validate gender is selected
      if (!formData.gender) {
        toast({
          title: "Gender required",
          description: "Please select a gender",
          variant: "destructive",
        });
        return;
      }

      // Normalize and validate phone to E.164-like format before sending to API
      const normalizePhone = (input: string) => {
        if (!input) return null;
        // Remove spaces, parentheses, dashes and other separators but keep leading + if present
        let cleaned = input.trim();
        // Keep + then digits or just digits
        cleaned = cleaned.replace(/[^0-9+]/g, "");

        // If already matches the API regex, return as-is
        if (/^\+?[1-9]\d{1,14}$/.test(cleaned)) return cleaned;

        // If cleaned starts with +, ensure remaining digits count is valid
        if (cleaned.startsWith("+")) {
          const digits = cleaned.replace(/\D/g, "");
          if (digits.length >= 2 && digits.length <= 15) return `+${digits}`;
        }

        // Otherwise try to infer country for common 10-digit local numbers (assume +91)
        const digitsOnly = cleaned.replace(/\D/g, "");
        if (digitsOnly.length === 10) return `+91${digitsOnly}`;

        // If digits length between 11 and 15, prefix +
        if (digitsOnly.length >= 11 && digitsOnly.length <= 15)
          return `+${digitsOnly}`;

        return null;
      };

      const normalizedPhone = normalizePhone(formData.phone || "");
      if (!normalizedPhone) {
        toast({
          title: "Invalid phone",
          description:
            "Please enter a valid phone number (e.g. +919876543210 or 10-digit local number)",
          variant: "destructive",
        });
        return;
      }
      // Transform formData to match backend expectations
      const transformedData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: normalizedPhone,
        gender: formData.gender,
        // Convert specialization string to array
        specialization: formData.specialization
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s.length > 0),
        // Transform schedule field names: start/end -> startTime/endTime, available -> isAvailable
        schedule: {
          monday: {
            isAvailable: formData.schedule.monday.available,
            startTime: formData.schedule.monday.start,
            endTime: formData.schedule.monday.end,
          },
          tuesday: {
            isAvailable: formData.schedule.tuesday.available,
            startTime: formData.schedule.tuesday.start,
            endTime: formData.schedule.tuesday.end,
          },
          wednesday: {
            isAvailable: formData.schedule.wednesday.available,
            startTime: formData.schedule.wednesday.start,
            endTime: formData.schedule.wednesday.end,
          },
          thursday: {
            isAvailable: formData.schedule.thursday.available,
            startTime: formData.schedule.thursday.start,
            endTime: formData.schedule.thursday.end,
          },
          friday: {
            isAvailable: formData.schedule.friday.available,
            startTime: formData.schedule.friday.start,
            endTime: formData.schedule.friday.end,
          },
          saturday: {
            isAvailable: formData.schedule.saturday.available,
            startTime: formData.schedule.saturday.start,
            endTime: formData.schedule.saturday.end,
          },
          sunday: {
            isAvailable: formData.schedule.sunday.available,
            startTime: formData.schedule.sunday.start,
            endTime: formData.schedule.sunday.end,
          },
        },
      };

      if (editingStaff) {
        await onUpdateStaff(editingStaff.id, transformedData);
        toast({
          title: "Success",
          description: "Staff member updated successfully",
        });
      } else {
        await onAddStaff(transformedData);
        toast({
          title: "Success",
          description: "Staff member added successfully",
        });
      }
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to save staff member",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this staff member?")) {
      try {
        await onDeleteStaff(id);
        toast({
          title: "Success",
          description: "Staff member deleted successfully",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to delete staff member",
          variant: "destructive",
        });
      }
    }
  };

  const getAvailableDays = (schedule: Staff["schedule"]) => {
    const days = Object.keys(schedule).filter(
      (day) => schedule[day as keyof typeof schedule].isAvailable,
    );
    return days.length;
  };

  return (
    <div className="space-y-6">
      {/* Add Staff Button */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-foreground">Staff Members</h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="mr-2 h-4 w-4" />
              Add Staff Member
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingStaff ? "Edit Staff Member" : "Add New Staff Member"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData({ ...formData, firstName: e.target.value })
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="gender">Gender *</Label>
                <div className="flex gap-4 mt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value="male"
                      checked={formData.gender === "male"}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          gender: e.target.value as "male" | "female",
                        })
                      }
                      required
                      className="w-4 h-4 text-blue-600"
                    />
                    <span className="text-foreground">Male</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      value="female"
                      checked={formData.gender === "female"}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          gender: e.target.value as "male" | "female",
                        })
                      }
                      required
                      className="w-4 h-4 text-blue-600"
                    />
                    <span className="text-foreground">Female</span>
                  </label>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label htmlFor="specialization">Specialization</Label>
                  {services.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleAutoFillAll}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 h-auto py-1"
                    >
                      ✨ Add All Services
                    </Button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="specialization"
                    value={formData.specialization}
                    onChange={(e) => {
                      setFormData({
                        ...formData,
                        specialization: e.target.value,
                      });
                    }}
                    onFocus={() => {
                      if (serviceSuggestions.length > 0) {
                        setShowSuggestions(true);
                      }
                    }}
                    onBlur={() => {
                      // Delay to allow clicking on suggestions
                      setTimeout(() => setShowSuggestions(false), 200);
                    }}
                    placeholder={
                      services.length > 0
                        ? "Start typing or select from your services..."
                        : "e.g., Hair Stylist, Nail Technician"
                    }
                    required
                  />
                  {showSuggestions && filteredSuggestions.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      <div className="p-2 border-b bg-blue-50 dark:bg-blue-900/30">
                        <p className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                          📋 Your Services (Click to add)
                        </p>
                      </div>
                      {filteredSuggestions.map((suggestion, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="w-full text-left px-4 py-2 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-sm border-b last:border-b-0 transition-colors"
                        >
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {suggestion}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {services.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    💡 Tip: Separate multiple specializations with commas. Start
                    typing to see your services.
                  </p>
                )}
                {services.length === 0 && (
                  <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                    ⚠️ No services found. Add services first to get
                    auto-suggestions.
                  </p>
                )}
              </div>

              {/* Schedule Section */}
              <div className="space-y-2">
                <Label className="text-foreground">Weekly Schedule</Label>
                <div className="space-y-2 border border-border rounded-lg p-4">
                  {Object.keys(formData.schedule).map((day) => {
                    const daySchedule =
                      formData.schedule[day as keyof typeof formData.schedule];
                    return (
                      <div
                        key={day}
                        className="flex items-center gap-4 py-2 border-b last:border-b-0"
                      >
                        <div className="w-24">
                          <input
                            type="checkbox"
                            id={`${day}-available`}
                            checked={daySchedule.available}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                schedule: {
                                  ...formData.schedule,
                                  [day]: {
                                    ...daySchedule,
                                    available: e.target.checked,
                                  },
                                },
                              })
                            }
                            className="mr-2"
                          />
                          <Label
                            htmlFor={`${day}-available`}
                            className="capitalize"
                          >
                            {day}
                          </Label>
                        </div>
                        {daySchedule.available && (
                          <div className="flex gap-2 items-center">
                            <Input
                              type="time"
                              value={daySchedule.start}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  schedule: {
                                    ...formData.schedule,
                                    [day]: {
                                      ...daySchedule,
                                      start: e.target.value,
                                    },
                                  },
                                })
                              }
                              className="w-32"
                            />
                            <span className="text-foreground">to</span>
                            <Input
                              type="time"
                              value={daySchedule.end}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  schedule: {
                                    ...formData.schedule,
                                    [day]: {
                                      ...daySchedule,
                                      end: e.target.value,
                                    },
                                  },
                                })
                              }
                              className="w-32"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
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
                  {editingStaff ? "Update" : "Add"} Staff Member
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Staff Table */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">
            All Staff Members ({staff.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-muted/50">
                <TableHead className="text-foreground">Name</TableHead>
                <TableHead className="text-foreground">Gender</TableHead>
                <TableHead className="text-foreground">Contact</TableHead>
                <TableHead className="text-foreground">
                  Specialization
                </TableHead>
                <TableHead className="text-foreground">Availability</TableHead>
                <TableHead className="text-right text-foreground">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center text-muted-foreground"
                  >
                    No staff members found. Add your first staff member to get
                    started!
                  </TableCell>
                </TableRow>
              ) : (
                staff.map((member) => (
                  <TableRow
                    key={member.id}
                    className="border-border hover:bg-muted/50"
                  >
                    <TableCell className="font-medium text-foreground">
                      {member.firstName} {member.lastName}
                    </TableCell>
                    <TableCell className="text-foreground">
                      <Badge variant="outline" className="capitalize">
                        {member.gender}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div className="text-foreground">{member.email}</div>
                        <div className="text-muted-foreground">
                          {member.phone}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-foreground">
                      {member.specialization.join(", ")}
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-blue-500 dark:bg-blue-600">
                        {getAvailableDays(member.schedule)} days/week
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenDialog(member)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDelete(member.id)}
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
