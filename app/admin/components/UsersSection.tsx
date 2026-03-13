"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Input } from "@/components/ui/input";
import { Search, AlertCircle, User, Building } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface UserData {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  userType: "customer" | "vendor" | "admin";
  createdAt: string;
  status?: string;
  verified?: boolean;
  businessName?: string;
  vendorId?: string; // Structured ID: e.g. SAL452012001
}

export function UsersSection() {
  const { refreshToken } = useAuth();
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<
    "all" | "customer" | "vendor" | "admin"
  >("all");

  useEffect(() => {
    loadUsers();
  }, []);

  // Helper function to make authenticated requests with automatic token refresh
  const authenticatedFetch = async (url: string, options: RequestInit = {}) => {
    const token = localStorage.getItem("accessToken");

    if (!token) {
      throw new Error("No access token found. Please log in again.");
    }

    // First attempt with current token
    let response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    // If unauthorized, try refreshing the token
    if (response.status === 401) {
      console.warn("[UsersSection] Token expired, attempting to refresh...");
      try {
        await refreshToken();
        const newToken = localStorage.getItem("accessToken");

        if (!newToken) {
          throw new Error("Failed to refresh token");
        }

        // Retry the request with new token
        response = await fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            Authorization: `Bearer ${newToken}`,
            "Content-Type": "application/json",
          },
        });
      } catch (refreshError) {
        console.error("Token refresh failed:", refreshError);
        throw new Error("Session expired. Please log in again.");
      }
    }

    return response;
  };

  const loadUsers = async () => {
    try {
      const response = await authenticatedFetch("/api/admin/users");

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage =
          errorData.message ||
          `Server error: ${response.status} ${response.statusText}`;
        console.error("Failed to load users:", {
          status: response.status,
          statusText: response.statusText,
          errorData,
        });
        throw new Error(errorMessage);
      }

      const data = await response.json();
      setUsers(data.users || []);
    } catch (error) {
      console.error("Error loading users:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to load users data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.businessName?.toLowerCase() || "").includes(
        searchTerm.toLowerCase(),
      ) ||
      (user.vendorId?.toLowerCase() || "").includes(searchTerm.toLowerCase());

    const matchesType = filterType === "all" || user.userType === filterType;

    return matchesSearch && matchesType;
  });

  const getUserTypeIcon = (type: string) => {
    switch (type) {
      case "vendor":
        return <Building className="h-4 w-4" />;
      case "customer":
        return <User className="h-4 w-4" />;
      default:
        return <User className="h-4 w-4" />;
    }
  };

  const getUserTypeBadge = (type: string) => {
    const variants: Record<string, { variant: any; className: string }> = {
      customer: {
        variant: "outline",
        className: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
      },
      vendor: {
        variant: "outline",
        className: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
      },
      admin: {
        variant: "outline",
        className: "bg-red-500/10 text-red-700 dark:text-red-400",
      },
    };
    const config = variants[type] || variants.customer;
    return (
      <Badge variant={config.variant} className={config.className}>
        {type}
      </Badge>
    );
  };

  if (loading) {
    return (
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle>Users Management</CardTitle>
          <CardDescription>Loading users data...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Users Management</CardTitle>
            <CardDescription>
              Manage all users on the platform ({filteredUsers.length} total)
            </CardDescription>
          </div>
        </div>
        <div className="flex gap-4 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={filterType === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterType("all")}
            >
              All
            </Button>
            <Button
              variant={filterType === "customer" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterType("customer")}
            >
              Customers
            </Button>
            <Button
              variant={filterType === "vendor" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterType("vendor")}
            >
              Vendors
            </Button>
            <Button
              variant={filterType === "admin" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterType("admin")}
            >
              Admins
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium">No Users Found</p>
            <p className="text-sm text-muted-foreground mt-1">
              {searchTerm
                ? "Try adjusting your search terms"
                : "There are no users to display"}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Business</TableHead>
                <TableHead>Vendor ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => (
                <TableRow key={user._id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {getUserTypeIcon(user.userType)}
                      {user.firstName} {user.lastName}
                    </div>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.phone}</TableCell>
                  <TableCell>{getUserTypeBadge(user.userType)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {user.businessName || "—"}
                  </TableCell>
                  <TableCell>
                    {user.userType === "vendor" && user.vendorId ? (
                      <span className="font-mono text-xs bg-primary/10 text-primary px-2 py-1 rounded font-medium">
                        {user.vendorId}
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {user.verified ? (
                      <Badge
                        variant="outline"
                        className="bg-green-500/10 text-green-700 dark:text-green-400"
                      >
                        Verified
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-gray-500/10">
                        {user.status || "Active"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
