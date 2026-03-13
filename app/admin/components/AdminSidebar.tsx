"use client";

import * as React from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  LayoutDashboardIcon,
  CalendarIcon,
  UserCheckIcon,
  BarChartIcon,
  UsersIcon,
  SettingsIcon,
  HelpCircleIcon,
  LogOutIcon,
  BellIcon,
  PackageIcon,
  FileTextIcon,
  DollarSignIcon,
  TagIcon,
  MessageSquareIcon,
  ShieldAlertIcon,
  StoreIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/app/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AdminSidebarProps extends React.ComponentProps<typeof Sidebar> {
  activeSection: string;
  onSectionChange: (section: string) => void;
}

export function AdminSidebar({
  activeSection,
  onSectionChange,
  ...props
}: AdminSidebarProps) {
  const { user, userProfile, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = React.useState(false);
  const [pendingVendorCount, setPendingVendorCount] = React.useState<number>(0);

  // Fetch pending vendor count for badge
  React.useEffect(() => {
    const fetchPendingVendorCount = async () => {
      try {
        const token = localStorage.getItem("accessToken");
        if (!token) return;

        const response = await fetch("/api/admin/vendor-approval", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          setPendingVendorCount(data.pendingVendors?.length || 0);
        }
      } catch (error) {
        console.error("Failed to fetch pending vendor count:", error);
      }
    };

    // Fetch initially
    fetchPendingVendorCount();

    // Poll every 30 seconds for updates
    const interval = setInterval(fetchPendingVendorCount, 30000);

    return () => clearInterval(interval);
  }, []);

  const navItems = [
    {
      id: "dashboard",
      title: "Dashboard",
      icon: LayoutDashboardIcon,
    },
    {
      id: "bookings",
      title: "Bookings",
      icon: CalendarIcon,
    },
    {
      id: "vendors",
      title: "Vendor Approval",
      icon: UserCheckIcon,
    },
    {
      id: "vendor-management",
      title: "Vendor Management",
      icon: StoreIcon,
    },
    {
      id: "services",
      title: "Services",
      icon: PackageIcon,
    },
    {
      id: "coupons",
      title: "Coupons",
      icon: TagIcon,
    },
    {
      id: "analytics",
      title: "Analytics",
      icon: BarChartIcon,
    },
    {
      id: "users",
      title: "Users",
      icon: UsersIcon,
    },
    {
      id: "payouts",
      title: "Payouts",
      icon: DollarSignIcon,
    },
    {
      id: "reports",
      title: "Reports",
      icon: FileTextIcon,
    },
    {
      id: "feedback",
      title: "Feedback & Support",
      icon: MessageSquareIcon,
    },
    {
      id: "testing-access",
      title: "Testing Access",
      icon: ShieldAlertIcon,
    },
  ];

  const secondaryItems = [
    {
      id: "settings",
      title: "Settings",
      icon: SettingsIcon,
    },
    {
      id: "help",
      title: "Get Help",
      icon: HelpCircleIcon,
    },
  ];

  const handleSignOut = async () => {
    try {
      setIsSigningOut(true);
      await signOut();
      window.location.href = "/signin";
    } catch (error) {
      console.error("Error signing out:", error);
      setIsSigningOut(false);
    }
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <a href="/">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <LayoutDashboardIcon className="h-4 w-4" />
                </div>
                <span className="text-base font-semibold">
                  Zynkio Admin
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {navItems.map((item) => (
            <SidebarMenuItem key={item.id}>
              <SidebarMenuButton
                isActive={activeSection === item.id}
                onClick={() => onSectionChange(item.id)}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.title}</span>
                {item.id === "vendors" && pendingVendorCount > 0 && (
                  <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white" aria-label={`${pendingVendorCount} vendors pending approval`}>
                    {pendingVendorCount > 99 ? "99+" : pendingVendorCount}
                  </span>
                )}
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <SidebarMenu className="mt-auto">
          {secondaryItems.map((item) => (
            <SidebarMenuItem key={item.id}>
              <SidebarMenuButton
                isActive={activeSection === item.id}
                onClick={() => onSectionChange(item.id)}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
                  <Avatar className="h-6 w-6">
                    <AvatarImage
                      src={userProfile?.profileImage}
                      alt={userProfile?.firstName}
                    />
                    <AvatarFallback>
                      {userProfile?.firstName?.charAt(0).toUpperCase() || "A"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate">
                    {userProfile?.firstName || "Admin"}
                  </span>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                className="w-[--radix-popper-anchor-width]"
              >
                <DropdownMenuLabel>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">
                      {userProfile?.firstName} {userProfile?.lastName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {userProfile?.email}
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onSectionChange("settings")}>
                  <SettingsIcon className="mr-2 h-4 w-4" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                >
                  <LogOutIcon className="mr-2 h-4 w-4" />
                  {isSigningOut ? "Signing out..." : "Sign Out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
