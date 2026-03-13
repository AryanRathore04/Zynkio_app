import type { ReactNode } from "react";

export default function VendorDashboardLayout({ children }: { children: ReactNode }) {
  const vendorVars = {
    // Restore original warm white background for vendor dashboard
    ["--background" as any]: "52 71% 96%",
    ["--card" as any]: "52 71% 96%",
  } as React.CSSProperties;

  return <div style={vendorVars}>{children}</div>;
}
