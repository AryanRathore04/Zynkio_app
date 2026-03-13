import dynamic from "next/dynamic";
import { AppSidebar } from "@/app/components/app-sidebar";
import { SiteHeader } from "@/app/components/site-header";
import { SidebarInset, SidebarProvider } from "@/app/components/ui/sidebar";
import { DashboardThemeProvider } from "@/components/DashboardThemeProvider";

// Lazy load heavy chart and table components
const ChartAreaInteractive = dynamic(
  () => import("@/app/components/chart-area-interactive").then(mod => ({ default: mod.ChartAreaInteractive })),
  { loading: () => <div className="h-64 animate-pulse bg-muted rounded-lg" /> }
);
const DataTable = dynamic(
  () => import("@/app/components/data-table").then(mod => ({ default: mod.DataTable })),
  { loading: () => <div className="h-96 animate-pulse bg-muted rounded-lg" /> }
);
const SectionCards = dynamic(
  () => import("@/app/components/section-cards").then(mod => ({ default: mod.SectionCards })),
  { loading: () => <div className="h-32 animate-pulse bg-muted rounded-lg" /> }
);

import data from "./data.json";

export default function Page() {
  return (
    <DashboardThemeProvider>
      <SidebarProvider>
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-2">
              <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
                <SectionCards />
                <div className="px-4 lg:px-6">
                  <ChartAreaInteractive />
                </div>
                <DataTable data={data} />
              </div>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </DashboardThemeProvider>
  );
}
