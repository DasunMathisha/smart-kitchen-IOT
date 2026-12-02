import crypto from "node:crypto";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ThresholdsSchema = new Schema(
  {
    gasLimit: {
      type: Number,
      default: 2000,
      min: 100,
      max: 4095,
    },
    tempLimit: {
      type: Number,
      default: 38,
      min: 0,
      max: 150,
    },
    dustbinLimit: {
      type: Number,
      default: 85,
      min: 10,
      max: 100,
    },
  },
  { _id: false }
);

const EnabledSensorsSchema = new Schema(
  {
    gas: { type: Boolean, default: true },
    climate: { type: Boolean, default: true },
    floor: { type: Boolean, default: true },
    dustbin: { type: Boolean, default: true },
  },
  { _id: false }
);

const NodeSchema = new Schema(
  {
    nodeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    apiKey: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomBytes(16).toString("hex"),
    },
    thresholds: {
      type: ThresholdsSchema,
      default: () => ({
        gasLimit: 2000,
        tempLimit: 38,
        dustbinLimit: 85,
      }),
    },
    enabledSensors: {
      type: EnabledSensorsSchema,
      default: () => ({
        gas: true,
        climate: true,
        floor: true,
        dustbin: true,
      }),
    },
    lastSeen: {
      type: Date,
      default: null,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

export type NodeDocument = InferSchemaType<typeof NodeSchema>;

const existingNodeModel = mongoose.models.Node as
  | Model<NodeDocument>
  | undefined;

if (
  existingNodeModel &&
  process.env.NODE_ENV === "development" &&
  (!existingNodeModel.schema.path("apiKey") ||
    !existingNodeModel.schema.path("lastSeen") ||
    !existingNodeModel.schema.path("enabledSensors"))
) {
  delete mongoose.models.Node;
}

export const NodeModel: Model<NodeDocument> =
  (mongoose.models.Node as Model<NodeDocument> | undefined) ??
  mongoose.model<NodeDocument>("Node", NodeSchema);
