import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Read the Terms of Service for ${BRAND.name}. Understand the rules and regulations governing the use of our platform.`,
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary px-4 py-4 shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="text-primary-foreground hover:opacity-80 transition-opacity">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </Link>
          <h1 className="text-lg font-bold text-primary-foreground">Terms of Service</h1>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-8 pb-24 space-y-8">
        <div className="bg-card rounded-xl border border-border p-6">
          <p className="text-sm text-muted-foreground mb-6">Last updated: March 1, 2026</p>

          <div className="prose prose-sm max-w-none space-y-6 text-foreground">
            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">1. Acceptance of Terms</h2>
              <p className="text-muted-foreground leading-relaxed">
                By accessing or using {BRAND.name} (&quot;Platform&quot;), you agree to be bound by these Terms of Service. If you do not agree, please do not use our services. These terms apply to all users, including customers, vendors, and visitors.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">2. Description of Service</h2>
              <p className="text-muted-foreground leading-relaxed">
                {BRAND.name} is a multi-vendor marketplace that connects customers with beauty, salon, spa, and wellness service providers. We facilitate the discovery, booking, and payment for services but do not directly provide beauty or wellness services ourselves.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">3. User Accounts</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>You must provide accurate and complete information during registration.</li>
                <li>You are responsible for maintaining the confidentiality of your account credentials.</li>
                <li>You must be at least 18 years old to create an account.</li>
                <li>One person may not maintain more than one account of the same type.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">4. Booking and Payments</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>All bookings are subject to vendor availability and confirmation.</li>
                <li>Payments are processed securely through Razorpay, our payment partner.</li>
                <li>Prices displayed include applicable taxes unless stated otherwise.</li>
                <li>Cancellation and refund policies are outlined in our <Link href="/refund-policy" className="text-primary hover:underline">Refund Policy</Link>.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">5. Vendor Responsibilities</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>Vendors must provide accurate business information and service descriptions.</li>
                <li>Vendors are responsible for the quality of services provided to customers.</li>
                <li>Vendors must maintain valid licenses and certifications as required by law.</li>
                <li>Vendors agree to {BRAND.name}&apos;s commission structure and payout terms.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">6. Prohibited Conduct</h2>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>Providing false or misleading information.</li>
                <li>Engaging in fraudulent or deceptive practices.</li>
                <li>Harassing, threatening, or abusing other users.</li>
                <li>Attempting to circumvent the platform for direct transactions.</li>
                <li>Uploading malicious content or interfering with platform operations.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">7. Intellectual Property</h2>
              <p className="text-muted-foreground leading-relaxed">
                All content, logos, trademarks, and software on the Platform are the property of {BRAND.name} or its licensors. You may not copy, reproduce, or distribute any content from the Platform without prior written consent.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">8. Limitation of Liability</h2>
              <p className="text-muted-foreground leading-relaxed">
                {BRAND.name} acts as an intermediary platform. We are not liable for the quality, safety, or legality of services provided by vendors. Our liability is limited to the fees collected by the platform for the specific transaction in question.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">9. Termination</h2>
              <p className="text-muted-foreground leading-relaxed">
                We reserve the right to suspend or terminate accounts that violate these terms. Users may also delete their accounts at any time by contacting support.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">10. Governing Law</h2>
              <p className="text-muted-foreground leading-relaxed">
                These terms are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of the courts in Indore, Madhya Pradesh.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-foreground mb-3">11. Contact Us</h2>
              <p className="text-muted-foreground leading-relaxed">
                For questions about these Terms of Service, contact us at{" "}
                <a href={`mailto:${BRAND.supportEmail}`} className="text-primary hover:underline">{BRAND.supportEmail}</a>.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
