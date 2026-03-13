import { redirect } from "next/navigation";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Notification Settings | Zynkio",
  description: "Manage your notification preferences",
};

/**
 * Redirects to the account notification settings page which is the
 * production-ready, API-connected notification preferences UI.
 */
export default function NotificationSettingsPage() {
  redirect("/account/notifications");
}
