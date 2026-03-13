"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Search,
  Download,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Eye,
  Ban,
  CheckCircle2,
  Trash2,
  Star,
  RotateCcw,
  Clock,
  Users,
  UserCheck,
  UserX,
  AlertTriangle,
  TrendingUp,
  Activity,
  Globe,
  Smartphone,
} from "lucide-react";

// ═══════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════

interface TestingUser {
  _id: string;
  email: string;
  pincode: string;
  ipAddress: string;
  deviceInfo: string;
  userAgent: string;
  isBlocked: boolean;
  isAllowed: boolean;
  blockReason: string;
  blockedAt: string | null;
  blockedBy: string;
  accessGrantedAt: string | null;
  accessExpiresAt: string | null;
  numberOfAttempts: number;
  lastAttemptAt: string | null;
  lastSuccessfulAccess: string | null;
  notes: string;
  whitelisted: boolean;
  createdAt: string;
  updatedAt: string;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

interface Analytics {
  overview: {
    totalUsers: number;
    uniqueEmails: number;
    allowedUsers: number;
    blockedUsers: number;
    pendingUsers: number;
    highAttemptUsers: number;
    conversionRate: string;
  };
  timeframe: {
    last24Hours: number;
    last7Days: number;
    last30Days: number;
  };
  topPincodes: { pincode: string; count: number }[];
  dailySignups: {
    date: string;
    count: number;
    allowed: number;
    blocked: number;
  }[];
  topIPs: { ip: string; count: number }[];
  deviceBreakdown: { device: string; count: number }[];
}

type FilterType =
  | "all"
  | "blocked"
  | "allowed"
  | "denied"
  | "high-attempts"
  | "recent"
  | "expired"
  | "whitelisted";

type TabType = "users" | "analytics";

// ═══════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════

export function TestingUsersSection() {
  const [activeTab, setActiveTab] = useState<TabType>("users");
  const [users, setUsers] = useState<TestingUser[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [page, setPage] = useState(1);
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [actionLoading, setActionLoading] = useState(false);
  const [detailUser, setDetailUser] = useState<TestingUser | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const getToken = () => localStorage.getItem("accessToken") || "";

  // ── Fetch users ──
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        filter,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
      if (search) params.set("search", search);

      const res = await fetch(`/api/admin/testing-users?${params}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        setPagination(data.pagination || null);
      }
    } catch (error) {
      console.error("Failed to fetch testing users:", error);
    } finally {
      setLoading(false);
    }
  }, [page, filter, search]);

  // ── Fetch analytics ──
  const fetchAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const res = await fetch("/api/admin/testing-users/analytics", {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (activeTab === "analytics") {
      fetchAnalytics();
    }
  }, [activeTab, fetchAnalytics]);

  // ── Clear notification after 4s ──
  useEffect(() => {
    if (notification) {
      const t = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(t);
    }
  }, [notification]);

  // ── Perform action on single user ──
  const handleSingleAction = async (
    userId: string,
    action: string,
    reason?: string
  ) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/testing-users/${userId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ action, reason }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotification({ type: "success", message: `Action '${action}' completed successfully.` });
        fetchUsers();
        if (showDetail && detailUser?._id === userId) {
          setDetailUser(data.user);
        }
      } else {
        setNotification({ type: "error", message: data.error || "Action failed" });
      }
    } catch {
      setNotification({ type: "error", message: "Network error" });
    } finally {
      setActionLoading(false);
    }
  };

  // ── Delete a single user ──
  const handleDeleteUser = async (userId: string) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/testing-users/${userId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      if (res.ok) {
        setNotification({ type: "success", message: "User deleted successfully." });
        fetchUsers();
        if (showDetail && detailUser?._id === userId) {
          setShowDetail(false);
          setDetailUser(null);
        }
      } else {
        setNotification({ type: "error", message: data.error || "Delete failed" });
      }
    } catch {
      setNotification({ type: "error", message: "Network error" });
    } finally {
      setActionLoading(false);
    }
  };

  // ── Perform bulk action ──
  const handleBulkAction = async (action: string) => {
    if (selectedUsers.size === 0) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/admin/testing-users", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          action,
          userIds: Array.from(selectedUsers),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotification({ type: "success", message: data.message });
        setSelectedUsers(new Set());
        fetchUsers();
      } else {
        setNotification({ type: "error", message: data.error || "Bulk action failed" });
      }
    } catch {
      setNotification({ type: "error", message: "Network error" });
    } finally {
      setActionLoading(false);
    }
  };

  // ── Export CSV ──
  const handleExport = async () => {
    try {
      const res = await fetch(
        `/api/admin/testing-users/export?filter=${filter}`,
        {
          headers: { Authorization: `Bearer ${getToken()}` },
        }
      );
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `testing-users-${new Date().toISOString().split("T")[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        setNotification({ type: "success", message: "Export downloaded" });
      }
    } catch {
      setNotification({ type: "error", message: "Export failed" });
    }
  };

  // ── Toggle select ──
  const toggleSelect = (id: string) => {
    setSelectedUsers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedUsers.size === users.length) {
      setSelectedUsers(new Set());
    } else {
      setSelectedUsers(new Set(users.map((u) => u._id)));
    }
  };

  // ── Search debounce ──
  const [searchInput, setSearchInput] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  // ── Status badge helper ──
  const getStatusBadge = (user: TestingUser) => {
    if (user.isBlocked) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
          <ShieldOff className="w-3 h-3" /> Blocked
        </span>
      );
    }
    if (user.whitelisted) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
          <Star className="w-3 h-3" /> Whitelisted
        </span>
      );
    }
    if (user.isAllowed) {
      if (
        user.accessExpiresAt &&
        new Date(user.accessExpiresAt) < new Date()
      ) {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">
            <Clock className="w-3 h-3" /> Expired
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
          <ShieldCheck className="w-3 h-3" /> Allowed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400">
        <Clock className="w-3 h-3" /> Pending
      </span>
    );
  };

  const formatDate = (d: string | null) => {
    if (!d) return "—";
    return new Date(d).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ═══════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════

  return (
    <div className="space-y-6">
      {/* Notification toast */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium transition-all ${
            notification.type === "success"
              ? "bg-green-600 text-white"
              : "bg-red-600 text-white"
          }`}
        >
          {notification.message}
        </div>
      )}

      {/* Tab bar */}
      <div className="flex items-center gap-1 border-b border-border">
        <button
          onClick={() => setActiveTab("users")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "users"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Users className="w-4 h-4 inline mr-1.5 -mt-0.5" />
          Users
        </button>
        <button
          onClick={() => setActiveTab("analytics")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "analytics"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Activity className="w-4 h-4 inline mr-1.5 -mt-0.5" />
          Analytics
        </button>
      </div>

      {activeTab === "users" && (
        <>
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            {/* Search */}
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by email..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {/* Actions row */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Filter */}
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value as FilterType);
                  setPage(1);
                }}
                className="px-3 py-2 text-sm border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">All Users</option>
                <option value="allowed">Allowed</option>
                <option value="blocked">Blocked</option>
                <option value="denied">Pending</option>
                <option value="high-attempts">High Attempts (5+)</option>
                <option value="recent">Last 24h</option>
                <option value="expired">Expired</option>
                <option value="whitelisted">Whitelisted</option>
              </select>

              <button
                onClick={() => fetchUsers()}
                className="p-2 border border-input rounded-lg hover:bg-accent transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              <button
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-input rounded-lg hover:bg-accent transition-colors"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Bulk actions (when selected) */}
          {selectedUsers.size > 0 && (
            <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-4 py-2">
              <span className="text-sm font-medium">
                {selectedUsers.size} selected
              </span>
              <div className="flex gap-1 ml-auto">
                <button
                  onClick={() => handleBulkAction("block")}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                >
                  <Ban className="w-3 h-3" /> Block
                </button>
                <button
                  onClick={() => handleBulkAction("unblock")}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3 h-3" /> Unblock
                </button>
                <button
                  onClick={() => handleBulkAction("allow")}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  <ShieldCheck className="w-3 h-3" /> Allow
                </button>
                <button
                  onClick={() => handleBulkAction("whitelist")}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-md hover:bg-amber-700 disabled:opacity-50"
                >
                  <Star className="w-3 h-3" /> Whitelist
                </button>
                <button
                  onClick={() => {
                    if (
                      confirm(
                        `Delete ${selectedUsers.size} user(s)? This cannot be undone.`
                      )
                    ) {
                      handleBulkAction("delete");
                    }
                  }}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-gray-800 text-white rounded-md hover:bg-gray-900 disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          )}

          {/* Users Table */}
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="w-10 px-3 py-3 text-left">
                      <input
                        type="checkbox"
                        checked={
                          users.length > 0 &&
                          selectedUsers.size === users.length
                        }
                        onChange={toggleSelectAll}
                        className="rounded border-input"
                      />
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      Email
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      Status
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      IP Address
                    </th>
                    <th className="px-3 py-3 text-center font-medium text-muted-foreground">
                      Attempts
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      Device
                    </th>
                    <th className="px-3 py-3 text-left font-medium text-muted-foreground">
                      Created
                    </th>
                    <th className="px-3 py-3 text-right font-medium text-muted-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12">
                        <div className="text-muted-foreground">
                          Loading testing users...
                        </div>
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12">
                        <div className="text-muted-foreground">
                          No testing users found
                        </div>
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr
                        key={u._id}
                        className={`hover:bg-muted/30 transition-colors ${
                          u.isBlocked ? "bg-red-50/30 dark:bg-red-950/10" : ""
                        }`}
                      >
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={selectedUsers.has(u._id)}
                            onChange={() => toggleSelect(u._id)}
                            className="rounded border-input"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-foreground">
                            {u.email}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            PIN: {u.pincode}
                          </div>
                        </td>
                        <td className="px-3 py-3">{getStatusBadge(u)}</td>
                        <td className="px-3 py-3 text-muted-foreground font-mono text-xs">
                          {u.ipAddress || "—"}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                              u.numberOfAttempts >= 10
                                ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                                : u.numberOfAttempts >= 5
                                  ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                                  : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                            }`}
                          >
                            {u.numberOfAttempts}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs text-muted-foreground max-w-[120px] truncate">
                          {u.deviceInfo || "—"}
                        </td>
                        <td className="px-3 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <UserActions
                            user={u}
                            onAction={handleSingleAction}
                            onDelete={handleDeleteUser}
                            onViewDetail={() => {
                              setDetailUser(u);
                              setShowDetail(true);
                            }}
                            loading={actionLoading}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/30">
                <div className="text-sm text-muted-foreground">
                  Showing {(pagination.page - 1) * pagination.limit + 1}–
                  {Math.min(
                    pagination.page * pagination.limit,
                    pagination.total
                  )}{" "}
                  of {pagination.total}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={!pagination.hasPrev}
                    className="p-1.5 border border-input rounded hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1 text-sm">
                    {pagination.page} / {pagination.totalPages}
                  </span>
                  <button
                    onClick={() =>
                      setPage((p) =>
                        Math.min(pagination.totalPages, p + 1)
                      )
                    }
                    disabled={!pagination.hasNext}
                    className="p-1.5 border border-input rounded hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "analytics" && (
        <AnalyticsTab
          analytics={analytics}
          loading={analyticsLoading}
          onRefresh={fetchAnalytics}
        />
      )}

      {/* User detail side panel */}
      {showDetail && detailUser && (
        <UserDetailPanel
          user={detailUser}
          onClose={() => {
            setShowDetail(false);
            setDetailUser(null);
          }}
          onAction={handleSingleAction}
          actionLoading={actionLoading}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════
// Sub-components
// ═══════════════════════════════════════════════

function UserActions({
  user,
  onAction,
  onDelete,
  onViewDetail,
  loading,
}: {
  user: TestingUser;
  onAction: (id: string, action: string, reason?: string) => void;
  onDelete: (id: string) => void;
  onViewDetail: () => void;
  loading: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="p-1.5 rounded hover:bg-accent transition-colors"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-8 z-50 w-48 bg-popover border border-border rounded-lg shadow-lg py-1">
            <button
              onClick={() => {
                onViewDetail();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
            >
              <Eye className="w-3.5 h-3.5" /> View Details
            </button>

            {user.isBlocked ? (
              <button
                onClick={() => {
                  onAction(user._id, "unblock");
                  setOpen(false);
                }}
                disabled={loading}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent text-green-600"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Unblock
              </button>
            ) : (
              <button
                onClick={() => {
                  const reason = prompt("Block reason (optional):");
                  onAction(user._id, "block", reason || undefined);
                  setOpen(false);
                }}
                disabled={loading}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent text-red-600"
              >
                <Ban className="w-3.5 h-3.5" /> Block
              </button>
            )}

            {!user.isAllowed && !user.isBlocked && (
              <button
                onClick={() => {
                  onAction(user._id, "allow");
                  setOpen(false);
                }}
                disabled={loading}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent text-blue-600"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Allow Access
              </button>
            )}

            {user.isAllowed && !user.whitelisted && (
              <button
                onClick={() => {
                  onAction(user._id, "extend");
                  setOpen(false);
                }}
                disabled={loading}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
              >
                <Clock className="w-3.5 h-3.5" /> Extend 7 Days
              </button>
            )}

            {!user.whitelisted && (
              <button
                onClick={() => {
                  onAction(user._id, "whitelist");
                  setOpen(false);
                }}
                disabled={loading}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent text-amber-600"
              >
                <Star className="w-3.5 h-3.5" /> Whitelist
              </button>
            )}

            <button
              onClick={() => {
                onAction(user._id, "reset-attempts");
                setOpen(false);
              }}
              disabled={loading}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Attempts
            </button>

            <div className="border-t border-border my-1" />

            <button
              onClick={() => {
                if (confirm("Delete this user permanently? This cannot be undone.")) {
                  onDelete(user._id);
                  setOpen(false);
                }
              }}
              disabled={loading}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent text-red-600"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function UserDetailPanel({
  user,
  onClose,
  onAction,
  actionLoading,
}: {
  user: TestingUser;
  onClose: () => void;
  onAction: (id: string, action: string, reason?: string) => void;
  actionLoading: boolean;
}) {
  const formatDate = (d: string | null) => {
    if (!d) return "—";
    return new Date(d).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/30 z-40"
        onClick={onClose}
      />
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-background border-l border-border z-50 overflow-y-auto shadow-2xl">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold">User Details</h3>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-accent"
            >
              ✕
            </button>
          </div>

          {/* Email & Status */}
          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wide">
                Email
              </label>
              <p className="font-medium mt-1">{user.email}</p>
            </div>

            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wide">
                Pincode Used
              </label>
              <p className="font-mono mt-1">{user.pincode}</p>
            </div>

            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wide">
                Status
              </label>
              <div className="mt-1">
                {user.isBlocked ? (
                  <span className="text-red-600 font-medium">
                    Blocked
                    {user.blockReason && ` — ${user.blockReason}`}
                  </span>
                ) : user.whitelisted ? (
                  <span className="text-amber-600 font-medium">
                    Whitelisted
                  </span>
                ) : user.isAllowed ? (
                  <span className="text-green-600 font-medium">
                    Allowed
                  </span>
                ) : (
                  <span className="text-gray-500 font-medium">Pending</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  IP Address
                </label>
                <p className="font-mono text-sm mt-1">
                  {user.ipAddress || "—"}
                </p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  Device
                </label>
                <p className="text-sm mt-1">{user.deviceInfo || "—"}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  Total Attempts
                </label>
                <p className="text-lg font-bold mt-1">
                  {user.numberOfAttempts}
                </p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  Last Attempt
                </label>
                <p className="text-sm mt-1">
                  {formatDate(user.lastAttemptAt)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  Access Granted
                </label>
                <p className="text-sm mt-1">
                  {formatDate(user.accessGrantedAt)}
                </p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  Access Expires
                </label>
                <p className="text-sm mt-1">
                  {user.whitelisted
                    ? "Never (whitelisted)"
                    : formatDate(user.accessExpiresAt)}
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wide">
                Last Successful Access
              </label>
              <p className="text-sm mt-1">
                {formatDate(user.lastSuccessfulAccess)}
              </p>
            </div>

            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wide">
                Created
              </label>
              <p className="text-sm mt-1">{formatDate(user.createdAt)}</p>
            </div>

            {user.notes && (
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  Admin Notes
                </label>
                <p className="text-sm mt-1 bg-muted/50 rounded p-2">
                  {user.notes}
                </p>
              </div>
            )}

            {user.userAgent && (
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wide">
                  User Agent
                </label>
                <p className="text-xs font-mono mt-1 bg-muted/50 rounded p-2 break-all">
                  {user.userAgent}
                </p>
              </div>
            )}

            {/* Quick actions */}
            <div className="border-t border-border pt-4 mt-6 space-y-2">
              <h4 className="text-sm font-medium mb-3">Quick Actions</h4>

              <div className="grid grid-cols-2 gap-2">
                {user.isBlocked ? (
                  <button
                    onClick={() => onAction(user._id, "unblock")}
                    disabled={actionLoading}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" /> Unblock
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      const reason = prompt("Block reason:");
                      onAction(user._id, "block", reason || undefined);
                    }}
                    disabled={actionLoading}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                  >
                    <Ban className="w-4 h-4" /> Block
                  </button>
                )}

                <button
                  onClick={() => onAction(user._id, "extend")}
                  disabled={actionLoading}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium border border-input rounded-lg hover:bg-accent disabled:opacity-50"
                >
                  <Clock className="w-4 h-4" /> Extend 7d
                </button>

                <button
                  onClick={() => onAction(user._id, "whitelist")}
                  disabled={actionLoading}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50"
                >
                  <Star className="w-4 h-4" /> Whitelist
                </button>

                <button
                  onClick={() => onAction(user._id, "reset-attempts")}
                  disabled={actionLoading}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium border border-input rounded-lg hover:bg-accent disabled:opacity-50"
                >
                  <RotateCcw className="w-4 h-4" /> Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════
// Analytics Tab
// ═══════════════════════════════════════════════

function AnalyticsTab({
  analytics,
  loading,
  onRefresh,
}: {
  analytics: Analytics | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  if (loading) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Loading analytics...
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Failed to load analytics.{" "}
        <button onClick={onRefresh} className="underline">
          Retry
        </button>
      </div>
    );
  }

  const { overview, timeframe, topPincodes, dailySignups, topIPs, deviceBreakdown } =
    analytics;

  return (
    <div className="space-y-6">
      {/* Refresh */}
      <div className="flex justify-end">
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-input rounded-lg hover:bg-accent"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Overview cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Users className="w-5 h-5" />}
          label="Total Users"
          value={overview.totalUsers}
          color="blue"
        />
        <StatCard
          icon={<UserCheck className="w-5 h-5" />}
          label="Allowed"
          value={overview.allowedUsers}
          color="green"
        />
        <StatCard
          icon={<UserX className="w-5 h-5" />}
          label="Blocked"
          value={overview.blockedUsers}
          color="red"
        />
        <StatCard
          icon={<Clock className="w-5 h-5" />}
          label="Pending"
          value={overview.pendingUsers}
          color="gray"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label="High Attempts"
          value={overview.highAttemptUsers}
          color="amber"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          label="Conversion"
          value={overview.conversionRate}
          color="purple"
        />
        <StatCard
          icon={<Activity className="w-5 h-5" />}
          label="Last 24h"
          value={timeframe.last24Hours}
          color="cyan"
        />
        <StatCard
          icon={<Activity className="w-5 h-5" />}
          label="Last 7 Days"
          value={timeframe.last7Days}
          color="indigo"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily signups chart (simple bar chart) */}
        <div className="border border-border rounded-lg p-4">
          <h3 className="text-sm font-medium mb-4">
            Daily Signups (Last 30 Days)
          </h3>
          {dailySignups.length === 0 ? (
            <p className="text-sm text-muted-foreground">No data yet</p>
          ) : (
            <div className="space-y-2">
              {dailySignups.slice(-14).map((d) => {
                const maxCount = Math.max(
                  ...dailySignups.map((s) => s.count),
                  1
                );
                const pct = (d.count / maxCount) * 100;
                return (
                  <div key={d.date} className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground w-20 shrink-0">
                      {new Date(d.date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                      })}
                    </span>
                    <div className="flex-1 h-5 bg-muted/50 rounded overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium w-8 text-right">
                      {d.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Pincodes */}
        <div className="border border-border rounded-lg p-4">
          <h3 className="text-sm font-medium mb-4">Most Common Pincodes</h3>
          {topPincodes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No data yet</p>
          ) : (
            <div className="space-y-2">
              {topPincodes.map((p, i) => (
                <div
                  key={p.pincode}
                  className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/30"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground w-5">
                      {i + 1}.
                    </span>
                    <span className="font-mono text-sm">{p.pincode}</span>
                  </div>
                  <span className="text-sm font-medium">{p.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom row: IPs + Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-border rounded-lg p-4">
          <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
            <Globe className="w-4 h-4" /> Top IP Addresses
          </h3>
          {topIPs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No data yet</p>
          ) : (
            <div className="space-y-1.5">
              {topIPs.map((ip) => (
                <div
                  key={ip.ip}
                  className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/30"
                >
                  <span className="font-mono text-xs">{ip.ip}</span>
                  <span className="text-sm font-medium">{ip.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-border rounded-lg p-4">
          <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
            <Smartphone className="w-4 h-4" /> Device Breakdown
          </h3>
          {deviceBreakdown.length === 0 ? (
            <p className="text-sm text-muted-foreground">No data yet</p>
          ) : (
            <div className="space-y-1.5">
              {deviceBreakdown.map((d) => (
                <div
                  key={d.device}
                  className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/30"
                >
                  <span className="text-sm">{d.device}</span>
                  <span className="text-sm font-medium">{d.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  color: string;
}) {
  const colorClasses: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400",
    green:
      "bg-green-50 text-green-600 dark:bg-green-950/30 dark:text-green-400",
    red: "bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400",
    gray: "bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
    amber:
      "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400",
    purple:
      "bg-purple-50 text-purple-600 dark:bg-purple-950/30 dark:text-purple-400",
    cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/30 dark:text-cyan-400",
    indigo:
      "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400",
  };

  return (
    <div className="border border-border rounded-lg p-4">
      <div className="flex items-center gap-3 mb-2">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center ${colorClasses[color] || colorClasses.gray}`}
        >
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}
