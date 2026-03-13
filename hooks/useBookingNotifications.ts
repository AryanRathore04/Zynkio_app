import { useEffect, useRef, useState } from "react";
import { toast } from "./use-toast";

interface UseBookingNotificationsOptions {
  enabled: boolean;
  vendorId?: string;
  currentBookingCount: number;
  onNewBooking?: () => void;
  pollingInterval?: number; // milliseconds
}

/**
 * Hook to poll for new bookings and show notifications
 * Implements real-time booking alerts for vendors
 */
export function useBookingNotifications({
  enabled,
  vendorId,
  currentBookingCount,
  onNewBooking,
  pollingInterval = 30000, // 30 seconds default
}: UseBookingNotificationsOptions) {
  const [newBookingCount, setNewBookingCount] = useState(0);
  const previousCountRef = useRef<number>(currentBookingCount);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize audio for notification sound
  useEffect(() => {
    // Create audio element for notification sound
    // Using a simple beep sound data URL
    if (typeof window !== "undefined") {
      audioRef.current = new Audio(
        "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBTGH0fPTgjMGHm7A7+OZSA0PVqzn77BgGgc+ltryxnMnBSh+zPLaizsIGGS57OibUBALTKXh8LJoHAU7k9nzy3osBSl6yu3aizmBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBTGH0fPTgjMGHm7A7+OZSA0PVqzn77BgGgc+ltryxnMnBSh+zPLaizsIGGS57OibUBALTKXh8LJoHAU7k9nzy3osBSl6yu3aizmBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBTGH0fPTgjMGHm7A7+OZSA0PVqzn77BgGgc+ltryxnMnBSh+zPLaizsIGGS57OibUBALTKXh8LJoHAU7k9nzy3osBSl6yu3aizkDBA==",
      );
    }

    return () => {
      if (audioRef.current) {
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!enabled || !vendorId) {
      return;
    }

    // Check for new bookings by comparing counts
    const checkForNewBookings = async () => {
      try {
        const response = await fetch(`/api/vendor/bookings`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
          },
        });

        if (!response.ok) {
          console.warn("[Booking Notifications] Failed to fetch bookings");
          return;
        }

        const bookings = await response.json();
        const currentTotal = bookings.length;
        const previousTotal = previousCountRef.current;

        // Detect new bookings
        if (currentTotal > previousTotal && previousTotal > 0) {
          const newCount = currentTotal - previousTotal;
          setNewBookingCount(newCount);

          // Show toast notification
          toast({
            title: `${newCount} New Booking${newCount > 1 ? "s" : ""}!`,
            description: `You have ${newCount} new booking request${newCount > 1 ? "s" : ""} to review.`,
            duration: 5000,
          });

          // Play notification sound
          if (audioRef.current) {
            try {
              audioRef.current.play().catch(() => {
                // Ignore autoplay errors
              });
            } catch (error) {
              // Ignore audio errors
            }
          }

          // Call callback
          if (onNewBooking) {
            onNewBooking();
          }
        }

        // Update reference
        previousCountRef.current = currentTotal;
      } catch (error) {
        console.error("[Booking Notifications] Error:", error);
      }
    };

    // Initial check after a delay (to avoid immediate false positive)
    const initialTimer = setTimeout(checkForNewBookings, 10000); // 10 seconds

    // Set up polling interval
    const pollTimer = setInterval(checkForNewBookings, pollingInterval);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(pollTimer);
    };
  }, [enabled, vendorId, pollingInterval, onNewBooking]);

  // Update ref when external count changes
  useEffect(() => {
    if (currentBookingCount > 0) {
      previousCountRef.current = currentBookingCount;
    }
  }, [currentBookingCount]);

  return {
    newBookingCount,
    clearNotifications: () => setNewBookingCount(0),
  };
}
