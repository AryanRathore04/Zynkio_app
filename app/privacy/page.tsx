"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Shield,
  Lock,
  Eye,
  FileText,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

export default function PrivacyPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-4 shadow-md sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="p-2 hover:bg-white/20 rounded-full transition-all"
            >
              <ArrowLeft className="h-5 w-5 text-white" />
            </Button>
            <div className="flex items-center gap-2">
              <Shield className="h-6 w-6 text-white" />
              <h1 className="text-lg font-bold text-white">Privacy & Safety</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 pb-20">
        {/* Quick Links */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center hover:shadow-md transition-shadow cursor-pointer">
            <Lock className="h-8 w-8 text-rose-600 mx-auto mb-2" />
            <h3 className="font-semibold text-gray-900 text-sm">
              Privacy Policy
            </h3>
          </div>
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center hover:shadow-md transition-shadow cursor-pointer">
            <FileText className="h-8 w-8 text-blue-600 mx-auto mb-2" />
            <h3 className="font-semibold text-gray-900 text-sm">
              Terms of Service
            </h3>
          </div>
        </div>

        {/* Privacy Highlights */}
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="h-6 w-6 text-green-600" />
            <h2 className="text-xl font-bold text-gray-900">
              Your Data is Protected
            </h2>
          </div>
          <div className="space-y-4">
            <PrivacyItem
              icon={<CheckCircle className="h-5 w-5 text-green-600" />}
              title="Encrypted Communications"
              description="All data is encrypted in transit and at rest using industry-standard protocols"
            />
            <PrivacyItem
              icon={<CheckCircle className="h-5 w-5 text-green-600" />}
              title="Secure Payments"
              description="Payments processed through Razorpay with PCI DSS compliance"
            />
            <PrivacyItem
              icon={<CheckCircle className="h-5 w-5 text-green-600" />}
              title="No Data Selling"
              description="We never sell your personal information to third parties"
            />
            <PrivacyItem
              icon={<CheckCircle className="h-5 w-5 text-green-600" />}
              title="Control Your Data"
              description="You can request data deletion or export at any time"
            />
          </div>
        </div>

        {/* What We Collect */}
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <Eye className="h-6 w-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">What We Collect</h2>
          </div>
          <div className="space-y-3 text-sm text-gray-600">
            <div className="flex items-start gap-3">
              <span className="text-rose-600 font-bold">•</span>
              <p>
                <strong className="text-gray-900">Account Information:</strong>{" "}
                Name, email, phone number, and password
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-rose-600 font-bold">•</span>
              <p>
                <strong className="text-gray-900">Booking Information:</strong>{" "}
                Service preferences, appointments, and payment details
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-rose-600 font-bold">•</span>
              <p>
                <strong className="text-gray-900">Location Data:</strong> To
                find nearby services and improve recommendations
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-rose-600 font-bold">•</span>
              <p>
                <strong className="text-gray-900">Device Information:</strong>{" "}
                Browser type, IP address, and usage patterns
              </p>
            </div>
          </div>
        </div>

        {/* How We Use Data */}
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-4">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            How We Use Your Data
          </h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-start gap-2">
              <span>✓</span>
              <span>Provide and improve our services</span>
            </li>
            <li className="flex items-start gap-2">
              <span>✓</span>
              <span>Process bookings and payments</span>
            </li>
            <li className="flex items-start gap-2">
              <span>✓</span>
              <span>Send important updates and notifications</span>
            </li>
            <li className="flex items-start gap-2">
              <span>✓</span>
              <span>Personalize your experience</span>
            </li>
            <li className="flex items-start gap-2">
              <span>✓</span>
              <span>Prevent fraud and ensure security</span>
            </li>
          </ul>
        </div>

        {/* Your Rights */}
        <div className="bg-blue-50 rounded-2xl shadow-sm p-6 mb-4">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">
            Your Privacy Rights
          </h3>
          <ul className="space-y-2 text-sm text-blue-800">
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>
                <strong>Access:</strong> Request a copy of your personal data
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>
                <strong>Correction:</strong> Update inaccurate information
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>
                <strong>Deletion:</strong> Request removal of your data
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>
                <strong>Opt-out:</strong> Unsubscribe from marketing
                communications
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span>•</span>
              <span>
                <strong>Export:</strong> Download your data in a portable format
              </span>
            </li>
          </ul>
        </div>

        {/* Contact */}
        <div className="bg-gradient-to-r from-rose-500 to-pink-600 rounded-2xl shadow-lg p-6 text-white">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="h-6 w-6" />
            <h3 className="text-lg font-bold">Questions or Concerns?</h3>
          </div>
          <p className="text-white/90 text-sm mb-4">
            If you have any questions about our privacy practices or want to
            exercise your rights, contact us:
          </p>
          <div className="space-y-2 text-sm">
            <p>Email: privacy@zynkio.com</p>
            <p>Phone: +1 (555) 123-4567</p>
          </div>
        </div>

        {/* Last Updated */}
        <p className="text-center text-xs text-gray-500 mt-6">
          Last updated: January 9, 2026
        </p>
      </div>
    </div>
  );
}

function PrivacyItem({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 pb-4 border-b border-gray-100 last:border-0 last:pb-0">
      <div className="flex-shrink-0 mt-0.5">{icon}</div>
      <div>
        <h4 className="font-semibold text-gray-900 text-sm mb-1">{title}</h4>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </div>
  );
}
