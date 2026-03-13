"use client";

/**
 * DashboardThemeProvider
 * Scopes dark theme to dashboard pages without conflicting with the global
 * next-themes ThemeProvider (which forces "light" for the rest of the site).
 *
 * Strategy: wrap children in a div.dark so Tailwind's darkMode:["class"]
 * resolver finds the .dark ancestor and applies dark: variants — no need to
 * touch document.documentElement at all.
 */
export function DashboardThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="dark">
      {children}
    </div>
  );
}
