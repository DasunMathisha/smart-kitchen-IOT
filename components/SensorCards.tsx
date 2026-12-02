"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Flame,
  Thermometer,
  Trash2,
  Waves,
  Wind,
} from "lucide-react";
import {
  DEFAULT_NODE_THRESHOLDS,
  SENSOR_THRESHOLDS,
  type NodeThresholds,
  type SensorEvaluation,
  type SensorReading,
} from "@/lib/thresholds";

interface SensorCardsProps {
  reading: SensorReading;
  evaluation: SensorEvaluation;
  thresholds?: NodeThresholds;
  isOffline?: boolean;
}

type CardBadgeLevel = "normal" | "warning" | "danger" | "offline" | "disconnected";

function StatusBadge({ level }: { level: CardBadgeLevel }) {
  if (level === "disconnected") {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
        Disconnected
      </span>
    );
  }
  if (level === "offline") {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
        Stale
      </span>
    );
  }
  if (level === "danger") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/50 bg-rose-500/20 px-2.5 py-0.5 text-xs font-semibold text-rose-200 animate-pulse">
        <AlertTriangle className="h-3 w-3" />
        Danger
      </span>
    );
  }
  if (level === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
      Normal
    </span>
  );
}

export function SensorCards({
  reading,
  evaluation,
  thresholds = DEFAULT_NODE_THRESHOLDS,
  isOffline = false,
}: SensorCardsProps) {
  const gasWarning = Math.round(thresholds.gasLimit * 0.75);
  const tempWarning = thresholds.tempLimit - 4;
  const dustbinWarning = Math.max(50, thresholds.dustbinLimit - 15);

  // 1. Air Quality (Gas & Smoke)
  const gasLevel: CardBadgeLevel = isOffline
    ? "offline"
    : evaluation.isGasDanger
    ? "danger"
    : reading.gasValue >= gasWarning
    ? "warning"
    : "normal";

  const gasHeadline = evaluation.isGasDanger
    ? "Gas Leak Detected!"
    : reading.gasValue >= gasWarning
    ? "Smoke / Fumes Rising"
    : "Air is Clean";

  const gasPct = Math.min(
    100,
    Math.max(0, Math.round((reading.gasValue / SENSOR_THRESHOLDS.GAS_MAX) * 100))
  );
  const gasBarColor = isOffline
    ? "bg-slate-600"
    : gasLevel === "danger"
    ? "bg-rose-500"
    : gasLevel === "warning"
    ? "bg-amber-400"
    : "bg-emerald-500";

  // 2. Room Temperature & Humidity
  const isTempDisconnected =
    reading.temperature === 0 && reading.humidity === 0;

  const tempLevel: CardBadgeLevel = isTempDisconnected
    ? "disconnected"
    : isOffline
    ? "offline"
    : evaluation.isTempDanger
    ? "danger"
    : reading.temperature >= tempWarning
    ? "warning"
    : "normal";

  const tempFormatted = `${reading.temperature.toFixed(1)}°C`;
  const tempHeadline = isTempDisconnected
    ? "Sensor Not Connected"
    : evaluation.isTempDanger
    ? `Room Temp: ${tempFormatted} — Too Hot!`
    : reading.temperature >= tempWarning
    ? `Room Temp: ${tempFormatted} — Warm`
    : `Room Temp: ${tempFormatted} — Comfortable`;

  // 3. Floor Safety
  const floorLevel: CardBadgeLevel = isOffline
    ? "offline"
    : evaluation.isWetDanger
    ? "danger"
    : "normal";

  // 4. Smart Dustbin
  const dustbinClamped = Math.min(
    100,
    Math.max(0, Math.round(reading.dustbinPct))
  );
  const dustbinLevel: CardBadgeLevel = isOffline
    ? "offline"
    : evaluation.isDustbinDanger
    ? "danger"
    : dustbinClamped >= dustbinWarning
    ? "warning"
    : "normal";

  const dustbinHeadline = evaluation.isDustbinDanger
    ? `Dustbin ${dustbinClamped}% Full — Empty Now`
    : dustbinClamped >= dustbinWarning
    ? `Dustbin ${dustbinClamped}% Full — Almost Full`
    : `Dustbin ${dustbinClamped}% Full`;

  const dustbinBarColor = isOffline
    ? "bg-slate-600"
    : dustbinLevel === "danger"
    ? "bg-rose-500"
    : dustbinLevel === "warning"
    ? "bg-amber-400"
    : "bg-emerald-500";

  const offlineDimClass = isOffline ? "opacity-50 grayscale-[40%]" : "";

  return (
    <section
      aria-label="Kitchen Safety Checks"
      className={`grid grid-cols-1 gap-5 transition-opacity duration-300 sm:grid-cols-2 xl:grid-cols-4 ${offlineDimClass}`}
    >
      {/* Card 1: Air Quality */}
      <article
        className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
          gasLevel === "danger"
            ? "border-rose-500/60 bg-slate-900/90 shadow-lg shadow-rose-950/30"
            : gasLevel === "warning"
            ? "border-amber-500/40 bg-slate-900/85"
            : "border-slate-800 bg-slate-900/80 hover:border-slate-700"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  gasLevel === "danger"
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                    : gasLevel === "warning"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-slate-700 bg-slate-800/80 text-emerald-400"
                }`}
              >
                {evaluation.isGasDanger ? (
                  <Flame className="h-5 w-5" />
                ) : (
                  <Wind className="h-5 w-5" />
                )}
              </div>
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Air Quality
              </span>
            </div>
            <StatusBadge level={gasLevel} />
          </div>

          <h3
            className={`mt-5 text-xl font-bold leading-snug ${
              gasLevel === "danger"
                ? "text-rose-200"
                : gasLevel === "warning"
                ? "text-amber-200"
                : "text-white"
            }`}
          >
            {gasHeadline}
          </h3>
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${gasBarColor}`}
              style={{ width: `${gasPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Sensor reading: <span className="font-mono">{reading.gasValue}</span>{" "}
            / {SENSOR_THRESHOLDS.GAS_MAX} (alert &gt; {thresholds.gasLimit})
          </p>
        </div>
      </article>

      {/* Card 2: Temperature & Humidity */}
      <article
        className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
          tempLevel === "danger"
            ? "border-rose-500/60 bg-slate-900/90 shadow-lg shadow-rose-950/30"
            : tempLevel === "warning"
            ? "border-amber-500/40 bg-slate-900/85"
            : "border-slate-800 bg-slate-900/80 hover:border-slate-700"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  tempLevel === "disconnected"
                    ? "border-slate-700 bg-slate-800/80 text-slate-400"
                    : tempLevel === "danger"
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                    : tempLevel === "warning"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-slate-700 bg-slate-800/80 text-orange-400"
                }`}
              >
                <Thermometer className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Kitchen Climate
              </span>
            </div>
            <StatusBadge level={tempLevel} />
          </div>

          <h3
            className={`mt-5 text-xl font-bold leading-snug ${
              tempLevel === "disconnected"
                ? "text-slate-300"
                : tempLevel === "danger"
                ? "text-rose-200"
                : tempLevel === "warning"
                ? "text-amber-200"
                : "text-white"
            }`}
          >
            {tempHeadline}
          </h3>

          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-300">
            <Droplets
              className={`h-4 w-4 ${
                isTempDisconnected ? "text-slate-500" : "text-sky-400"
              }`}
            />
            {isTempDisconnected ? (
              <span className="text-slate-400">Waiting for DHT sensor data</span>
            ) : (
              <>
                Humidity:{" "}
                <span className="font-semibold">{reading.humidity}%</span>
              </>
            )}
          </p>
        </div>

        <p className="mt-5 text-[11px] text-slate-500">
          {isTempDisconnected ? (
            "No valid temperature or humidity readings received"
          ) : (
            <>
              Exact temp:{" "}
              <span className="font-mono">{tempFormatted}</span> (alert above{" "}
              {thresholds.tempLimit}°C)
            </>
          )}
        </p>
      </article>

      {/* Card 3: Floor Safety */}
      <article
        className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
          floorLevel === "danger"
            ? "border-rose-500/60 bg-slate-900/90 shadow-lg shadow-rose-950/30"
            : "border-slate-800 bg-slate-900/80 hover:border-slate-700"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  floorLevel === "danger"
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                    : "border-slate-700 bg-slate-800/80 text-cyan-400"
                }`}
              >
                {evaluation.isWetDanger ? (
                  <Waves className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                )}
              </div>
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Floor Safety
              </span>
            </div>
            <StatusBadge level={floorLevel} />
          </div>

          <h3
            className={`mt-5 text-xl font-bold leading-snug ${
              floorLevel === "danger" ? "text-rose-200" : "text-white"
            }`}
          >
            {evaluation.isWetDanger
              ? "Wet Floor / Water Leak!"
              : "Floor is Dry"}
          </h3>

          <p
            className={`mt-2 text-sm ${
              floorLevel === "danger" ? "text-rose-200/80" : "text-slate-400"
            }`}
          >
            {evaluation.isWetDanger
              ? "Slip hazard — inspect sinks & pipes"
              : "No spills or water leaks detected"}
          </p>
        </div>

        <p className="mt-5 text-[11px] text-slate-500">
          Moisture sensor:{" "}
          <span className="font-mono">{reading.isWet ? "Wet" : "Dry"}</span>
        </p>
      </article>

      {/* Card 4: Smart Dustbin */}
      <article
        className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
          dustbinLevel === "danger"
            ? "border-rose-500/60 bg-slate-900/90 shadow-lg shadow-rose-950/30"
            : dustbinLevel === "warning"
            ? "border-amber-500/40 bg-slate-900/85"
            : "border-slate-800 bg-slate-900/80 hover:border-slate-700"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                  dustbinLevel === "danger"
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                    : dustbinLevel === "warning"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-slate-700 bg-slate-800/80 text-violet-400"
                }`}
              >
                <Trash2 className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Waste Bin
              </span>
            </div>
            <StatusBadge level={dustbinLevel} />
          </div>

          <h3
            className={`mt-5 text-xl font-bold leading-snug ${
              dustbinLevel === "danger"
                ? "text-rose-200"
                : dustbinLevel === "warning"
                ? "text-amber-200"
                : "text-white"
            }`}
          >
            {dustbinHeadline}
          </h3>
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${dustbinBarColor}`}
              style={{ width: `${dustbinClamped}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Fill level: <span className="font-mono">{reading.dustbinPct}%</span>{" "}
            (alert at {thresholds.dustbinLimit}%)
          </p>
        </div>
      </article>
    </section>
  );
}
