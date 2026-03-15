import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Refund Policy",
  description: `${BRAND.name} refund and cancellation policy. Learn about our refund process for bookings and services.`,
};

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary px-4 py-4 shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="text-primary-foreground hover:opacity-80 transition-opacity">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </Link>
          <h1 className="text-lg font-bold text-primary-foreground">Refund &amp; Cancellation Policy</h1>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-8 pb-24 space-y-8">
        <div className="bg-card rounded-xl border border-border p-6">
          <p className="text-sm text-muted-foreground mb-6">Last updated: March 1, 2026</p>

          <div className="prose prose-sm max-w-none space-y-6 text-foreground">
            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">1. Overview</h2>
              <p className="text-muted-foreground leading-relaxed">
                At {BRAND.name}, we strive to ensure a seamless booking experience. This policy outlines the terms under which refunds and cancellations are processed for services booked through our platform.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">2. Cancellation by Customer</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 pr-4 font-semibold text-foreground">Cancellation Time</th>
                      <th className="text-left py-3 font-semibold text-foreground">Refund</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border">
                      <td className="py-3 pr-4">24+ hours before appointment</td>
                      <td className="py-3">100% refund</td>
                    </tr>
                    <tr className="border-b border-border">
                      <td className="py-3 pr-4">12-24 hours before appointment</td>
                      <td className="py-3">50% refund</td>
                    </tr>
                    <tr className="border-b border-border">
                      <td className="py-3 pr-4">Less than 12 hours before appointment</td>
                      <td className="py-3">No refund</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4">No-show</td>
                      <td className="py-3">No refund</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">3. Cancellation by Vendor</h2>
              <p className="text-muted-foreground leading-relaxed">
                If a vendor cancels a confirmed booking, you will receive a 100% refund. We may also offer a discount coupon for the inconvenience caused.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">4. Service Quality Issues</h2>
              <p className="text-muted-foreground leading-relaxed">
                If you are unsatisfied with the quality of a service, you may raise a complaint within 48 hours of the appointment. Our support team will investigate and may offer a partial or full refund based on the circumstances.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">5. Refund Process</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>Refunds are processed within 5-7 business days.</li>
                <li>Refunds are credited to the original payment method.</li>
                <li>For UPI and wallet payments, refunds may be faster (1-3 business days).</li>
                <li>You will receive an email confirmation once the refund is initiated.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">6. Non-Refundable Items</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>Membership subscription fees (unless cancelled within the cooling-off period).</li>
                <li>Completed services where no complaint was raised within 48 hours.</li>
                <li>Gift cards and promotional credits.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">7. How to Request a Refund</h2>
              <p className="text-muted-foreground leading-relaxed">
                To request a refund, go to <strong>My Bookings</strong> in your account and select the relevant booking, or contact us at{" "}
                <a href={`mailto:${BRAND.supportEmail}`} className="text-primary hover:underline">{BRAND.supportEmail}</a>.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">8. Contact Us</h2>
              <p className="text-muted-foreground leading-relaxed">
                For any refund-related queries, please reach out via our{" "}
                <Link href="/contact" className="text-primary hover:underline">Contact page</Link> or email us at{" "}
                <a href={`mailto:${BRAND.supportEmail}`} className="text-primary hover:underline">{BRAND.supportEmail}</a>.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
