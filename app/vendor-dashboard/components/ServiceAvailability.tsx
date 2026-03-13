"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Clock,
  Home,
  Calendar,
  Ban,
  CalendarOff,
  CalendarRange,
  Trash2,
  Plus,
  Loader2,
  Save,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Service {
  id: string;
  name: string;
  price: number;
  duration: number;
  isActive: boolean;
  homeServiceAvailable: boolean;
}

interface DaySchedule {
  isOpen: boolean;
  startTime: string;
  endTime: string;
  breaks: Array<{ startTime: string; endTime: string }>;
}

type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

interface BlockedSlot {
  date: string;
  slots: string[];
  allDay: boolean;
  reason?: string;
}

interface DateRangeBlock {
  startDate: string;
  endDate: string;
  reason?: string;
}

interface VendorAvailabilityData {
  workingHours: Record<DayOfWeek, DaySchedule>;
  blockedSlots: BlockedSlot[];
  recurringBlocks: Array<{ dayOfWeek: DayOfWeek; isBlocked: boolean }>;
  dateRangeBlocks: DateRangeBlock[];
  slotInterval: number;
}

interface ServiceAvailabilityProps {
  services: Service[];
  workingHours: { start: string; end: string };
  offDays: string[];
  onUpdateService: (
    serviceId: string,
    updates: Partial<Service>,
  ) => Promise<void>;
  onUpdateWorkingHours: (hours: { start: string; end: string }) => Promise<void>;
  onUpdateOffDays: (days: string[]) => Promise<void>;
}

