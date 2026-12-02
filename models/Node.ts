import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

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

export const NodeModel: Model<NodeDocument> =
  (mongoose.models.Node as Model<NodeDocument> | undefined) ??
  mongoose.model<NodeDocument>("Node", NodeSchema);
