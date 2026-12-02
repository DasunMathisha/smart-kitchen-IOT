export interface SensorReading {
  _id?: string;
  nodeId?: string;
  gasValue: number; // 0 - 4095 ADC
  temperature: number; // °C
  humidity: number; // %
  isWet: boolean; // true = water leak / wet floor
  dustbinPct: number; // 0 - 100%
  createdAt?: string;
  timestamp?: string;
}

export interface AlertLogItem {
  _id?: string;
  nodeId?: string;
  sensorName: string;
  value: number | boolean | string;
  message: string;
  severity: "warning" | "danger" | "critical";
  timestamp: string;
}

export interface NodeThresholds {
  gasLimit: number;
  tempLimit: number;
  dustbinLimit: number;
}

export interface KitchenNode {
  _id: string;
  nodeId: string;
  name: string;
  location: string;
  apiKey: string;
  thresholds: NodeThresholds;
  lastSeen: string | null;
  ownerId: string;
  createdAt: string;
}

export const DEFAULT_NODE_THRESHOLDS: NodeThresholds = {
  gasLimit: 2000,
  tempLimit: 38,
  dustbinLimit: 85,
};

export const SENSOR_THRESHOLDS = {
  GAS_MAX: 4095,
  GAS_WARNING: 1500,
  GAS_DANGER: 2000,
  TEMP_DANGER: 38,
  TEMP_WARNING: 34,
  DUSTBIN_WARNING: 70,
  DUSTBIN_DANGER: 85,
} as const;

export interface HazardItem {
  id: "gas" | "temperature" | "water" | "dustbin";
  label: string;
  headline: string;
  instruction: string;
  detail: string;
}

export interface SensorEvaluation {
  isGasDanger: boolean;
  isTempDanger: boolean;
  isWetDanger: boolean;
  isDustbinDanger: boolean;
  anyDanger: boolean;
  activeHazards: HazardItem[];
}

export function evaluateSensorStatus(
  reading: SensorReading,
  thresholds: NodeThresholds = DEFAULT_NODE_THRESHOLDS
): SensorEvaluation {
  const gasLimit = thresholds.gasLimit ?? SENSOR_THRESHOLDS.GAS_DANGER;
  const tempLimit = thresholds.tempLimit ?? SENSOR_THRESHOLDS.TEMP_DANGER;
  const dustbinLimit =
    thresholds.dustbinLimit ?? SENSOR_THRESHOLDS.DUSTBIN_DANGER;

  const isGasDanger = reading.gasValue > gasLimit;
  const isTempDanger = reading.temperature > tempLimit;
  const isWetDanger = reading.isWet === true;
  const isDustbinDanger = reading.dustbinPct >= dustbinLimit;

  const activeHazards: HazardItem[] = [];

  if (isGasDanger) {
    activeHazards.push({
      id: "gas",
      label: "Gas & Smoke Leak",
      headline: "Gas Leak",
      instruction: "Turn off gas valve & ventilate immediately.",
      detail: `${reading.gasValue} ADC (> ${gasLimit})`,
    });
  }
  if (isTempDanger) {
    activeHazards.push({
      id: "temperature",
      label: "High Kitchen Heat",
      headline: "Extreme Heat",
      instruction: "Check exhaust hood, ovens & cooling ventilation.",
      detail: `${reading.temperature.toFixed(1)}°C (> ${tempLimit}°C)`,
    });
  }
  if (isWetDanger) {
    activeHazards.push({
      id: "water",
      label: "Wet Floor Leak",
      headline: "Water Leak",
      instruction: "Place a wet floor sign & shut off nearby water supply.",
      detail: "Moisture sensor triggered",
    });
  }
  if (isDustbinDanger) {
    activeHazards.push({
      id: "dustbin",
      label: "Dustbin Full",
      headline: "Full Dustbin",
      instruction: "Empty and replace the kitchen waste bin liner.",
      detail: `${reading.dustbinPct}% (>= ${dustbinLimit}%)`,
    });
  }

  return {
    isGasDanger,
    isTempDanger,
    isWetDanger,
    isDustbinDanger,
    anyDanger: activeHazards.length > 0,
    activeHazards,
  };
}

export const OFFLINE_THRESHOLD_MS = 30_000;

export function isNodeOffline(
  lastSeen: string | null | undefined,
  nowMs: number
): boolean {
  if (!lastSeen) return true;
  const ts = new Date(lastSeen).getTime();
  if (Number.isNaN(ts)) return true;
  return nowMs - ts > OFFLINE_THRESHOLD_MS;
}