const DAY_LIST: DayOfWeek[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

export function ServiceAvailability({
  services = [],
  onUpdateService,
}: ServiceAvailabilityProps) {
  const [updatingService, setUpdatingService] = useState<string | null>(null);
  const [availability, setAvailability] =
    useState<VendorAvailabilityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Local draft state for time inputs — prevents API call on every keystroke
  const [localTimes, setLocalTimes] = useState<
    Record<DayOfWeek, { startTime: string; endTime: string }>
  >({} as Record<DayOfWeek, { startTime: string; endTime: string }>);

  // New block form state
  const [newBlockDate, setNewBlockDate] = useState("");
  const [newBlockSlots, setNewBlockSlots] = useState("");
  const [newBlockAllDay, setNewBlockAllDay] = useState(false);
  const [newBlockReason, setNewBlockReason] = useState("");

  // Date range block form state
  const [newRangeStart, setNewRangeStart] = useState("");
  const [newRangeEnd, setNewRangeEnd] = useState("");
  const [newRangeReason, setNewRangeReason] = useState("");

  const fetchAvailability = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/vendor/availability", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setAvailability(data.data);
        }
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to load availability settings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  // Sync local draft times whenever server availability data changes
  useEffect(() => {
    if (!availability?.workingHours) return;
    const draft = {} as Record<DayOfWeek, { startTime: string; endTime: string }>;
    for (const day of DAY_LIST) {
      const wh = availability.workingHours[day];
      draft[day] = {
        startTime: wh?.startTime || "09:00",
        endTime: wh?.endTime || "18:00",
      };
    }
    setLocalTimes(draft);
  }, [availability]);

  const saveWorkingHours = async (
    day: DayOfWeek,
    updates: Partial<DaySchedule>,
  ) => {
    if (!availability) return;
    setSaving(true);
    try {
      const current = availability.workingHours[day];
      const updated = { ...current, ...updates };

      const res = await fetch("/api/vendor/availability", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({
          workingHours: { [day]: updated },
        }),
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error || "Failed to update");
      }

      setAvailability(result.data);
      toast({ title: "Saved", description: `${DAY_LABELS[day]} hours updated` });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to save",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const saveRecurringBlocks = async (
    day: DayOfWeek,
    isBlocked: boolean,
  ) => {
    if (!availability) return;
    setSaving(true);
    try {
      const existing = availability.recurringBlocks || [];
      const updated = existing.filter((b) => b.dayOfWeek !== day);
      if (isBlocked) {
        updated.push({ dayOfWeek: day, isBlocked: true });
      }

      const res = await fetch("/api/vendor/availability", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({ recurringBlocks: updated }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update");
      setAvailability(result.data);
      toast({
        title: "Saved",
        description: `${DAY_LABELS[day]} ${isBlocked ? "marked as weekly off" : "is now a working day"}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to save",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const addBlockedSlot = async () => {
    if (!newBlockDate) {
      toast({
        title: "Validation",
        description: "Please select a date",
        variant: "destructive",
      });
      return;
    }
    if (!newBlockAllDay && !newBlockSlots.trim()) {
      toast({
        title: "Validation",
        description: "Please enter time slots or mark as all day",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const slots = newBlockAllDay
        ? []
        : newBlockSlots
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);

      const res = await fetch("/api/vendor/availability", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({
          type: "blocked_slot",
          date: newBlockDate,
          slots,
          allDay: newBlockAllDay,
          reason: newBlockReason || undefined,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to add block");

      // Reset form
      setNewBlockDate("");
      setNewBlockSlots("");
      setNewBlockAllDay(false);
      setNewBlockReason("");

      await fetchAvailability();
      toast({ title: "Saved", description: "Date block added" });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to add block",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const removeBlockedSlot = async (date: string) => {
    setSaving(true);
    try {
      const res = await fetch(
        `/api/vendor/availability?type=blocked_slot&date=${encodeURIComponent(date)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
        },
      );

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to remove block");
      await fetchAvailability();
      toast({ title: "Removed", description: "Date block removed" });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to remove",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const addDateRangeBlock = async () => {
    if (!newRangeStart || !newRangeEnd) {
      toast({
        title: "Validation",
        description: "Please select both start and end dates",
        variant: "destructive",
      });
      return;
    }
    if (newRangeStart > newRangeEnd) {
      toast({
        title: "Validation",
        description: "End date must be after start date",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/vendor/availability", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
        body: JSON.stringify({
          type: "date_range_block",
          startDate: newRangeStart,
          endDate: newRangeEnd,
          reason: newRangeReason || undefined,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to add block");

      setNewRangeStart("");
      setNewRangeEnd("");
      setNewRangeReason("");

      await fetchAvailability();
      toast({ title: "Saved", description: "Date range block added" });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to add block",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const removeDateRangeBlock = async (startDate: string, endDate: string) => {
    setSaving(true);
    try {
      const res = await fetch(
        `/api/vendor/availability?type=date_range_block&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
        },
      );

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to remove block");
      await fetchAvailability();
      toast({ title: "Removed", description: "Date range block removed" });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to remove",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleServiceToggle = async (
    serviceId: string,
    field: "isActive" | "homeServiceAvailable",
    currentValue: boolean,
  ) => {
    setUpdatingService(serviceId);
    try {
      await onUpdateService(serviceId, { [field]: !currentValue });
      toast({
        title: "Success",
        description: `Service ${field === "isActive" ? "availability" : "home service"} updated`,
      });
    } catch {
      toast({
        title: "Error",
        description: "Failed to update service",
        variant: "destructive",
      });
    } finally {
      setUpdatingService(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        <span className="text-muted-foreground">
          Loading availability settings...
        </span>
      </div>
    );
  }

  const recurringBlockSet = new Set(
    (availability?.recurringBlocks || [])
      .filter((b) => b.isBlocked)
      .map((b) => b.dayOfWeek),
  );

  return (
    <div className="space-y-6 w-full">
      {/* Working Hours Per Day */}
      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="border-b border-border/50 bg-muted/5">
          <CardTitle className="text-foreground text-lg font-bold flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-500" />
            Working Hours
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-3">
          {DAY_LIST.map((day) => {
            const schedule = availability?.workingHours?.[day] || {
              isOpen: false,
              startTime: "09:00",
              endTime: "18:00",
              breaks: [],
            };
            return (
              <div
                key={day}
                className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 p-3 bg-muted/30 rounded-lg border border-border/50"
              >
                <div className="flex items-center gap-2 w-24 shrink-0">
                  <Switch
                    checked={schedule.isOpen}
                    onCheckedChange={(checked: boolean) =>
                      saveWorkingHours(day, { isOpen: checked })
                    }
                    disabled={saving}
                  />
                  <span className="text-sm font-medium capitalize">
                    {DAY_LABELS[day]}
                  </span>
                </div>
                {schedule.isOpen ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <Input
                      type="time"
                      value={localTimes[day]?.startTime ?? schedule.startTime}
                      className="w-[130px] h-8 text-sm"
                      onChange={(e) =>
                        setLocalTimes((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], startTime: e.target.value },
                        }))
                      }
                      onBlur={(e) => {
                        if (e.target.value !== schedule.startTime) {
                          saveWorkingHours(day, { startTime: e.target.value });
                        }
                      }}
                      disabled={saving}
                    />
                    <span className="text-muted-foreground text-sm">to</span>
                    <Input
                      type="time"
                      value={localTimes[day]?.endTime ?? schedule.endTime}
                      className="w-[130px] h-8 text-sm"
                      onChange={(e) =>
                        setLocalTimes((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], endTime: e.target.value },
                        }))
                      }
                      onBlur={(e) => {
                        if (e.target.value !== schedule.endTime) {
                          saveWorkingHours(day, { endTime: e.target.value });
                        }
                      }}
                      disabled={saving}
                    />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">Closed</span>
                )}
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground mt-2">
            Toggle each day on/off and set business hours. Changes save
            automatically.
          </p>
        </CardContent>
      </Card>

      {/* Weekly Recurring Off Days */}
      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="border-b border-border/50 bg-muted/5">
          <CardTitle className="text-foreground text-lg font-bold flex items-center gap-2">
            <Calendar className="h-5 w-5 text-orange-500" />
            Weekly Off Days
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {DAY_LIST.map((day) => {
              const isOff = recurringBlockSet.has(day);
              return (
                <Button
                  key={day}
                  variant="outline"
                  size="sm"
                  onClick={() => saveRecurringBlocks(day, !isOff)}
                  disabled={saving}
                  className={`w-full font-semibold border-2 transition-colors ${
                    isOff
                      ? "bg-red-500 text-white border-red-500 hover:bg-red-600 hover:text-white"
                      : "bg-background text-foreground border-border hover:bg-muted"
                  }`}
                >
                  {DAY_LABELS[day]}
                </Button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Red = Weekly off (no bookings accepted). These recur every week.
          </p>
        </CardContent>
      </Card>

      {/* Block Specific Dates / Slots */}
      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="border-b border-border/50 bg-muted/5">
          <CardTitle className="text-foreground text-lg font-bold flex items-center gap-2">
            <Ban className="h-5 w-5 text-red-500" />
            Block Specific Dates
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          {/* Add new block form */}
          <div className="p-4 bg-muted/20 rounded-lg border border-border/50 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <Input
                type="date"
                value={newBlockDate}
                onChange={(e) => setNewBlockDate(e.target.value)}
                className="w-full sm:w-auto"
                min={new Date().toISOString().split("T")[0]}
              />
              <div className="flex items-center gap-2">
                <Switch
                  checked={newBlockAllDay}
                  onCheckedChange={setNewBlockAllDay}
                />
                <span className="text-sm">Block entire day</span>
              </div>
            </div>
            {!newBlockAllDay && (
              <Input
                placeholder="Time slots to block (e.g. 09:00, 10:00, 14:30)"
                value={newBlockSlots}
                onChange={(e) => setNewBlockSlots(e.target.value)}
              />
            )}
            <Input
              placeholder="Reason (optional)"
              value={newBlockReason}
              onChange={(e) => setNewBlockReason(e.target.value)}
            />
            <Button
              size="sm"
              onClick={addBlockedSlot}
              disabled={saving}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Block
            </Button>
          </div>

          {/* Existing blocks */}
          {(availability?.blockedSlots || []).length > 0 ? (
            <div className="space-y-2">
              {availability!.blockedSlots.map((block) => (
                <div
                  key={block.date}
                  className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-800"
                >
                  <div>
                    <span className="font-medium text-sm">
                      {block.date}
                    </span>
                    {block.allDay ? (
                      <Badge variant="destructive" className="ml-2 text-xs">
                        Full Day
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground ml-2">
                        {block.slots.join(", ")}
                      </span>
                    )}
                    {block.reason && (
                      <span className="text-xs text-muted-foreground ml-2">
                        — {block.reason}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeBlockedSlot(block.date)}
                    disabled={saving}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No blocked dates. Add blocks above for holidays or unavailability.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Date Range Blocks (vacations, extended closures) */}
      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="border-b border-border/50 bg-muted/5">
          <CardTitle className="text-foreground text-lg font-bold flex items-center gap-2">
            <CalendarRange className="h-5 w-5 text-purple-500" />
            Block Date Ranges
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          {/* Add new range block form */}
          <div className="p-4 bg-muted/20 rounded-lg border border-border/50 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">
                  Start Date
                </label>
                <Input
                  type="date"
                  value={newRangeStart}
                  onChange={(e) => setNewRangeStart(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                />
              </div>
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">
                  End Date
                </label>
                <Input
                  type="date"
                  value={newRangeEnd}
                  onChange={(e) => setNewRangeEnd(e.target.value)}
                  min={newRangeStart || new Date().toISOString().split("T")[0]}
                />
              </div>
            </div>
            <Input
              placeholder="Reason (e.g. Vacation, Renovation)"
              value={newRangeReason}
              onChange={(e) => setNewRangeReason(e.target.value)}
            />
            <Button
              size="sm"
              onClick={addDateRangeBlock}
              disabled={saving}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Range Block
            </Button>
          </div>

          {/* Existing range blocks */}
          {(availability?.dateRangeBlocks || []).length > 0 ? (
            <div className="space-y-2">
              {availability!.dateRangeBlocks.map((block, idx) => (
                <div
                  key={`${block.startDate}-${block.endDate}-${idx}`}
                  className="flex items-center justify-between p-3 bg-purple-50 dark:bg-purple-950/20 rounded-lg border border-purple-200 dark:border-purple-800"
                >
                  <div>
                    <span className="font-medium text-sm">
                      {block.startDate} → {block.endDate}
                    </span>
                    {block.reason && (
                      <span className="text-xs text-muted-foreground ml-2">
                        — {block.reason}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      removeDateRangeBlock(block.startDate, block.endDate)
                    }
                    disabled={saving}
                  >
                    <Trash2 className="h-4 w-4 text-purple-500" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No date range blocks. Use this for vacations or extended closures.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Service Availability */}
      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="border-b border-border/50 bg-muted/5">
          <CardTitle className="text-foreground text-lg font-bold flex items-center gap-2">
            <Home className="h-5 w-5 text-green-500" />
            Service Availability
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          {services.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No services found. Add services to control availability.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {services.map((service) => (
                <div
                  key={service.id}
                  className="flex items-center justify-between p-4 bg-muted/30 rounded-lg border border-border/50"
                >
                  <div className="flex-1">
                    <h4 className="font-semibold text-foreground">
                      {service.name}
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      ₹{service.price} • {service.duration} min
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Active
                      </span>
                      <Switch
                        checked={service.isActive}
                        onCheckedChange={() =>
                          handleServiceToggle(
                            service.id,
                            "isActive",
                            service.isActive,
                          )
                        }
                        disabled={updatingService === service.id}
                      />
                      <Badge
                        variant={service.isActive ? "default" : "secondary"}
                        className="text-xs"
                      >
                        {service.isActive ? "ON" : "OFF"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Home className="h-4 w-4 text-muted-foreground" />
                      <Switch
                        checked={service.homeServiceAvailable}
                        onCheckedChange={() =>
                          handleServiceToggle(
                            service.id,
                            "homeServiceAvailable",
                            service.homeServiceAvailable,
                          )
                        }
                        disabled={updatingService === service.id}
                      />
                      <Badge
                        variant={
                          service.homeServiceAvailable ? "default" : "secondary"
                        }
                        className="text-xs"
                      >
                        Home
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-4">
            Toggle services on/off to control availability. Home service toggle
            affects booking options immediately.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
