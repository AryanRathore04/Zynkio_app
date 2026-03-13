"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  HelpCircle,
  MessageCircle,
  Mail,
  Phone,
  ChevronDown,
  ChevronUp,
  Search,
  BookOpen,
  Headphones,
} from "lucide-react";
import { BottomNav } from "@/components/nav/bottom-nav";
import { useToast } from "@/hooks/use-toast";

interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export default function HelpPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);

  const faqs: FAQ[] = [
    {
      id: "1",
      question: "How do I book a service?",
      answer:
        "Browse available services, select your preferred time slot, and complete the booking. You'll receive a confirmation via email and SMS.",
      category: "Booking",
    },
    {
      id: "2",
      question: "Can I cancel or reschedule my booking?",
      answer:
        "Yes, you can cancel or reschedule up to 24 hours before your appointment. Go to 'My Bookings' and select the booking you want to modify.",
      category: "Booking",
    },
    {
      id: "3",
      question: "How do I make a payment?",
      answer:
        "We accept credit/debit cards, UPI, net banking, and digital wallets. Payment is processed securely through Razorpay.",
      category: "Payment",
    },
    {
      id: "4",
      question: "What if my payment fails?",
      answer:
        "If payment fails, the amount will be refunded to your account within 5-7 business days. You can retry the booking with a different payment method.",
      category: "Payment",
    },
    {
      id: "5",
      question: "How do I contact customer support?",
      answer:
        "You can reach us via email at support@zynkio.com or call us at +1 (555) 123-4567. Our support team is available 24/7.",
      category: "Support",
    },
    {
      id: "6",
      question: "How do I apply a coupon code?",
      answer:
        "During checkout, you'll find a field to enter your coupon code. Enter the code and click 'Apply' to see the discount reflected in your total.",
      category: "Offers",
    },
  ];

  const filteredFaqs = faqs.filter(
    (faq) =>
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-secondary to-accent">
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
              <HelpCircle className="h-6 w-6 text-white" />
              <h1 className="text-lg font-bold text-white">Help & Support</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-6 pb-20">
        {/* Search Bar */}
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search for help..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-background rounded-2xl shadow-sm border border-border focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>

        {/* Quick Contact Options */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <Button
            variant="outline"
            onClick={() => (window.location.href = "tel:+15551234567")}
            className="flex flex-col items-center gap-2 p-6 h-auto bg-background hover:bg-accent"
          >
            <Phone className="h-8 w-8 text-rose-600" />
            <span className="text-sm font-semibold">Call Us</span>
            <span className="text-xs text-muted-foreground">24/7 Support</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => (window.location.href = "mailto:support@zynkio.com")}
            className="flex flex-col items-center gap-2 p-6 h-auto bg-background hover:bg-accent"
          >
            <Mail className="h-8 w-8 text-blue-600" />
            <span className="text-sm font-semibold">Email Us</span>
            <span className="text-xs text-muted-foreground">Quick Response</span>
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast({
                title: "Coming Soon",
                description: "Live chat support will be available shortly.",
              })
            }
            className="flex flex-col items-center gap-2 p-6 h-auto bg-background hover:bg-accent"
          >
            <MessageCircle className="h-8 w-8 text-green-600" />
            <span className="text-sm font-semibold">Live Chat</span>
            <span className="text-xs text-muted-foreground">Instant Help</span>
          </Button>
        </div>

        {/* FAQs Section */}
        <div className="bg-background rounded-2xl shadow-sm p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="h-6 w-6 text-rose-600" />
            <h2 className="text-xl font-bold text-foreground">
              Frequently Asked Questions
            </h2>
          </div>

          {filteredFaqs.length > 0 ? (
            <div className="space-y-3">
              {filteredFaqs.map((faq) => (
                <div
                  key={faq.id}
                  className="border border-border rounded-xl overflow-hidden"
                >
                  <button
                    onClick={() =>
                      setExpandedFaq(expandedFaq === faq.id ? null : faq.id)
                    }
                    className="w-full flex items-center justify-between p-4 hover:bg-accent transition-colors"
                  >
                    <span className="text-left font-medium text-foreground pr-4">
                      {faq.question}
                    </span>
                    {expandedFaq === faq.id ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    )}
                  </button>
                  {expandedFaq === faq.id && (
                    <div className="px-4 pb-4 pt-2">
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {faq.answer}
                      </p>
                      <div className="mt-3">
                        <span className="inline-block text-xs bg-purple-50 text-purple-600 px-2 py-1 rounded-full font-medium">
                          {faq.category}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Search className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-muted-foreground">
                No results found for "{searchQuery}"
              </p>
            </div>
          )}
        </div>

        {/* Contact Info Card */}
        <div className="bg-gradient-to-r from-rose-500 to-pink-600 rounded-2xl shadow-lg p-6 text-white">
          <div className="flex items-center gap-3 mb-4">
            <Headphones className="h-6 w-6" />
            <h3 className="text-lg font-bold">Need More Help?</h3>
          </div>
          <p className="text-white/90 text-sm mb-4">
            Our support team is available 24/7 to assist you with any questions
            or concerns.
          </p>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4" />
              <span>+1 (555) 123-4567</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              <span>support@zynkio.com</span>
            </div>
          </div>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
