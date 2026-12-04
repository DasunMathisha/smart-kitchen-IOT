"use client";

import {
  AlertTriangle,
  Clock,
  FileDown,
  Flame,
  History,
  ShieldCheck,
  Thermometer,
  Trash2,
  Waves,
} from "lucide-react";
import { downloadSafetyCompliancePdf } from "@/lib/safetyReport";
import type { AlertLogItem } from "@/lib/thresholds";

interface AlertHistoryTableProps {
  alerts: AlertLogItem[];
  isLoading: boolean;
  nodeId: string;
  nodeName: string;
  nodeLocation: string;
}

function getSensorIcon(sensorName: string) {
  const lower = sensorName.toLowerCase();
  if (lower.includes("gas")) {
    return <Flame className="h-3.5 w-3.5 text-amber-400" />;
  }
  if (lower.includes("temp")) {
    return <Thermometer className="h-3.5 w-3.5 text-orange-400" />;
  }
  if (lower.includes("floor") || lower.includes("water")) {
    return <Waves className="h-3.5 w-3.5 text-cyan-400" />;
  }
  if (lower.includes("dustbin") || lower.includes("bin")) {
    return <Trash2 className="h-3.5 w-3.5 text-violet-400" />;
  }
  return <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />;
}

function formatAlertValue(alert: AlertLogItem): string {
  const lower = alert.sensorName.toLowerCase();
  if (lower.includes("gas")) {
    return `${alert.value} ADC`;
  }
  if (lower.includes("temp")) {
    return typeof alert.value === "number"
      ? `${alert.value.toFixed(1)}°C`
      : `${alert.value}°C`;
  }
  if (lower.includes("floor") || lower.includes("water")) {
    return alert.value === true ? "Wet Floor" : String(alert.value);
  }
  if (lower.includes("dustbin") || lower.includes("bin")) {
    return `${alert.value}%`;
  }
  return String(alert.value);
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getSeverityBadge(severity: AlertLogItem["severity"]) {
  if (severity === "critical") {
    return "animate-pulse border border-rose-500/60 bg-rose-500/25 text-rose-200";
  }
  if (severity === "warning") {
    return "border border-amber-500/40 bg-amber-500/15 text-amber-300";
  }
  return "border border-rose-500/40 bg-rose-500/15 text-rose-300";
}

export function AlertHistoryTable({
  alerts,
  isLoading,
  nodeId,
  nodeName,
  nodeLocation,
}: AlertHistoryTableProps) {
  const handleDownloadPdf = () => {
    downloadSafetyCompliancePdf({
      nodeId,
      nodeName,
      location: nodeLocation,
      alerts,
    });
  };

  return (
    <div className="flex flex-col rounded-2xl border border-slate-700/50 bg-slate-900/75 p-5 backdrop-blur-md lg:col-span-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-rose-400">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">
              Alert History Log
            </h3>
            <p className="text-xs text-slate-400">
              Last {alerts.length} safety event{alerts.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={isLoading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FileDown className="h-3.5 w-3.5 text-emerald-400" />
          Download Safety Report (PDF)
        </button>
      </div>

      <div className="mt-4 flex-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60">
        {isLoading && alerts.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-xs text-slate-400">
            Loading alert history from MongoDB...
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 p-6 text-center">
            <ShieldCheck className="h-8 w-8 text-emerald-400/80" />
            <p className="text-sm font-medium text-slate-300">
              No Alerts Recorded
            </p>
            <p className="text-xs text-slate-500">
              All incoming sensor readings have remained within safe limits.
            </p>
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-800 bg-slate-900/95 text-slate-400 backdrop-blur">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Time</th>
                  <th className="px-3.5 py-2.5 font-medium">Sensor</th>
                  <th className="px-3.5 py-2.5 font-medium">Reading</th>
                  <th className="px-3.5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {alerts.map((alert, idx) => (
                  <tr
                    key={alert._id ?? `${alert.sensorName}-${alert.timestamp}-${idx}`}
                    title={alert.message}
                    className="transition-colors hover:bg-slate-900/60"
                  >
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-500" />
                        {formatTime(alert.timestamp)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-200">
                      <span className="inline-flex items-center gap-1.5">
                        {getSensorIcon(alert.sensorName)}
                        {alert.sensorName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-slate-300">
                      {formatAlertValue(alert)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getSeverityBadge(
                          alert.severity
                        )}`}
                      >
                        {alert.severity}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
