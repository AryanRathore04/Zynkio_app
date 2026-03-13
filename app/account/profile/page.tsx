"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Edit3,
  Shield,
  Star,
  Clock,
} from "lucide-react";

export default function ProfilePage() {
  const { user, userProfile } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [profileData, setProfileData] = useState<any>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) {
        router.push("/signin" as Route);
        return;
      }

      try {
        const token = localStorage.getItem("accessToken");
        if (!token) {
          router.push("/signin" as Route);
          return;
        }

        const response = await fetch("/api/user/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setProfileData(data.user);
        }
      } catch (err) {
        console.error("Error fetching profile:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [user, router]);

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-secondary to-accent">
      {/* Header */}
      <header className="bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-4 shadow-md sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.back()}
                className="p-2 hover:bg-white/20 rounded-full transition-all"
              >
                <ArrowLeft className="h-5 w-5 text-white" />
              </Button>
              <h1 className="text-lg font-bold text-white">
                Personal Information
              </h1>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/account/edit" as Route)}
              className="p-2 hover:bg-white/20 rounded-full transition-all"
            >
              <Edit3 className="h-5 w-5 text-white" />
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 pb-20">
        {/* Profile Card */}
        <div className="bg-background rounded-2xl shadow-lg overflow-hidden mb-4">
          <div className="relative">
            <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-r from-rose-400 to-pink-500"></div>
            <div className="relative px-6 pt-14 pb-6">
              <div className="flex flex-col items-center">
                <div className="w-24 h-24 bg-background rounded-full flex items-center justify-center shadow-lg ring-4 ring-white mb-4">
                  {profileData?.profileImage ? (
                    <img
                      src={profileData.profileImage}
                      alt="Profile"
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-rose-400 to-pink-600 flex items-center justify-center">
                      <User className="h-12 w-12 text-white" />
                    </div>
                  )}
                </div>
                <h2 className="text-2xl font-bold text-foreground">
                  {profileData?.firstName} {profileData?.lastName}
                </h2>
                {profileData?.verified && (
                  <div className="flex items-center gap-1 mt-2 bg-green-50 px-3 py-1 rounded-full">
                    <Shield className="h-4 w-4 text-green-600" />
                    <span className="text-sm text-green-600 font-medium">
                      Verified Account
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Basic Information */}
        <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
          <h3 className="text-lg font-semibold text-foreground mb-4">
            Basic Information
          </h3>
          <div className="space-y-4">
            <InfoItem
              icon={<Mail className="h-5 w-5 text-rose-600" />}
              label="Email"
              value={profileData?.email || "Not provided"}
            />
            <InfoItem
              icon={<Phone className="h-5 w-5 text-blue-600" />}
              label="Phone"
              value={profileData?.phone || "Not provided"}
            />
            <InfoItem
              icon={<Calendar className="h-5 w-5 text-green-600" />}
              label="Member Since"
              value={
                profileData?.createdAt
                  ? new Date(profileData.createdAt).toLocaleDateString()
                  : "N/A"
              }
            />
            <InfoItem
              icon={<Clock className="h-5 w-5 text-purple-600" />}
              label="Account Type"
              value={
                profileData?.userType
                  ? profileData.userType.charAt(0).toUpperCase() +
                    profileData.userType.slice(1)
                  : "N/A"
              }
            />
          </div>
        </div>

        {/* Stats */}
        {profileData && (
          <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Activity Stats
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-4 text-center">
                <div className="text-3xl font-bold text-blue-700">
                  {profileData.totalBookings || 0}
                </div>
                <div className="text-xs text-blue-600 font-medium mt-1">
                  Total Bookings
                </div>
              </div>
              <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-4 text-center">
                <div className="text-3xl font-bold text-amber-700 flex items-center justify-center gap-1">
                  <Star className="h-6 w-6 fill-current" />
                  {profileData.rating?.toFixed(1) || "0.0"}
                </div>
                <div className="text-xs text-amber-600 font-medium mt-1">
                  Average Rating
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Vendor Information */}
        {profileData?.userType === "vendor" && profileData?.businessName && (
          <div className="bg-background rounded-2xl shadow-sm p-6 mb-4">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Business Information
            </h3>
            <div className="space-y-4">
              <InfoItem
                icon={<User className="h-5 w-5 text-rose-600" />}
                label="Business Name"
                value={profileData.businessName}
              />
              {profileData.businessType && (
                <InfoItem
                  icon={<MapPin className="h-5 w-5 text-green-600" />}
                  label="Business Type"
                  value={profileData.businessType}
                />
              )}
              {profileData.businessAddress && (
                <InfoItem
                  icon={<MapPin className="h-5 w-5 text-blue-600" />}
                  label="Business Address"
                  value={`${profileData.businessAddress.city}, ${profileData.businessAddress.state}`}
                />
              )}
            </div>
          </div>
        )}

        {/* About */}
        {profileData?.description && (
          <div className="bg-background rounded-2xl shadow-sm p-6">
            <h3 className="text-lg font-semibold text-foreground mb-3">About</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {profileData.description}
            </p>
          </div>
        )}

        {/* Edit Button */}
        <div className="mt-6">
          <Button
            onClick={() => router.push("/account/edit" as Route)}
            className="w-full bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white"
          >
            <Edit3 className="h-4 w-4 mr-2" />
            Edit Profile
          </Button>
        </div>
      </div>
    </div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 pb-4 border-b border-border last:border-0 last:pb-0">
      <div className="flex-shrink-0 mt-0.5">{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-muted-foreground mb-1">{label}</div>
        <div className="text-sm font-medium text-foreground break-words">
          {value}
        </div>
      </div>
    </div>
  );
}
