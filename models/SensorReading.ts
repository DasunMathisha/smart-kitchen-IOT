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
      required: false,
      default: null,
      min: 0,
      max: 4095,
    },
    temperature: {
      type: Number,
      required: false,
      default: null,
    },
    humidity: {
      type: Number,
      required: false,
      default: null,
      min: 0,
      max: 100,
    },
    isWet: {
      type: Boolean,
      required: false,
      default: null,
    },
    dustbinPct: {
      type: Number,
      required: false,
      default: null,
      min: 0,
      max: 100,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    versionKey: false,
  }
);

SensorReadingSchema.index({ nodeId: 1, timestamp: -1 });
SensorReadingSchema.index({ timestamp: -1 });

export type SensorReadingDocument = InferSchemaType<typeof SensorReadingSchema>;

const existingSensorModel = mongoose.models.SensorReading as
  | Model<SensorReadingDocument>
  | undefined;

if (
  existingSensorModel &&
  process.env.NODE_ENV === "development" &&
  existingSensorModel.schema.path("gasValue")?.options?.required === true
) {
  delete mongoose.models.SensorReading;
}

export const SensorReadingModel: Model<SensorReadingDocument> =
  (mongoose.models.SensorReading as
    | Model<SensorReadingDocument>
    | undefined) ??
  mongoose.model<SensorReadingDocument>("SensorReading", SensorReadingSchema);
