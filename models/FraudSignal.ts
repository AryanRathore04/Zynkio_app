import mongoose, { Schema, Document } from "mongoose";

export interface IFraudSignal extends Document {
  userId: string;
  userType: 'customer' | 'vendor';
  
  riskScore: number;          // 0–1
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
  
  signals: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    confidence: number;
    description: string;
    evidence: Record<string, any>;
    detectedAt: Date;
  }>;
  
  status: 'new' | 'under_review' | 'confirmed_fraud' | 'false_positive' | 'resolved';
  reviewedBy?: string;        // Admin userId
  reviewedAt?: Date;
  reviewNotes?: string;
  
  actionsTaken: Array<{
    action: string;
    takenBy: string;
    takenAt: Date;
    notes?: string;
  }>;
  
  algorithmVersion: string;
  detectedAt: Date;
  expiresAt: Date;
}

const FraudSignalSchema = new Schema<IFraudSignal>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    userType: {
      type: String,
      required: true,
      enum: ['customer', 'vendor'],
    },
    riskScore: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    riskLevel: {
      type: String,
      required: true,
      enum: ['low', 'moderate', 'high', 'critical'],
    },
    signals: [{
      type: {
        type: String,
        required: true,
      },
      severity: {
        type: String,
        enum: ['low', 'medium', 'high'],
        required: true,
      },
      confidence: {
        type: Number,
        min: 0,
        max: 1,
        required: true,
      },
      description: {
        type: String,
        required: true,
      },
      evidence: {
        type: Schema.Types.Mixed,
        default: {},
      },
      detectedAt: {
        type: Date,
        default: Date.now,
      },
    }],
    status: {
      type: String,
      enum: ['new', 'under_review', 'confirmed_fraud', 'false_positive', 'resolved'],
      default: 'new',
    },
    reviewedBy: String,
    reviewedAt: Date,
    reviewNotes: String,
    actionsTaken: [{
      action: { type: String, required: true },
      takenBy: { type: String, required: true },
      takenAt: { type: Date, default: Date.now },
      notes: String,
    }],
    algorithmVersion: {
      type: String,
      default: '2.0.0',
    },
    detectedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
      index: { expires: 0 },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
FraudSignalSchema.index({ userId: 1, detectedAt: -1 });
FraudSignalSchema.index({ riskLevel: 1, status: 1 });
FraudSignalSchema.index({ status: 1, detectedAt: -1 });

export default mongoose.models.FraudSignal ||
  mongoose.model<IFraudSignal>("FraudSignal", FraudSignalSchema);
