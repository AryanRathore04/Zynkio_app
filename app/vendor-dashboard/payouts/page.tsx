"use client";

import { Suspense } from "react";
import PayoutSettingsForm from "../components/PayoutSettings";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PayoutsPage() {
  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <div className="mb-6">
        <Link href="/vendor-dashboard">
          <Button variant="ghost" size="sm" className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
        <h1 className="text-3xl font-bold">Payout Settings</h1>
        <p className="text-muted-foreground mt-2">
          Configure your bank account to receive automatic payouts from bookings
        </p>
      </div>

      <Suspense
        fallback={
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </CardContent>
          </Card>
        }
      >
        <PayoutSettingsForm />
      </Suspense>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-2">How Payouts Work</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• 20% commission is deducted from each booking</li>
              <li>• 18% GST is charged on the commission amount</li>
              <li>• Remaining amount is your payout</li>
              <li>• Transfers happen instantly via Razorpay Route</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-2">Security & Compliance</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Bank details are encrypted</li>
              <li>• PAN required for KYC</li>
              <li>• GST optional for businesses</li>
              <li>• Compliant with RBI guidelines</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
