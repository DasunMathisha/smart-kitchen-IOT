import crypto from "node:crypto";
import { NextRequest, NextResponse, connection } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import {
  DEFAULT_NODE_THRESHOLDS,
  type NodeThresholds,
} from "@/lib/thresholds";
import { NodeModel } from "@/models/Node";
import { SensorReadingModel } from "@/models/SensorReading";
import { AlertLogModel } from "@/models/AlertLog";

const DEFAULT_NODE_ID = "KITCHEN-01";
const NODE_ID_REGEX = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;

interface IncomingSensorPayload {
  nodeId: string;
  gasValue: number;
  temperature: number;
  humidity: number;
  isWet: boolean;
  dustbinPct: number;
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === "number" && Number.isFinite(val);
}

function safeKeyEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function validatePayload(
  body: unknown
): { ok: true; data: IncomingSensorPayload } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const raw = body as Record<string, unknown>;

  let nodeId = DEFAULT_NODE_ID;
  if (raw.nodeId !== undefined && raw.nodeId !== null && raw.nodeId !== "") {
    if (typeof raw.nodeId !== "string") {
      return { ok: false, error: "nodeId must be a string." };
    }
    const normalized = raw.nodeId.trim().toUpperCase();
    if (!NODE_ID_REGEX.test(normalized)) {
      return {
        ok: false,
        error:
          "nodeId must be 2–32 characters using letters, numbers, hyphens, or underscores.",
      };
    }
    nodeId = normalized;
  }

  if (!isFiniteNumber(raw.gasValue) || raw.gasValue < 0 || raw.gasValue > 4095) {
    return {
      ok: false,
      error: "gasValue must be a finite number between 0 and 4095.",
    };
  }

  if (!isFiniteNumber(raw.temperature)) {
    return { ok: false, error: "temperature must be a finite number (°C)." };
  }

  if (!isFiniteNumber(raw.humidity) || raw.humidity < 0 || raw.humidity > 100) {
    return {
      ok: false,
      error: "humidity must be a finite number between 0 and 100.",
    };
  }

  if (typeof raw.isWet !== "boolean") {
    return { ok: false, error: "isWet must be a boolean." };
  }

  if (
    !isFiniteNumber(raw.dustbinPct) ||
    raw.dustbinPct < 0 ||
    raw.dustbinPct > 100
  ) {
    return {
      ok: false,
      error: "dustbinPct must be a finite number between 0 and 100.",
    };
  }

  return {
    ok: true,
    data: {
      nodeId,
      gasValue: raw.gasValue,
      temperature: raw.temperature,
      humidity: raw.humidity,
      isWet: raw.isWet,
      dustbinPct: raw.dustbinPct,
    },
  };
}

function buildAlertsForReading(
  data: IncomingSensorPayload,
  thresholds: NodeThresholds,
  timestamp: Date
): Array<{
  nodeId: string;
  sensorName: string;
  value: number | boolean;
  message: string;
  severity: "warning" | "danger" | "critical";
  timestamp: Date;
}> {
  const alerts: Array<{
    nodeId: string;
    sensorName: string;
    value: number | boolean;
    message: string;
    severity: "warning" | "danger" | "critical";
    timestamp: Date;
  }> = [];

  if (data.gasValue > thresholds.gasLimit) {
    alerts.push({
      nodeId: data.nodeId,
      sensorName: "Gas & Smoke",
      value: data.gasValue,
      message: `[${data.nodeId}] Gas/smoke level reached ${data.gasValue} ADC (limit: > ${thresholds.gasLimit})`,
      severity:
        data.gasValue > Math.min(4095, thresholds.gasLimit + 1000)
          ? "critical"
          : "danger",
      timestamp,
    });
  }

  if (data.temperature > thresholds.tempLimit) {
    alerts.push({
      nodeId: data.nodeId,
      sensorName: "Temperature",
      value: data.temperature,
      message: `[${data.nodeId}] Kitchen temperature reached ${data.temperature.toFixed(1)}°C (limit: > ${thresholds.tempLimit}°C)`,
      severity: data.temperature > thresholds.tempLimit + 7 ? "critical" : "danger",
      timestamp,
    });
  }

  if (data.isWet === true) {
    alerts.push({
      nodeId: data.nodeId,
      sensorName: "Floor Moisture",
      value: true,
      message: `[${data.nodeId}] Water leak / wet floor hazard detected`,
      severity: "danger",
      timestamp,
    });
  }

  if (data.dustbinPct >= thresholds.dustbinLimit) {
    alerts.push({
      nodeId: data.nodeId,
      sensorName: "Smart Dustbin",
      value: data.dustbinPct,
      message: `[${data.nodeId}] Smart dustbin capacity reached ${data.dustbinPct}% (limit: >= ${thresholds.dustbinLimit}%)`,
      severity: data.dustbinPct >= 95 ? "critical" : "danger",
      timestamp,
    });
  }

  return alerts;
}

