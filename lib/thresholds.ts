export interface SensorReading {
  _id?: string;
  nodeId?: string;
  gasValue: number; // 0 - 4095 ADC, danger if > 2000
  temperature: number; // °C, danger if > 38
  humidity: number; // %
  isWet: boolean; // true = water leak / wet floor
  dustbinPct: number; // 0 - 100%, danger if >= 85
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

export interface KitchenNode {
  _id: string;
  nodeId: string;
  name: string;
  location: string;
  ownerId: string;
  createdAt: string;
}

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

export function evaluateSensorStatus(reading: SensorReading): SensorEvaluation {
  const isGasDanger = reading.gasValue > SENSOR_THRESHOLDS.GAS_DANGER;
  const isTempDanger = reading.temperature > SENSOR_THRESHOLDS.TEMP_DANGER;
  const isWetDanger = reading.isWet === true;
  const isDustbinDanger = reading.dustbinPct >= SENSOR_THRESHOLDS.DUSTBIN_DANGER;

  const activeHazards: HazardItem[] = [];

  if (isGasDanger) {
    activeHazards.push({
      id: "gas",
      label: "Gas & Smoke Leak",
      headline: "Gas Leak",
      instruction: "Turn off gas valve & ventilate immediately.",
      detail: `${reading.gasValue} ADC (> ${SENSOR_THRESHOLDS.GAS_DANGER})`,
    });
  }
  if (isTempDanger) {
    activeHazards.push({
      id: "temperature",
      label: "High Kitchen Heat",
      headline: "Extreme Heat",
      instruction: "Check exhaust hood, ovens & cooling ventilation.",
      detail: `${reading.temperature.toFixed(1)}°C (> ${SENSOR_THRESHOLDS.TEMP_DANGER}°C)`,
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
      detail: `${reading.dustbinPct}% (>= ${SENSOR_THRESHOLDS.DUSTBIN_DANGER}%)`,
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

export const MOCK_SAFE_READING: SensorReading = {
  gasValue: 415,
  temperature: 27.6,
  humidity: 54,
  isWet: false,
  dustbinPct: 42,
  createdAt: "2026-12-01T11:25:00+05:30",
};

export const MOCK_DANGER_READING: SensorReading = {
  gasValue: 2680,
  temperature: 41.8,
  humidity: 68,
  isWet: true,
  dustbinPct: 91,
  createdAt: "2026-12-01T11:25:00+05:30",
};
