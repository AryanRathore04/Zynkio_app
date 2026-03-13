"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckCircle, AlertCircle, Loader2, TestTube } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function NotificationTestPage() {
  const [loading, setLoading] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const runDiagnostic = async () => {
    setLoading(true);
    setError(null);
    setTestResult(null);

    try {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        throw new Error("Not authenticated. Please log in first.");
      }

      console.log("🧪 Running notification system diagnostic...");

      const response = await fetch("/api/notifications/test", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Test failed with status ${response.status}`,
        );
      }

      const result = await response.json();
      console.log("✅ Diagnostic result:", result);

      if (result.success) {
        setTestResult(result.data);
        toast({
          title: "✅ Test Successful",
          description: "Notification system is working correctly!",
        });
      } else {
        throw new Error(result.error || "Test failed");
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Unknown error occurred";
      console.error("🔴 Test failed:", errorMessage);
      setError(errorMessage);
      toast({
        title: "❌ Test Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">
          Notification System Diagnostic
        </h1>
        <p className="text-muted-foreground">
          Test and verify that the notification system is working correctly
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Run System Test</CardTitle>
          <CardDescription>
            This will create a test notification and verify all components are
            working
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={runDiagnostic}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Running Diagnostic...
              </>
            ) : (
              <>
                <TestTube className="mr-2 h-4 w-4" />
                Run Diagnostic Test
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Test Failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {testResult && (
        <>
          <Alert className="mb-6 border-green-500 bg-green-50">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertTitle className="text-green-800">Test Successful!</AlertTitle>
            <AlertDescription className="text-green-700">
              {testResult.systemStatus.timestamp}
            </AlertDescription>
          </Alert>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Test Notification */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Test Notification</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <p className="text-sm font-medium">ID</p>
                  <p className="text-xs text-muted-foreground break-all">
                    {testResult.testNotification.id}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium">Title</p>
                  <p className="text-sm">{testResult.testNotification.title}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Status</p>
                  <Badge variant="secondary">
                    {testResult.testNotification.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium">Created</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(
                      testResult.testNotification.createdAt,
                    ).toLocaleString()}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* User Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your Notifications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm">Total Notifications</span>
                  <Badge>{testResult.userStats.totalNotifications}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm">Unread Notifications</span>
                  <Badge variant="destructive">
                    {testResult.userStats.unreadNotifications}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm">User ID</span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {testResult.userStats.userId.slice(0, 8)}...
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* System Status */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">System Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm">Database Connection</span>
                  <Badge
                    variant={
                      testResult.systemStatus.databaseConnected
                        ? "default"
                        : "destructive"
                    }
                  >
                    {testResult.systemStatus.databaseState}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium">Timestamp</p>
                  <p className="text-xs text-muted-foreground">
                    {testResult.systemStatus.timestamp}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Recent Notifications */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Recent Notifications</CardTitle>
              </CardHeader>
              <CardContent>
                {testResult.userStats.recentNotifications.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No notifications found
                  </p>
                ) : (
                  <div className="space-y-2">
                    {testResult.userStats.recentNotifications.map(
                      (notif: any) => (
                        <div
                          key={notif.id}
                          className="text-xs p-2 bg-muted rounded"
                        >
                          <div className="flex justify-between items-start">
                            <span className="font-medium">{notif.type}</span>
                            <Badge
                              variant={
                                notif.status === "read"
                                  ? "outline"
                                  : "secondary"
                              }
                              className="text-xs"
                            >
                              {notif.status}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mt-1">
                            {notif.title}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-lg">Next Steps</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>1. Run the diagnostic test above</p>
          <p>2. Check your notifications page to see the test notification</p>
          <p>3. Create a test booking to trigger real notifications</p>
          <p>4. Check browser console for detailed logs</p>
          <p>5. Verify notifications appear in the bell icon</p>
        </CardContent>
      </Card>
    </div>
  );
}
