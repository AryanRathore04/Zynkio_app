import mongoose, { Schema, Document } from "mongoose";

export interface IPricingInsight extends Document {
  vendorId: string;
  
  demandAnalysis: {
    period: 'day' | 'week' | 'month';
    overallDemandLevel: 'low' | 'moderate' | 'high' | 'very_high';
    capacityUtilization: number;
    averageBookingValue: number;
    demandTrend: 'declining' | 'stable' | 'growing' | 'surging';
    peakHours: Array<{ hour: number; demandScore: number }>;
    peakDays: Array<{ day: string; demandScore: number }>;
  };
  
  suggestions: Array<{
    type: 'discount' | 'increase' | 'bundle' | 'peak_pricing' | 'promotion' | 'competitive_adjustment';
    priority: 'low' | 'medium' | 'high';
    serviceId?: string;
    serviceName?: string;
    currentPrice: number;
    suggestedPrice?: number;
    suggestedDiscount?: number;
    reason: string;
    estimatedImpact: {
      bookingProbabilityChange: number;
      revenueImpact: number;
      confidence: number;
    };
    dataPoints: string[];
    status: 'pending' | 'accepted' | 'rejected' | 'expired';
  }>;
  
  benchmarks: Array<{
    category: string;
    city: string;
    vendorPrice: number;
    marketAverage: number;
    marketMedian: number;
    percentile: number;
    competitorCount: number;
    recommendation: string;
  }>;
  
  revenueOpportunity: {
    currentMonthlyRevenue: number;
    optimizedMonthlyRevenue: number;
    potentialIncrease: number;
    confidence: number;
  };
  
  algorithmVersion: string;
  generatedAt: Date;
  expiresAt: Date;
}

const PricingInsightSchema = new Schema<IPricingInsight>(
  {
    vendorId: {
      type: String,
      required: true,
      index: true,
    },
    demandAnalysis: {
      period: { type: String, enum: ['day', 'week', 'month'], default: 'month' },
      overallDemandLevel: { type: String, enum: ['low', 'moderate', 'high', 'very_high'] },
      capacityUtilization: { type: Number, min: 0, max: 1 },
      averageBookingValue: Number,
      demandTrend: { type: String, enum: ['declining', 'stable', 'growing', 'surging'] },
      peakHours: [{ hour: Number, demandScore: Number }],
      peakDays: [{ day: String, demandScore: Number }],
    },
    suggestions: [{
      type: {
        type: String,
        enum: ['discount', 'increase', 'bundle', 'peak_pricing', 'promotion', 'competitive_adjustment'],
      },
      priority: { type: String, enum: ['low', 'medium', 'high'] },
      serviceId: String,
      serviceName: String,
      currentPrice: Number,
      suggestedPrice: Number,
      suggestedDiscount: Number,
      reason: String,
      estimatedImpact: {
        bookingProbabilityChange: Number,
        revenueImpact: Number,
        confidence: Number,
      },
      dataPoints: [String],
      status: { type: String, enum: ['pending', 'accepted', 'rejected', 'expired'], default: 'pending' },
    }],
    benchmarks: [{
      category: String,
      city: String,
      vendorPrice: Number,
      marketAverage: Number,
      marketMedian: Number,
      percentile: Number,
      competitorCount: Number,
      recommendation: String,
    }],
    revenueOpportunity: {
      currentMonthlyRevenue: Number,
      optimizedMonthlyRevenue: Number,
      potentialIncrease: Number,
      confidence: Number,
    },
    algorithmVersion: {
      type: String,
      default: '2.0.0',
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      index: { expires: 0 },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
PricingInsightSchema.index({ vendorId: 1, generatedAt: -1 });

export default mongoose.models.PricingInsight ||
  mongoose.model<IPricingInsight>("PricingInsight", PricingInsightSchema);
