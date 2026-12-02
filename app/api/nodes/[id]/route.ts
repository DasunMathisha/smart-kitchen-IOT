import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { NodeModel } from "@/models/Node";

function isFiniteNumber(val: unknown): val is number {
  return typeof val === "number" && Number.isFinite(val);
}

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/nodes/[id]">
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid node ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const raw = body as Record<string, unknown>;
  const updateFields: Record<string, unknown> = {};

  if (raw.name !== undefined) {
    if (
      typeof raw.name !== "string" ||
      raw.name.trim().length < 2 ||
      raw.name.trim().length > 80
    ) {
      return NextResponse.json(
        { error: "Node name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }
    updateFields.name = raw.name.trim();
  }

  if (raw.location !== undefined) {
    if (
      typeof raw.location !== "string" ||
      raw.location.trim().length < 2 ||
      raw.location.trim().length > 120
    ) {
      return NextResponse.json(
        { error: "Location must be between 2 and 120 characters." },
        { status: 400 }
      );
    }
    updateFields.location = raw.location.trim();
  }

  const thresholdsInput =
    raw.thresholds && typeof raw.thresholds === "object"
      ? (raw.thresholds as Record<string, unknown>)
      : raw;

  if (thresholdsInput.gasLimit !== undefined) {
    if (
      !isFiniteNumber(thresholdsInput.gasLimit) ||
      thresholdsInput.gasLimit < 100 ||
      thresholdsInput.gasLimit > 4095
    ) {
      return NextResponse.json(
        { error: "gasLimit must be a number between 100 and 4095." },
        { status: 400 }
      );
    }
    updateFields["thresholds.gasLimit"] = Math.round(thresholdsInput.gasLimit);
  }

  if (thresholdsInput.tempLimit !== undefined) {
    if (
      !isFiniteNumber(thresholdsInput.tempLimit) ||
      thresholdsInput.tempLimit < 0 ||
      thresholdsInput.tempLimit > 150
    ) {
      return NextResponse.json(
        { error: "tempLimit must be a number between 0 and 150°C." },
        { status: 400 }
      );
    }
    updateFields["thresholds.tempLimit"] = Number(
      thresholdsInput.tempLimit.toFixed(1)
    );
  }

  if (thresholdsInput.dustbinLimit !== undefined) {
    if (
      !isFiniteNumber(thresholdsInput.dustbinLimit) ||
      thresholdsInput.dustbinLimit < 10 ||
      thresholdsInput.dustbinLimit > 100
    ) {
      return NextResponse.json(
        { error: "dustbinLimit must be a number between 10 and 100%." },
        { status: 400 }
      );
    }
    updateFields["thresholds.dustbinLimit"] = Math.round(
      thresholdsInput.dustbinLimit
    );
  }

  if (raw.enabledSensors !== undefined) {
    if (
      !raw.enabledSensors ||
      typeof raw.enabledSensors !== "object" ||
      Array.isArray(raw.enabledSensors)
    ) {
      return NextResponse.json(
        { error: "enabledSensors must be an object." },
        { status: 400 }
      );
    }

    const es = raw.enabledSensors as Record<string, unknown>;
    const sensorKeys = ["gas", "climate", "floor", "dustbin"] as const;
    for (const key of sensorKeys) {
      if (es[key] !== undefined) {
        if (typeof es[key] !== "boolean") {
          return NextResponse.json(
            { error: `enabledSensors.${key} must be a boolean.` },
            { status: 400 }
          );
        }
        updateFields[`enabledSensors.${key}`] = es[key];
      }
    }
  }

  if (Object.keys(updateFields).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided to update." },
      { status: 400 }
    );
  }

  try {
    await connectToDatabase();

    const updated = await NodeModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      { $set: updateFields },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { error: "Kitchen node not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ node: updated }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/nodes/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update node settings." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/nodes/[id]">
) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid node ID." }, { status: 400 });
  }

  try {
    await connectToDatabase();

    const deleted = await NodeModel.findOneAndDelete({
      _id: id,
      ownerId: user.id,
    }).lean();

    if (!deleted) {
      return NextResponse.json(
        { error: "Kitchen node not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Node deleted.", deletedId: id },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/nodes/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete kitchen node." },
      { status: 500 }
    );
  }
}
