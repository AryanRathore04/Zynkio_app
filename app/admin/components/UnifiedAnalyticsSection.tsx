"use client";

import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnalyticsSection } from "./AnalyticsSection";
import { BusinessAnalyticsDashboard } from "./BusinessAnalyticsDashboard";

/**
 * Unified Analytics Section
 * Merges "Analytics" and "Business Analytics" into a single tabbed view.
 */
export function UnifiedAnalyticsSection() {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="overview">Platform Overview</TabsTrigger>
          <TabsTrigger value="business">Business & Demand</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <AnalyticsSection />
        </TabsContent>

        <TabsContent value="business" className="mt-6">
          <BusinessAnalyticsDashboard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
