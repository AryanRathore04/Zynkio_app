"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  MapPin,
  Plus,
  Home,
  Briefcase,
  MapPinned,
  Edit,
  Trash2,
} from "lucide-react";

interface Address {
  id: string;
  label: string;
  type: "home" | "work" | "other";
  street: string;
  city: string;
  state: string;
  zipCode: string;
  isDefault: boolean;
}

export default function AddressesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);

  useEffect(() => {
    // Simulate loading addresses
    setAddresses([
      {
        id: "1",
        label: "Home",
        type: "home",
        street: "123 Main Street, Apt 4B",
        city: "New York",
        state: "NY",
        zipCode: "10001",
        isDefault: true,
      },
      {
        id: "2",
        label: "Office",
        type: "work",
        street: "456 Business Ave, Suite 200",
        city: "New York",
        state: "NY",
        zipCode: "10002",
        isDefault: false,
      },
    ]);
  }, []);

  if (!user) {
    router.push("/signin" as Route);
    return null;
  }

  const getIcon = (type: string) => {
    switch (type) {
      case "home":
        return <Home className="h-5 w-5" />;
      case "work":
        return <Briefcase className="h-5 w-5" />;
      default:
        return <MapPinned className="h-5 w-5" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-secondary to-accent">
      {/* Header */}
      <header className="bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-4 shadow-md sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="p-2 hover:bg-white/20 rounded-full transition-all"
            >
              <ArrowLeft className="h-5 w-5 text-white" />
            </Button>
            <div className="flex items-center gap-2">
              <MapPin className="h-6 w-6 text-white" />
              <h1 className="text-lg font-bold text-white">Saved Addresses</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 pb-20">
        {/* Add New Address Button */}
        <Button
          onClick={() => {
            // In a real app, this would open a form or navigate to add address page
            alert("Add new address functionality coming soon!");
          }}
          className="w-full bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white mb-6"
        >
          <Plus className="h-5 w-5 mr-2" />
          Add New Address
        </Button>

        {/* Addresses List */}
        {addresses.length > 0 ? (
          <div className="space-y-4">
            {addresses.map((address) => (
              <div
                key={address.id}
                className="bg-background rounded-2xl shadow-sm hover:shadow-md transition-shadow p-6"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-rose-50 to-pink-100 rounded-xl flex items-center justify-center text-rose-600">
                      {getIcon(address.type)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold text-foreground">
                          {address.label}
                        </h3>
                        {address.isDefault && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground capitalize mt-0.5">
                        {address.type} Address
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-secondary rounded-xl p-4 mb-4">
                  <p className="text-sm text-foreground leading-relaxed">
                    {address.street}
                    <br />
                    {address.city}, {address.state} {address.zipCode}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      alert("Edit address functionality coming soon!")
                    }
                    className="flex-1 text-rose-600 border-rose-600 hover:bg-rose-50"
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (
                        confirm("Are you sure you want to delete this address?")
                      ) {
                        setAddresses(
                          addresses.filter((a) => a.id !== address.id),
                        );
                      }
                    }}
                    className="flex-1 text-red-600 border-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-background rounded-2xl shadow-sm p-12 text-center">
            <MapPin className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No Saved Addresses
            </h3>
            <p className="text-sm text-muted-foreground mb-6">
              Add your frequently used addresses for faster bookings
            </p>
            <Button
              onClick={() =>
                alert("Add new address functionality coming soon!")
              }
              className="bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Address
            </Button>
          </div>
        )}

        {/* Info Card */}
        <div className="bg-blue-50 rounded-2xl shadow-sm p-6 mt-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">
            Why Save Addresses?
          </h3>
          <ul className="space-y-2 text-sm text-blue-800">
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>Book services faster with saved addresses</span>
            </li>
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>Set a default address for quick checkouts</span>
            </li>
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>Manage multiple locations (home, office, etc.)</span>
            </li>
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>Find nearby services more accurately</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
