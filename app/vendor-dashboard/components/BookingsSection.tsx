"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "@/hooks/use-toast";
import { AppScrollArea } from "@/components/ui/AppScrollArea";
import { format } from "date-fns";

interface Booking {
  id: string;
  customerName: string;
  // PRIVACY: customerEmail and customerPhone removed
  serviceName: string;
  serviceId?: string;
  date: string;
  time: string;
  status: string;
  amount: number;
  paymentStatus: string;
  customerGender?: string;
}

interface BookingsSectionProps {
  bookings: Booking[];
  onUpdateStatus: (bookingId: string, newStatus: string) => Promise<void>;
}

export function BookingsSection({
  bookings,
  onUpdateStatus,
}: BookingsSectionProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<string>("all");
  const [updating, setUpdating] = useState<string | null>(null);

  // Reschedule State
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState<Date | undefined>(undefined);
  const [newTime, setNewTime] = useState<string>("");

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, string> = {
      pending: "bg-yellow-500 dark:bg-yellow-600 text-white dark:text-gray-900",
      confirmed: "bg-blue-500 dark:bg-blue-600 text-white",
      completed: "bg-green-500 dark:bg-green-600 text-white",
      cancelled: "bg-red-500 dark:bg-red-600 text-white",
      no_show: "bg-orange-600 dark:bg-orange-700 text-white",
    };
    return statusMap[status] || "bg-gray-500 dark:bg-gray-600 text-white";
  };

  const getStatusLabel = (status: string) => {
    const labelMap: Record<string, string> = {
      pending: "Pending",
      confirmed: "Confirmed",
      completed: "Completed",
      cancelled: "Cancelled",
      no_show: "No-show",
    };
    return labelMap[status] || status;
  };

  const getStatusMessage = (status: string) => {
    const messages: Record<string, string> = {
      confirmed: "Booking accepted",
      cancelled: "Booking cancelled",
      completed: "Booking completed",
      no_show: "No-show reported",
    };
    return messages[status] || `Booking status updated to ${status}`;
  };

  const handleStatusUpdate = async (bookingId: string, newStatus: string) => {
    setUpdating(bookingId);
    try {
      await onUpdateStatus(bookingId, newStatus);
      toast({
        title: "Success",
        description: getStatusMessage(newStatus),
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update booking status",
        variant: "destructive",
      });
    } finally {
      setUpdating(null);
    }
  };

  const handleReschedule = (bookingId: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (booking) {
      setSelectedBookingId(bookingId);

      // Try to parse existing date/time
      try {
        let dateStr = booking.date;
        if (dateStr.includes("T")) {
          dateStr = dateStr.split("T")[0];
        }
        const [year, month, day] = dateStr.split("-").map(Number);
        const dateObj = new Date(year, month - 1, day);
        if (!isNaN(dateObj.getTime())) {
          setNewDate(dateObj);
        } else {
            setNewDate(undefined);
        }
      } catch (e) {
        setNewDate(undefined);
      }

      setNewTime(booking.time || "");
      setRescheduleOpen(true);
    }
  };

  const confirmReschedule = async () => {
    if (!selectedBookingId || !newDate || !newTime) {
        toast({
            title: "Validation Error",
            description: "Please select both date and time",
            variant: "destructive",
        });
        return;
    }

    setUpdating(selectedBookingId);
    try {
      const response = await fetch(`/api/bookings/${selectedBookingId}/reschedule`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: format(newDate, "yyyy-MM-dd"),
          time: newTime,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
          throw new Error(data.error || "Failed to reschedule");
      }

      toast({
        title: "Success",
        description: "Booking rescheduled successfully",
      });
      setRescheduleOpen(false);
      router.refresh();
    } catch (error) {
       toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to reschedule booking",
        variant: "destructive",
      });
    } finally {
      setUpdating(null);
    }
  };

  // Generate time slots (08:00 to 22:00 every 30 mins)
  const timeSlots = Array.from({ length: 29 }, (_, i) => {
    const totalMinutes = (8 * 60) + (i * 30); // Start at 8:00 AM
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
  });

  const filteredBookings =
    filter === "all" ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        <span className="text-xs sm:text-sm font-medium text-foreground">
          Filter by status:
        </span>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-full sm:w-[180px] text-xs sm:text-sm">
            <SelectValue placeholder="All bookings" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All bookings</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="no_show">No-show</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Bookings Table */}
      <Card className="bg-card border-border overflow-hidden w-full min-w-0">
        <CardHeader className="p-3 sm:p-4 md:p-6">
          <CardTitle className="text-foreground text-base sm:text-lg md:text-xl">
            All Bookings ({filteredBookings.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <AppScrollArea orientation="horizontal" className="w-full">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-muted/50">
                  <TableHead className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                    Customer
                  </TableHead>
                  {/* PRIVACY: Contact column removed - no customer email/phone shown */}
                  <TableHead className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                    Service
                  </TableHead>
                  <TableHead className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                    Date & Time
                  </TableHead>
                  <TableHead className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                    Amount
                  </TableHead>
                  <TableHead className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                    Payment
                  </TableHead>
                  <TableHead className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                    Status
                  </TableHead>
                  <TableHead className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBookings.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center text-muted-foreground py-8 sm:py-12 text-sm"
                    >
                      No bookings found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredBookings.map((booking) => (
                    <TableRow
                      key={booking.id}
                      className="border-border hover:bg-muted/50"
                    >
                      <TableCell className="font-medium text-foreground text-xs sm:text-sm">
                        {booking.customerName}
                      </TableCell>
                      {/* PRIVACY: Customer contact info removed */}
                      <TableCell className="text-foreground text-xs sm:text-sm">
                        {booking.serviceName}
                      </TableCell>
                      <TableCell>
                        <div className="text-[10px] sm:text-xs">
                          <div className="text-foreground whitespace-nowrap">
                            {(() => {
                              try {
                                // Handle both YYYY-MM-DD strings and ISO datetime strings
                                let dateStr = booking.date;

                                // If it's a full ISO string, extract just the date part
                                if (dateStr.includes("T")) {
                                  dateStr = dateStr.split("T")[0];
                                }

                                // Parse the date (YYYY-MM-DD format)
                                const [year, month, day] = dateStr
                                  .split("-")
                                  .map(Number);
                                const dateObj = new Date(year, month - 1, day);

                                if (!isNaN(dateObj.getTime())) {
                                  return dateObj.toLocaleDateString("en-IN", {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  });
                                }
                                return dateStr;
                              } catch (e) {
                                return booking.date;
                              }
                            })()}
                          </div>
                          <div className="text-muted-foreground">
                            {booking.time}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-foreground text-xs sm:text-sm whitespace-nowrap">
                        ₹{booking.amount}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`text-[10px] sm:text-xs ${
                            booking.paymentStatus === "paid"
                              ? "bg-green-500 dark:bg-green-600 text-white"
                              : "bg-orange-500 dark:bg-orange-600 text-white dark:text-gray-900"
                          }`}
                        >
                          {booking.paymentStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`${getStatusBadge(
                            booking.status,
                          )} text-[10px] sm:text-xs`}
                        >
                          {getStatusLabel(booking.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col sm:flex-row gap-1 sm:gap-2">
                          {/* Status update buttons */}
                          {booking.status === "pending" && (
                            <>
                              <Button
                                size="sm"
                                onClick={() =>
                                  handleStatusUpdate(booking.id, "confirmed")
                                }
                                disabled={updating === booking.id}
                                className="text-xs whitespace-nowrap bg-green-600 hover:bg-green-700 text-white"
                              >
                                Accept
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReschedule(booking.id)}
                                disabled={updating === booking.id}
                                className="text-xs whitespace-nowrap"
                              >
                                Reschedule
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() =>
                                  handleStatusUpdate(booking.id, "cancelled")
                                }
                                disabled={updating === booking.id}
                                className="text-xs whitespace-nowrap"
                              >
                                Cancel
                              </Button>
                            </>
                          )}
                          {booking.status === "confirmed" && (
                            <>
                              <Button
                                size="sm"
                                onClick={() =>
                                  handleStatusUpdate(booking.id, "completed")
                                }
                                disabled={updating === booking.id}
                                className="text-xs whitespace-nowrap"
                              >
                                Complete
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleReschedule(booking.id)}
                                disabled={updating === booking.id}
                                className="text-xs whitespace-nowrap"
                              >
                                Reschedule
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleStatusUpdate(booking.id, "no_show")
                                }
                                disabled={updating === booking.id}
                                className="text-xs whitespace-nowrap border-orange-500 dark:border-orange-600 text-orange-600 dark:text-orange-400 hover:bg-orange-500 dark:hover:bg-orange-600 hover:text-white dark:hover:text-white"
                              >
                                No-show
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() =>
                                  handleStatusUpdate(booking.id, "cancelled")
                                }
                                disabled={updating === booking.id}
                                className="text-xs whitespace-nowrap"
                              >
                                Cancel
                              </Button>
                            </>
                          )}
                          {booking.status === "completed" && (
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              Completed ✓
                            </span>
                          )}
                          {booking.status === "cancelled" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleStatusUpdate(booking.id, "confirmed")
                              }
                              disabled={updating === booking.id}
                              className="text-xs whitespace-nowrap"
                            >
                              Reinstate
                            </Button>
                          )}
                          {booking.status === "no_show" && (
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              No-show
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Reschedule Dialog */}
      <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Reschedule Booking</DialogTitle>
            <DialogDescription>
              Select a new date and time for this booking. The customer will be notified.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Select Date</span>
              <div className="border rounded-md p-2 flex justify-center">
                <Calendar
                  mode="single"
                  selected={newDate}
                  onSelect={setNewDate}
                  disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                  initialFocus
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Select Time</span>
              <Select value={newTime} onValueChange={setNewTime}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a time" />
                </SelectTrigger>
                <SelectContent className="max-h-[200px]">
                  {timeSlots.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRescheduleOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmReschedule} disabled={updating === selectedBookingId}>
              {updating === selectedBookingId ? "Rescheduling..." : "Confirm Reschedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
