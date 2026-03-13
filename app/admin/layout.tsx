import type { ReactNode } from "react";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const adminVars = {
    // Restore original warm white background for admin dashboard
    ["--background" as any]: "52 71% 96%",
    ["--card" as any]: "52 71% 96%",
  } as React.CSSProperties;

  return <div style={adminVars}>{children}</div>;
}
