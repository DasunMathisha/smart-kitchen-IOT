import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const SensorReadingSchema = new Schema(
  {
    nodeId: {
      type: String,
      required: true,
      default: "KITCHEN-01",
      trim: true,
      uppercase: true,
      index: true,
    },
    gasValue: {
      type: Number,
      required: true,
      min: 0,
      max: 4095,
    },
    temperature: {
      type: Number,
      required: true,
    },
    humidity: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    isWet: {
      type: Boolean,
      required: true,
    },
    dustbinPct: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

SensorReadingSchema.index({ nodeId: 1, timestamp: -1 });

SensorReadingSchema.index({ timestamp: -1 }, { expireAfterSeconds: 172800 });
export type SensorReadingDocument = InferSchemaType<typeof SensorReadingSchema>;

export const SensorReadingModel: Model<SensorReadingDocument> =
  (mongoose.models.SensorReading as Model<SensorReadingDocument> | undefined) ??
  mongoose.model<SensorReadingDocument>("SensorReading", SensorReadingSchema);
