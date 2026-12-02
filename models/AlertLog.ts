import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const AlertLogSchema = new Schema(
  {
    nodeId: {
      type: String,
      required: true,
      default: "KITCHEN-01",
      trim: true,
      uppercase: true,
      index: true,
    },
    sensorName: {
      type: String,
      required: true,
      trim: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: ["warning", "danger", "critical"],
      default: "danger",
      required: true,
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

AlertLogSchema.index({ nodeId: 1, timestamp: -1 });
AlertLogSchema.index({ timestamp: -1 });

export type AlertLogDocument = InferSchemaType<typeof AlertLogSchema>;

export const AlertLogModel: Model<AlertLogDocument> =
  (mongoose.models.AlertLog as Model<AlertLogDocument> | undefined) ??
  mongoose.model<AlertLogDocument>("AlertLog", AlertLogSchema);
