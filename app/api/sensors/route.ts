import crypto from "node:crypto";
import { NextRequest, NextResponse, connection } from "next/server";
import { sendDangerAlertEmail } from "@/lib/email";
import { connectToDatabase } from "@/lib/mongodb";
import {
  DEFAULT_ENABLED_SENSORS,
  DEFAULT_NODE_THRESHOLDS,
  type EnabledSensors,
  type NodeThresholds,
} from "@/lib/thresholds";
import { AlertLogModel } from "@/models/AlertLog";
import { NodeModel } from "@/models/Node";
import { SensorReadingModel } from "@/models/SensorReading";
import { UserModel } from "@/models/User";

const DEFAULT_NODE_ID = "KITCHEN-01";
const NODE_ID_REGEX = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;
const EMAIL_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes per sensor per node

declare global {
  var emailAlertCooldowns: Map<string, number> | undefined;
}

const emailCooldownMap: Map<string, number> =
  globalThis.emailAlertCooldowns ?? new Map<string, number>();
globalThis.emailAlertCooldowns = emailCooldownMap;

interface IncomingSensorPayload {
  nodeId: string;
  gasValue: number | null;
  temperature: number | null;
  humidity: number | null;
  isWet: boolean | null;
  dustbinPct: number | null;
}

interface PendingAlertWithMeta {
  sensorKey: "gas" | "temperature" | "water" | "dustbin";
  currentReading: string;
  recommendedAction: string;
  doc: {
    nodeId: string;
    sensorName: string;
    value: number | boolean;
    message: string;
    severity: "warning" | "danger" | "critical";
    timestamp: Date;
  };
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === "number" && Number.isFinite(val);
}

function isNullish(val: unknown): val is null | undefined {
  return val === null || val === undefined;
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

  let gasValue: number | null = null;
  if (!isNullish(raw.gasValue)) {
    if (
      !isFiniteNumber(raw.gasValue) ||
      raw.gasValue < 0 ||
      raw.gasValue > 4095
    ) {
      return {
        ok: false,
        error: "gasValue must be null or a finite number between 0 and 4095.",
      };
    }
    gasValue = raw.gasValue;
  }

  let temperature: number | null = null;
  if (!isNullish(raw.temperature)) {
    if (!isFiniteNumber(raw.temperature)) {
      return {
        ok: false,
        error: "temperature must be null or a finite number (°C).",
      };
    }
    temperature = raw.temperature;
  }

  let humidity: number | null = null;
  if (!isNullish(raw.humidity)) {
    if (
      !isFiniteNumber(raw.humidity) ||
      raw.humidity < 0 ||
      raw.humidity > 100
    ) {
      return {
        ok: false,
        error: "humidity must be null or a finite number between 0 and 100.",
      };
    }
    humidity = raw.humidity;
  }

  let isWet: boolean | null = null;
  if (!isNullish(raw.isWet)) {
    if (typeof raw.isWet !== "boolean") {
      return { ok: false, error: "isWet must be null or a boolean." };
    }
    isWet = raw.isWet;
  }

  let dustbinPct: number | null = null;
  if (!isNullish(raw.dustbinPct)) {
    if (
      !isFiniteNumber(raw.dustbinPct) ||
      raw.dustbinPct < 0 ||
      raw.dustbinPct > 100
    ) {
      return {
        ok: false,
        error: "dustbinPct must be null or a finite number between 0 and 100.",
      };
    }
    dustbinPct = raw.dustbinPct;
  }

  return {
    ok: true,
    data: {
      nodeId,
      gasValue,
      temperature,
      humidity,
      isWet,
      dustbinPct,
    },
  };
}

