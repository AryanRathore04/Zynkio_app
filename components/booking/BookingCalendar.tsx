"use client";

import React, { useState, useEffect } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2, Clock, Calendar as CalendarIcon } from "lucide-react";
import { format, addDays, isBefore, startOfDay } from "date-fns";
import { toast } from "@/hooks/use-toast";

interface TimeSlot {
  time: string;
  available: boolean;
  status?: "available" | "booked" | "blocked";
}

interface Service {
  _id: string;
  name: string;
  duration: number;
  price: number;
}

interface BookingCalendarProps {
  serviceId: string;
  vendorId: string;
  service: Service;
  onBookingSelect: (booking: {
    datetime: Date;
  }) => void;
  className?: string;
}

export function BookingCalendar({
  serviceId,
  vendorId,
  service,
  onBookingSelect,
  className,
}: BookingCalendarProps) {
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch available time slots when date changes
  useEffect(() => {
    async function fetchTimeSlots() {
      if (!selectedDate) {
        setTimeSlots([]);
        return;
      }

      setLoading(true);
      try {
        const dateStr = format(selectedDate, "yyyy-MM-dd");

        // Fetch availability for this service on selected date
        const url = `/api/services/${serviceId}/availability?date=${dateStr}`;

        const response = await fetch(url, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch availability");
        }

        const result = await response.json();

        if (result.success) {
          const { data } = result;

          // Check if service is available at all
          if (!data.isAvailable) {
            toast({
              title: "Service Unavailable",
              description:
                data.message || "This service is currently unavailable",
              variant: "destructive",
            });
            setTimeSlots([]);
            return;
          }

          // Map timeSlots from API response
          const slots: TimeSlot[] =
            data.timeSlots?.map((slot: any) => ({
              time: slot.time,
              available: slot.available,
              status: slot.status || (slot.available ? "available" : "booked"),
            })) || [];

          setTimeSlots(slots);
        } else {
          throw new Error(result.error || "Failed to load availability");
        }
      } catch (error) {
        console.error("Error fetching time slots:", error);
        toast({
          title: "Error",
          description: "Failed to load available time slots",
          variant: "destructive",
        });
        setTimeSlots([]);
      } finally {
        setLoading(false);
      }
    }

    fetchTimeSlots();
  }, [
    selectedDate,
    serviceId,
    service.duration,
  ]);

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) return;

    // Prevent selecting past dates
    if (isBefore(date, startOfDay(new Date()))) {
      toast({
        title: "Invalid Date",
        description: "Please select a future date",
        variant: "destructive",
      });
      return;
    }

    setSelectedDate(date);
    setSelectedTime(""); // Reset time selection
  };

  const handleBookingConfirm = () => {
    if (!selectedDate || !selectedTime) {
      toast({
        title: "Incomplete Selection",
        description: "Please select both date and time",
        variant: "destructive",
      });
      return;
    }

    // Parse the time
    const [hours, minutes] = selectedTime.split(":").map(Number);

    // Create a new date object with the selected date
    // Use the selected date at midnight in local timezone
    const bookingDateTime = new Date(selectedDate);

    // Set the time in local timezone
    bookingDateTime.setHours(hours, minutes, 0, 0);

    // Log for debugging
    console.warn("[BookingCalendar] Creating booking:", {
      selectedDate: selectedDate.toISOString(),
      selectedTime,
      bookingDateTime: bookingDateTime.toISOString(),
      bookingDateTimeLocal: bookingDateTime.toString(),
      now: new Date().toISOString(),
      isInFuture: bookingDateTime > new Date(),
    });

    // Verify the booking is in the future
    if (bookingDateTime <= new Date()) {
      toast({
        title: "Invalid Time",
        description: "Please select a future date and time",
        variant: "destructive",
      });
      return;
    }

    const bookingData = {
      datetime: bookingDateTime,
    };

    onBookingSelect(bookingData);
  };

  const isBookingReady = selectedDate && selectedTime;

  return (
    <div className={`space-y-6 ${className}`}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5" />
            Select Date & Time
          </CardTitle>
          <CardDescription>
            Choose your preferred date and time for {service.name}(
            {service.duration} minutes, ₹{service.price})
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Calendar */}
          <div className="space-y-3">
            <label className="text-sm font-medium">Select Date</label>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={handleDateSelect}
              disabled={(date) => isBefore(date, startOfDay(new Date()))}
              className="rounded-md border"
            />
          </div>

          {/* Time Slots */}
          {selectedDate && (
            <div className="space-y-3">
              <label className="text-sm font-medium flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Available Times for {format(selectedDate, "EEEE, MMMM d")}
              </label>

              {loading ? (
                <div className="flex items-center gap-2 p-4 border rounded-md">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading available times...</span>
                </div>
              ) : timeSlots.length > 0 ? (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {timeSlots.map((slot) => {
                      const isSelected = selectedTime === slot.time;
                      const isBooked = slot.status === "booked";
                      const isBlocked = slot.status === "blocked";
                      const isUnavailable = !slot.available;

                      let className = "h-11 text-sm ";
                      if (isSelected) {
                        className += "";
                      } else if (isBooked) {
                        className +=
                          "bg-accent text-muted-foreground line-through cursor-not-allowed";
                      } else if (isBlocked) {
                        className +=
                          "bg-red-50 dark:bg-red-950/30 text-red-300 dark:text-red-700 cursor-not-allowed";
                      }

                      return (
                        <Button
                          key={slot.time}
                          variant={isSelected ? "default" : "outline"}
                          size="sm"
                          disabled={isUnavailable}
                          onClick={() => setSelectedTime(slot.time)}
                          className={className}
                        >
                          {slot.time}
                        </Button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
                    <span className="flex items-center gap-1">
                      <span className="inline-block w-3 h-3 rounded border border-border bg-background" />
                      Available
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block w-3 h-3 rounded bg-accent" />
                      Booked
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block w-3 h-3 rounded bg-red-100 dark:bg-red-900/40" />
                      Blocked
                    </span>
                  </div>
                </>
              ) : (
                <div className="p-4 border rounded-md bg-muted">
                  <p className="text-sm text-muted-foreground">
                    No available time slots for this date. Please try another
                    date.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Booking Confirmation */}
          {isBookingReady && (
            <div className="pt-4 border-t">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <p className="font-medium">Ready to book:</p>
                  <p className="text-sm text-muted-foreground">
                    {format(selectedDate!, "EEEE, MMMM d")} at {selectedTime}
                  </p>
                </div>
                <Button onClick={handleBookingConfirm}>
                  Continue to Booking
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
