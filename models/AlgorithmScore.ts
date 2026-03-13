import mongoose, { Schema, Document } from "mongoose";

export interface IAlgorithmScore extends Document {
  entityId: string;
  entityType: 'vendor' | 'customer';
  scoreType: 'ranking' | 'conversion' | 'trust' | 'composite';
  
  scores: {
    qualityScore: number;
    reliabilityScore: number;
    popularityScore: number;
    conversionScore: number;
    compositeScore: number;
  };
  
  factorBreakdown: Array<{
    name: string;
    value: number;
    weight: number;
    normalizedValue: number;
  }>;
  
  trend: 'improving' | 'stable' | 'declining';
  percentile: number;
  
  algorithmVersion: string;
  computedAt: Date;
  expiresAt: Date;
  
  metadata?: Record<string, any>;
}

const AlgorithmScoreSchema = new Schema<IAlgorithmScore>(
  {
    entityId: {
      type: String,
      required: true,
      index: true,
    },
    entityType: {
      type: String,
      required: true,
      enum: ['vendor', 'customer'],
    },
    scoreType: {
      type: String,
      required: true,
      enum: ['ranking', 'conversion', 'trust', 'composite'],
    },
    scores: {
      qualityScore: { type: Number, default: 0, min: 0, max: 1 },
      reliabilityScore: { type: Number, default: 0, min: 0, max: 1 },
      popularityScore: { type: Number, default: 0, min: 0, max: 1 },
      conversionScore: { type: Number, default: 0, min: 0, max: 1 },
      compositeScore: { type: Number, default: 0, min: 0, max: 1 },
    },
    factorBreakdown: [{
      name: { type: String, required: true },
      value: { type: Number, required: true },
      weight: { type: Number, required: true },
      normalizedValue: { type: Number, required: true },
    }],
    trend: {
      type: String,
      enum: ['improving', 'stable', 'declining'],
      default: 'stable',
    },
    percentile: {
      type: Number,
      default: 50,
      min: 0,
      max: 100,
    },
    algorithmVersion: {
      type: String,
      default: '2.0.0',
    },
    computedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      index: { expires: 0 },
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient lookup
AlgorithmScoreSchema.index({ entityId: 1, entityType: 1, scoreType: 1 }, { unique: true });
AlgorithmScoreSchema.index({ 'scores.compositeScore': -1 });
AlgorithmScoreSchema.index({ computedAt: -1 });

export default mongoose.models.AlgorithmScore ||
  mongoose.model<IAlgorithmScore>("AlgorithmScore", AlgorithmScoreSchema);
