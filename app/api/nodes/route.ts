import crypto from "node:crypto";
import { NextRequest, NextResponse, connection } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import {
  DEFAULT_ENABLED_SENSORS,
  DEFAULT_NODE_THRESHOLDS,
} from "@/lib/thresholds";
import { NodeModel } from "@/models/Node";

const NODE_ID_REGEX = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;

async function findNextAvailableDefaultNodeId(): Promise<string> {
  for (let i = 1; i <= 99; i++) {
    const candidate = `KITCHEN-${String(i).padStart(2, "0")}`;
    const taken = await NodeModel.exists({ nodeId: candidate });
    if (!taken) {
      return candidate;
    }
  }
  return `KITCHEN-${Date.now().toString().slice(-4)}`;
}

export async function GET() {
  await connection();

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    await connectToDatabase();

    // Use .lean() so Mongoose schema defaults don't mask missing DB fields
    let rawNodes = await NodeModel.find({ ownerId: user.id })
      .sort({ createdAt: 1 })
      .lean();

    // Auto-provision a default Main Kitchen node for accounts with zero nodes
    if (rawNodes.length === 0) {
      const defaultNodeId = await findNextAvailableDefaultNodeId();
      const created = await NodeModel.create({
        nodeId: defaultNodeId,
        name: "Main Kitchen",
        location: "Primary Cooking Line",
        apiKey: crypto.randomBytes(16).toString("hex"),
        thresholds: { ...DEFAULT_NODE_THRESHOLDS },
        enabledSensors: { ...DEFAULT_ENABLED_SENSORS },
        lastSeen: null,
        ownerId: user.id,
      });
      rawNodes = [created.toObject()];
    }

    // Persist apiKey / thresholds in MongoDB for any legacy documents missing them
    const hydratedNodes = await Promise.all(
      rawNodes.map(async (node) => {
        const patch: Record<string, unknown> = {};
        let resolvedApiKey = node.apiKey;
        let resolvedThresholds = node.thresholds;
        let resolvedEnabledSensors = node.enabledSensors;

        if (!resolvedApiKey) {
          resolvedApiKey = crypto.randomBytes(16).toString("hex");
          patch.apiKey = resolvedApiKey;
        }
        if (
          !resolvedThresholds ||
          typeof resolvedThresholds.gasLimit !== "number" ||
          typeof resolvedThresholds.tempLimit !== "number" ||
          typeof resolvedThresholds.dustbinLimit !== "number"
        ) {
          resolvedThresholds = { ...DEFAULT_NODE_THRESHOLDS };
          patch.thresholds = resolvedThresholds;
        }
        if (
          !resolvedEnabledSensors ||
          typeof resolvedEnabledSensors.gas !== "boolean" ||
          typeof resolvedEnabledSensors.climate !== "boolean" ||
          typeof resolvedEnabledSensors.floor !== "boolean" ||
          typeof resolvedEnabledSensors.dustbin !== "boolean"
        ) {
          resolvedEnabledSensors = { ...DEFAULT_ENABLED_SENSORS };
          patch.enabledSensors = resolvedEnabledSensors;
        }

        if (Object.keys(patch).length > 0) {
          await NodeModel.updateOne({ _id: node._id }, { $set: patch });
        }

        return {
          ...node,
          apiKey: resolvedApiKey,
          thresholds: resolvedThresholds,
          enabledSensors: resolvedEnabledSensors,
        };
      })
    );

    return NextResponse.json(
      { nodes: hydratedNodes },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/nodes error:", error);
    return NextResponse.json(
      { error: "Failed to fetch kitchen nodes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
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
  const nodeId =
    typeof raw.nodeId === "string" ? raw.nodeId.trim().toUpperCase() : "";
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const location = typeof raw.location === "string" ? raw.location.trim() : "";

  if (!NODE_ID_REGEX.test(nodeId)) {
    return NextResponse.json(
      {
        error:
          "nodeId must be 2–32 characters using letters, numbers, hyphens, or underscores (e.g., KITCHEN-01).",
      },
      { status: 400 }
    );
  }

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: "Node name must be between 2 and 80 characters." },
      { status: 400 }
    );
  }

  if (location.length < 2 || location.length > 120) {
    return NextResponse.json(
      { error: "Location must be between 2 and 120 characters." },
      { status: 400 }
    );
  }

  try {
    await connectToDatabase();

    const existing = await NodeModel.findOne({ nodeId }).lean();
    if (existing) {
      return NextResponse.json(
        { error: `Node ID "${nodeId}" is already registered.` },
        { status: 409 }
      );
    }

    const node = await NodeModel.create({
      nodeId,
      name,
      location,
      apiKey: crypto.randomBytes(16).toString("hex"),
      thresholds: { ...DEFAULT_NODE_THRESHOLDS },
      enabledSensors: { ...DEFAULT_ENABLED_SENSORS },
      lastSeen: null,
      ownerId: user.id,
    });

    return NextResponse.json({ node }, { status: 201 });
  } catch (error) {
    console.error("POST /api/nodes error:", error);
    return NextResponse.json(
      { error: "Failed to create kitchen node." },
      { status: 500 }
    );
  }
}