function buildAlertsForReading(
  data: IncomingSensorPayload,
  thresholds: NodeThresholds,
  enabledSensors: EnabledSensors,
  timestamp: Date
): PendingAlertWithMeta[] {
  const alerts: PendingAlertWithMeta[] = [];

  if (
    enabledSensors.gas !== false &&
    data.gasValue !== null &&
    data.gasValue > thresholds.gasLimit
  ) {
    alerts.push({
      sensorKey: "gas",
      currentReading: `${data.gasValue} ADC (limit > ${thresholds.gasLimit})`,
      recommendedAction:
        "Turn off gas valve & ventilate the kitchen immediately.",
      doc: {
        nodeId: data.nodeId,
        sensorName: "Gas & Smoke",
        value: data.gasValue,
        message: `[${data.nodeId}] Gas/smoke level reached ${data.gasValue} ADC (limit: > ${thresholds.gasLimit})`,
        severity:
          data.gasValue > Math.min(4095, thresholds.gasLimit + 1000)
            ? "critical"
            : "danger",
        timestamp,
      },
    });
  }

  if (
    enabledSensors.climate !== false &&
    data.temperature !== null &&
    data.temperature > thresholds.tempLimit
  ) {
    alerts.push({
      sensorKey: "temperature",
      currentReading: `${data.temperature.toFixed(1)}°C (limit > ${thresholds.tempLimit}°C)`,
      recommendedAction:
        "Check exhaust hood, ovens & cooling ventilation immediately.",
      doc: {
        nodeId: data.nodeId,
        sensorName: "Temperature",
        value: data.temperature,
        message: `[${data.nodeId}] Kitchen temperature reached ${data.temperature.toFixed(1)}°C (limit: > ${thresholds.tempLimit}°C)`,
        severity:
          data.temperature > thresholds.tempLimit + 7 ? "critical" : "danger",
        timestamp,
      },
    });
  }

  if (enabledSensors.floor !== false && data.isWet === true) {
    alerts.push({
      sensorKey: "water",
      currentReading: "Wet Floor / Water Leak Detected",
      recommendedAction:
        "Place a wet floor sign & shut off nearby water supply.",
      doc: {
        nodeId: data.nodeId,
        sensorName: "Floor Moisture",
        value: true,
        message: `[${data.nodeId}] Water leak / wet floor hazard detected`,
        severity: "danger",
        timestamp,
      },
    });
  }

  if (
    enabledSensors.dustbin !== false &&
    data.dustbinPct !== null &&
    data.dustbinPct >= thresholds.dustbinLimit
  ) {
    alerts.push({
      sensorKey: "dustbin",
      currentReading: `${data.dustbinPct}% full (limit >= ${thresholds.dustbinLimit}%)`,
      recommendedAction: "Empty and replace the kitchen waste bin liner.",
      doc: {
        nodeId: data.nodeId,
        sensorName: "Smart Dustbin",
        value: data.dustbinPct,
        message: `[${data.nodeId}] Smart dustbin capacity reached ${data.dustbinPct}% (limit: >= ${thresholds.dustbinLimit}%)`,
        severity: data.dustbinPct >= 95 ? "critical" : "danger",
        timestamp,
      },
    });
  }

  return alerts;
}

async function dispatchDangerEmails(
  alerts: PendingAlertWithMeta[],
  node: { nodeId: string; name: string; ownerId: unknown },
  now: Date
): Promise<number> {
  if (alerts.length === 0) return 0;

  let toEmail = process.env.ALERT_TO_EMAIL?.trim() || "";
  if (!toEmail && node.ownerId) {
    const owner = await UserModel.findById(node.ownerId)
      .select("email")
      .lean();
    toEmail = owner?.email ?? "";
  }

  if (!toEmail) {
    return 0;
  }

  const nowMs = now.getTime();
  const emailsToSend: PendingAlertWithMeta[] = [];

  for (const alert of alerts) {
    const cooldownKey = `${node.nodeId}:${alert.sensorKey}`;
    const lastSentAt = emailCooldownMap.get(cooldownKey) ?? 0;

    if (nowMs - lastSentAt < EMAIL_COOLDOWN_MS) {
      continue;
    }

    emailCooldownMap.set(cooldownKey, nowMs);
    emailsToSend.push(alert);
  }

  if (emailsToSend.length === 0) {
    return 0;
  }

  const results = await Promise.allSettled(
    emailsToSend.map((alert) =>
      sendDangerAlertEmail({
        to: toEmail,
        nodeName: node.name,
        nodeId: node.nodeId,
        sensorType: alert.doc.sensorName,
        currentReading: alert.currentReading,
        recommendedAction: alert.recommendedAction,
        timestamp: now,
      })
    )
  );

  let sentCount = 0;
  results.forEach((result, idx) => {
    if (result.status === "fulfilled") {
      sentCount += 1;
    } else {
      const failedKey = `${node.nodeId}:${emailsToSend[idx].sensorKey}`;
      emailCooldownMap.delete(failedKey);
      console.error("Danger alert email failed:", result.reason);
    }
  });

  return sentCount;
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

    const enabledSensors: EnabledSensors = {
      gas: node.enabledSensors?.gas ?? DEFAULT_ENABLED_SENSORS.gas,
      climate: node.enabledSensors?.climate ?? DEFAULT_ENABLED_SENSORS.climate,
      floor: node.enabledSensors?.floor ?? DEFAULT_ENABLED_SENSORS.floor,
      dustbin: node.enabledSensors?.dustbin ?? DEFAULT_ENABLED_SENSORS.dustbin,
    };

    const now = new Date();
    const reading = await SensorReadingModel.create({
      ...validation.data,
      timestamp: now,
    });

    const pendingAlerts = buildAlertsForReading(
      validation.data,
      thresholds,
      enabledSensors,
      now
    );

    const [alertsCreated] = await Promise.all([
      pendingAlerts.length > 0
        ? AlertLogModel.insertMany(pendingAlerts.map((a) => a.doc))
        : Promise.resolve([]),
      NodeModel.updateOne(
        { _id: node._id },
        { $set: { lastSeen: now } }
      ),
    ]);

    const emailsSent =
      pendingAlerts.length > 0
        ? await dispatchDangerEmails(pendingAlerts, node, now)
        : 0;

    return NextResponse.json(
      {
        success: true,
        thresholds,
        reading,
        dangerDetected: alertsCreated.length > 0,
        alertsCreated,
        emailsSent,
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
