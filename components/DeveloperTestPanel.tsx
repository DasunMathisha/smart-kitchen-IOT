"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  FlaskConical,
  Loader2,
  ShieldCheck,
  Thermometer,
  Trash2,
  Waves,
} from "lucide-react";

interface SimulationPreset {
  id: string;
  label: string;
  description: string;
  variant: "safe" | "danger";
  payload: {
    gasValue: number;
    temperature: number;
    humidity: number;
    isWet: boolean;
    dustbinPct: number;
  };
}

const PRESETS: SimulationPreset[] = [
  {
    id: "normal",
    label: "Simulate Normal",
    description: "Safe baseline (Gas 420, Temp 27.5°C, Dry, Bin 35%)",
    variant: "safe",
    payload: {
      gasValue: 420,
      temperature: 27.5,
      humidity: 53,
      isWet: false,
      dustbinPct: 35,
    },
  },
  {
    id: "gas",
    label: "Simulate Gas Leak",
    description: "Gas spike to 2650 ADC (> 2000 limit)",
    variant: "danger",
    payload: {
      gasValue: 2650,
      temperature: 29.0,
      humidity: 54,
      isWet: false,
      dustbinPct: 40,
    },
  },
  {
    id: "wet",
    label: "Simulate Wet Floor",
    description: "Water leak trigger (isWet: true)",
    variant: "danger",
    payload: {
      gasValue: 410,
      temperature: 27.2,
      humidity: 62,
      isWet: true,
      dustbinPct: 38,
    },
  },
  {
    id: "dustbin",
    label: "Simulate Full Dustbin",
    description: "Fill level 92% (>= 85% limit)",
    variant: "danger",
    payload: {
      gasValue: 430,
      temperature: 28.1,
      humidity: 52,
      isWet: false,
      dustbinPct: 92,
    },
  },
  {
    id: "temp",
    label: "Simulate High Temp",
    description: "Kitchen heat 42.5°C (> 38°C limit)",
    variant: "danger",
    payload: {
      gasValue: 450,
      temperature: 42.5,
      humidity: 48,
      isWet: false,
      dustbinPct: 42,
    },
  },
];

function getPresetIcon(id: string) {
  switch (id) {
    case "normal":
      return <ShieldCheck className="h-4 w-4 text-emerald-400" />;
    case "gas":
      return <Flame className="h-4 w-4 text-amber-400" />;
    case "wet":
      return <Waves className="h-4 w-4 text-cyan-400" />;
    case "dustbin":
      return <Trash2 className="h-4 w-4 text-violet-400" />;
    case "temp":
      return <Thermometer className="h-4 w-4 text-orange-400" />;
    default:
      return null;
  }
}

import type { KitchenNode } from "@/lib/thresholds";

interface DeveloperTestPanelProps {
  selectedNodeId: string;
  activeNode: KitchenNode | null;
  onSimulated: () => Promise<void> | void;
}

export function DeveloperTestPanel({
  selectedNodeId,
  activeNode,
  onSimulated,
}: DeveloperTestPanelProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSimulate = async (preset: SimulationPreset) => {
    if (!activeNode?.apiKey) {
      setFeedback({
        ok: false,
        message: "Please register/select a kitchen node with an API key first.",
      });
      return;
    }

    setPendingId(preset.id);
    setFeedback(null);

    try {
      const res = await fetch("/api/sensors", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": activeNode.apiKey,
        },
        body: JSON.stringify({
          nodeId: selectedNodeId,
          ...preset.payload,
        }),
      });

      const body = (await res.json()) as {
        error?: string;
        dangerDetected?: boolean;
        alertsCreated?: unknown[];
      };

      if (!res.ok) {
        throw new Error(body.error ?? `POST /api/sensors failed (${res.status})`);
      }

      const alertCount = Array.isArray(body.alertsCreated)
        ? body.alertsCreated.length
        : 0;

      setFeedback({
        ok: true,
        message: `${preset.label} sent (HTTP 201) — ${
          body.dangerDetected
            ? `${alertCount} AlertLog entry created`
            : "all sensors normal"
        }.`,
      });

      await onSimulated();
    } catch (err) {
      setFeedback({
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to send test payload.",
      });
    } finally {
      setPendingId(null);
    }
  };

  return (
    <footer className="border-t border-slate-900 pt-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-600">
          Smart Commercial Kitchen Monitor
        </span>
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
        >
          <FlaskConical className="h-3.5 w-3.5 text-indigo-400" />
          <span>{isOpen ? "Hide Test Simulator" : "Developer Test Panel"}</span>
          {isOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {isOpen && (
        <div className="mt-3 space-y-4 rounded-2xl border border-slate-700/50 bg-slate-900/75 p-5 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Developer Test Panel
              </h3>
              <p className="text-xs text-slate-400">
                Send simulated ESP32 payloads to verify alerts, sound, and
                charts
              </p>
            </div>
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-indigo-300">
              POST /api/sensors • {selectedNodeId}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PRESETS.map((preset) => {
              const isBusy = pendingId === preset.id;
              const isDanger = preset.variant === "danger";

              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={pendingId !== null}
                  onClick={() => void handleSimulate(preset)}
                  className={`flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    isDanger
                      ? "border-rose-500/30 bg-rose-950/25 hover:border-rose-500/60 hover:bg-rose-950/45"
                      : "border-emerald-500/30 bg-emerald-950/25 hover:border-emerald-500/60 hover:bg-emerald-950/45"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin text-slate-300" />
                      ) : (
                        getPresetIcon(preset.id)
                      )}
                      {preset.label}
                    </span>
                  </div>
                  <span className="text-[11px] leading-snug text-slate-400">
                    {preset.description}
                  </span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                feedback.ok
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-200"
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback.message}</span>
            </div>
          )}
        </div>
      )}
    </footer>
  );
}
