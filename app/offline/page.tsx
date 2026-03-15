"use client";

import { useEffect, useState } from "react";

export default function OfflinePage() {
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      // Auto-redirect back when connection restores
      window.location.href = "/";
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-6 text-center"
      style={{ backgroundColor: "#E1D4C3", color: "#222222" }}
    >
      {/* Brand icon */}
      <div
        className="w-20 h-20 rounded-2xl flex items-center justify-center mb-6"
        style={{ backgroundColor: "#536D50" }}
      >
        <svg viewBox="0 0 24 24" className="w-10 h-10" fill="#FCFAED">
          <path d="M17.5 6.5C15.5 4.5 12 5 12 5s-.5 3.5 1.5 5.5c1.5 1.5 4 2 5.5.5S19.5 8.5 17.5 6.5zM6.5 17.5c2-2 5.5-1.5 5.5-1.5s.5-3.5-1.5-5.5C9 9 6.5 8.5 5 10S4.5 15.5 6.5 17.5z" />
        </svg>
      </div>

      <h1
        className="text-2xl font-bold mb-3"
        style={{ fontFamily: "Poppins, system-ui, sans-serif" }}
      >
        No Internet Connection
      </h1>

      <p className="text-base mb-8 max-w-sm" style={{ color: "#555" }}>
        Please check your network and try again. Your bookings will sync
        automatically when you&apos;re back online.
      </p>

      <button
        onClick={() => window.location.reload()}
        className="px-8 py-3 rounded-full font-semibold text-sm transition-all active:scale-95"
        style={{
          backgroundColor: "#536D50",
          color: "#FCFAED",
          minHeight: "48px",
        }}
      >
        {isOnline ? "Go to Home" : "Try Again"}
      </button>
    </div>
  );
}
