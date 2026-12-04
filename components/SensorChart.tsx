"use client";

import { Activity } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  DEFAULT_NODE_THRESHOLDS,
  type NodeThresholds,
  type SensorReading,
} from "@/lib/thresholds";

interface SensorChartProps {
  readings: SensorReading[];
  isLoading: boolean;
  thresholds?: NodeThresholds;
}

interface ChartPoint {
  time: string;
  fullTime: string;
  temperature: number | null;
  gasValue: number | null;
}

function formatAxisTime(iso?: string): string {
  if (!iso) return "--:--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function SensorChart({
  readings,
  isLoading,
  thresholds = DEFAULT_NODE_THRESHOLDS,
}: SensorChartProps) {
  const chartData: ChartPoint[] = readings.map((r) => ({
    time: formatAxisTime(r.timestamp ?? r.createdAt),
    fullTime: formatAxisTime(r.timestamp ?? r.createdAt),
    temperature:
      typeof r.temperature === "number"
        ? Number(r.temperature.toFixed(1))
        : null,
    gasValue: typeof r.gasValue === "number" ? r.gasValue : null,
  }));

  return (
    <div className="flex flex-col rounded-2xl border border-slate-700/50 bg-slate-900/75 p-5 backdrop-blur-md lg:col-span-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-sky-400">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">
              Live Sensor Trends
            </h3>
            <p className="text-xs text-slate-400">
              Last {chartData.length} readings • Temperature (°C) &amp; Gas Level
              (ADC)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 font-medium text-orange-300">
            <span className="h-2 w-2 rounded-full bg-orange-400" />
            Temp Limit: {thresholds.tempLimit}°C
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-medium text-amber-300">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Gas Limit: {thresholds.gasLimit}
          </span>
        </div>
      </div>

      <div className="mt-4 h-72 w-full min-w-0">
        {isLoading && chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 text-xs text-slate-400">
            Loading telemetry chart...
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center">
            <p className="text-sm font-medium text-slate-300">
              No Telemetry Data Yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Send an ESP32 reading or use the Developer Test Panel below to
              populate the graph.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart
              data={chartData}
              margin={{ top: 12, right: 12, left: -10, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#1e293b"
                vertical={false}
              />
              <XAxis
                dataKey="time"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "#334155" }}
                minTickGap={24}
              />
              <YAxis
                yAxisId="temp"
                orientation="left"
                stroke="#fb923c"
                tick={{ fill: "#fdba74", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                domain={[0, (max: number) => Math.max(45, Math.ceil(max + 5))]}
                unit="°C"
              />
              <YAxis
                yAxisId="gas"
                orientation="right"
                stroke="#38bdf8"
                tick={{ fill: "#7dd3fc", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                domain={[
                  0,
                  (max: number) =>
                    Math.min(4095, Math.max(2400, Math.ceil(max * 1.1))),
                ]}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "0.75rem",
                  color: "#f1f5f9",
                  fontSize: "12px",
                }}
                labelStyle={{ color: "#94a3b8", marginBottom: "4px" }}
              />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
              />
              <ReferenceLine
                yAxisId="temp"
                y={thresholds.tempLimit}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                strokeOpacity={0.65}
              />
              <ReferenceLine
                yAxisId="gas"
                y={thresholds.gasLimit}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                strokeOpacity={0.55}
              />
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="temperature"
                name="Temperature (°C)"
                stroke="#fb923c"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#fb923c", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                yAxisId="gas"
                type="monotone"
                dataKey="gasValue"
                name="Gas Level (ADC)"
                stroke="#38bdf8"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#38bdf8", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