function buildNodeFilter(rawNodeId: string | null): Record<string, unknown> {
  if (!rawNodeId || rawNodeId.trim() === "") {
    return {};
  }

  const normalized = rawNodeId.trim().toUpperCase();
  if (normalized === DEFAULT_NODE_ID) {
    return {
      $or: [{ nodeId: DEFAULT_NODE_ID }, { nodeId: { $exists: false } }],
    };
  }

  return { nodeId: normalized };
}

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const validation = validatePayload(rawBody);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const headerKey = request.headers.get("x-api-key")?.trim() ?? "";
  const bodyKey =
    typeof (rawBody as Record<string, unknown>).apiKey === "string"
      ? ((rawBody as Record<string, unknown>).apiKey as string).trim()
      : "";
  const providedApiKey = headerKey || bodyKey;

  if (!providedApiKey) {
    return NextResponse.json(
      {
        error:
          "Unauthorized: missing API key. Provide x-api-key header or apiKey in JSON body.",
      },
      { status: 401 }
    );
  }

  try {
    await connectToDatabase();

    const node = await NodeModel.findOne({
      nodeId: validation.data.nodeId,
    }).lean();

    if (!node || !node.apiKey || !safeKeyEquals(providedApiKey, node.apiKey)) {
      return NextResponse.json(
        { error: "Unauthorized: invalid nodeId or API key." },
        { status: 401 }
      );
    }

    const thresholds: NodeThresholds = {
      gasLimit:
        node.thresholds?.gasLimit ?? DEFAULT_NODE_THRESHOLDS.gasLimit,
      tempLimit:
        node.thresholds?.tempLimit ?? DEFAULT_NODE_THRESHOLDS.tempLimit,
      dustbinLimit:
        node.thresholds?.dustbinLimit ?? DEFAULT_NODE_THRESHOLDS.dustbinLimit,
    };

    const now = new Date();
    const reading = await SensorReadingModel.create({
      ...validation.data,
      timestamp: now,
    });

    const pendingAlerts = buildAlertsForReading(
      validation.data,
      thresholds,
      now
    );

    const [alertsCreated] = await Promise.all([
      pendingAlerts.length > 0
        ? AlertLogModel.insertMany(pendingAlerts)
        : Promise.resolve([]),
      NodeModel.updateOne(
        { _id: node._id },
        { $set: { lastSeen: now } }
      ),
    ]);

    return NextResponse.json(
      {
        reading,
        dangerDetected: alertsCreated.length > 0,
        alertsCreated,
        lastSeen: now.toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/sensors error:", error);
    return NextResponse.json(
      { error: "Failed to save sensor reading to MongoDB." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    await connectToDatabase();

    const nodeParam = request.nextUrl.searchParams.get("nodeId");
    const normalizedNodeId = nodeParam ? nodeParam.trim().toUpperCase() : null;
    const filter = buildNodeFilter(nodeParam);

    const [recentDesc, alerts, nodeMeta] = await Promise.all([
      SensorReadingModel.find(filter).sort({ timestamp: -1 }).limit(20).lean(),
      AlertLogModel.find(filter).sort({ timestamp: -1 }).limit(20).lean(),
      normalizedNodeId
        ? NodeModel.findOne({ nodeId: normalizedNodeId })
            .select("-apiKey")
            .lean()
        : Promise.resolve(null),
    ]);

    const latest = recentDesc[0] ?? null;
    const readings = [...recentDesc].reverse();

    return NextResponse.json(
      {
        nodeId: normalizedNodeId,
        nodeMeta,
        latest,
        readings,
        alerts,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/sensors error:", error);
    return NextResponse.json(
      { error: "Failed to fetch sensor telemetry from MongoDB." },
      { status: 500 }
    );
  }
}
