"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  SlidersHorizontal,
} from "lucide-react";
import { buildEsp32ConfigSnippet } from "@/components/AddNodeModal";
import {
  DEFAULT_ENABLED_SENSORS,
  type EnabledSensors,
  type KitchenNode,
} from "@/lib/thresholds";

interface NodeSettingsViewProps {
  nodes: KitchenNode[];
  activeNode: KitchenNode | null;
  onSelectNode: (nodeId: string) => void;
  onNodeUpdated: (updated: KitchenNode) => void;
}

export function NodeSettingsView({
  nodes,
  activeNode,
  onSelectNode,
  onNodeUpdated,
}: NodeSettingsViewProps) {
  if (!activeNode) {
    return (
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-8 text-center">
        <p className="text-sm font-medium text-slate-300">
          Loading node settings...
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Node Switcher Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-700/50 bg-slate-900/75 p-5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-400">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Node Settings</h2>
            <p className="text-xs text-slate-400">
              Configure safety limits, inspect device API key, and verify email
              alerts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="settings-node-select"
            className="text-xs font-medium text-slate-400"
          >
            Editing Node:
          </label>
          <select
            id="settings-node-select"
            value={activeNode.nodeId}
            onChange={(e) => onSelectNode(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-emerald-500/60 focus:outline-none"
          >
            {nodes.map((node) => (
              <option key={node._id} value={node.nodeId}>
                {node.name} ({node.nodeId})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Keyed inner form resets cleanly when switching selected node */}
      <NodeSettingsForm
        key={activeNode._id}
        node={activeNode}
        onNodeUpdated={onNodeUpdated}
      />
    </div>
  );
}

function NodeSettingsForm({
  node,
  onNodeUpdated,
}: {
  node: KitchenNode;
  onNodeUpdated: (updated: KitchenNode) => void;
}) {
  const [gasLimit, setGasLimit] = useState<string>(
    String(node.thresholds?.gasLimit ?? 2000)
  );
  const [tempLimit, setTempLimit] = useState<string>(
    String(node.thresholds?.tempLimit ?? 38)
  );
  const [dustbinLimit, setDustbinLimit] = useState<string>(
    String(node.thresholds?.dustbinLimit ?? 85)
  );

  const [showKey, setShowKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [enabledSensors, setEnabledSensors] = useState<EnabledSensors>({
    gas: node.enabledSensors?.gas ?? DEFAULT_ENABLED_SENSORS.gas,
    climate: node.enabledSensors?.climate ?? DEFAULT_ENABLED_SENSORS.climate,
    floor: node.enabledSensors?.floor ?? DEFAULT_ENABLED_SENSORS.floor,
    dustbin: node.enabledSensors?.dustbin ?? DEFAULT_ENABLED_SENSORS.dustbin,
  });
  const [togglingSensor, setTogglingSensor] = useState<
    keyof EnabledSensors | null
  >(null);
  const [toggleNotice, setToggleNotice] = useState<string | null>(null);

  const snippet = buildEsp32ConfigSnippet(node.nodeId, node.apiKey);

  const handleToggleSensor = async (key: keyof EnabledSensors) => {
    const nextValue = !enabledSensors[key];
    const nextState: EnabledSensors = {
      ...enabledSensors,
      [key]: nextValue,
    };

    setEnabledSensors(nextState);
    setTogglingSensor(key);
    setToggleNotice(null);
    setError(null);

    try {
      const res = await fetch(`/api/nodes/${encodeURIComponent(node._id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabledSensors: nextState }),
      });

      const data = (await res.json()) as {
        node?: KitchenNode;
        error?: string;
      };

      if (!res.ok || !data.node) {
        setEnabledSensors(enabledSensors);
        setError(data.error ?? "Failed to update sensor visibility.");
        return;
      }

      onNodeUpdated(data.node);
      setToggleNotice("Sensor visibility updated.");
    } catch {
      setEnabledSensors(enabledSensors);
      setError("Network error while updating sensor visibility.");
    } finally {
      setTogglingSensor(null);
    }
  };

  const handleCopyKey = async () => {
    try {
      await navigator.clipboard.writeText(node.apiKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSendTestEmail = async () => {
    setIsSendingTestEmail(true);
    setTestEmailStatus(null);

    try {
      const res = await fetch("/api/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: node.nodeId }),
      });

      const data = (await res.json()) as {
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setTestEmailStatus({
          ok: false,
          message: data.error ?? "Failed to send test email.",
        });
        return;
      }

      setTestEmailStatus({
        ok: true,
        message: data.message ?? "Test alert email sent!",
      });
    } catch {
      setTestEmailStatus({
        ok: false,
        message: "Network error while sending test email.",
      });
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const parsedGas = Number(gasLimit);
    const parsedTemp = Number(tempLimit);
    const parsedDustbin = Number(dustbinLimit);

    if (!Number.isFinite(parsedGas) || parsedGas < 100 || parsedGas > 4095) {
      setError("Gas limit must be between 100 and 4095 ADC.");
      return;
    }
    if (!Number.isFinite(parsedTemp) || parsedTemp < 0 || parsedTemp > 150) {
      setError("Temperature limit must be between 0°C and 150°C.");
      return;
    }
    if (
      !Number.isFinite(parsedDustbin) ||
      parsedDustbin < 10 ||
      parsedDustbin > 100
    ) {
      setError("Dustbin limit must be between 10% and 100%.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(`/api/nodes/${encodeURIComponent(node._id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thresholds: {
            gasLimit: parsedGas,
            tempLimit: parsedTemp,
            dustbinLimit: parsedDustbin,
          },
        }),
      });

      const data = (await res.json()) as {
        node?: KitchenNode;
        error?: string;
      };

      if (!res.ok || !data.node) {
        setError(data.error ?? "Failed to save node settings.");
        return;
      }

      onNodeUpdated(data.node);
      setSavedNotice(true);
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setIsSaving(false);
    }
  };

  const maskedKey = node.apiKey
    ? `${node.apiKey.slice(0, 6)}••••••••••••••••${node.apiKey.slice(-4)}`
    : "Unavailable";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Thresholds + Email Test */}
      <section className="space-y-5 rounded-2xl border border-slate-700/50 bg-slate-900/75 p-6 backdrop-blur-md lg:col-span-6">
        <div>
          <h3 className="text-base font-semibold text-white">
            Safety Alert Thresholds
          </h3>
          <p className="text-xs text-slate-400">
            Custom limits for <strong className="text-slate-200">{node.name}</strong>{" "}
            (<span className="font-mono">{node.nodeId}</span>) • Synced
            automatically to ESP32
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Alert thresholds saved for {node.name}.</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-gasLimit"
                className="block text-xs font-medium text-slate-300"
              >
                Gas Limit (ADC)
              </label>
              <input
                id="settings-gasLimit"
                type="number"
                min={100}
                max={4095}
                value={gasLimit}
                onChange={(e) => setGasLimit(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2.5 font-mono text-sm text-white focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500">Default: 2000</p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-tempLimit"
                className="block text-xs font-medium text-slate-300"
              >
                Temp Limit (°C)
              </label>
              <input
                id="settings-tempLimit"
                type="number"
                step="0.5"
                min={0}
                max={150}
                value={tempLimit}
                onChange={(e) => setTempLimit(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2.5 font-mono text-sm text-white focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500">Default: 38°C</p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-dustbinLimit"
                className="block text-xs font-medium text-slate-300"
              >
                Dustbin Limit (%)
              </label>
              <input
                id="settings-dustbinLimit"
                type="number"
                min={10}
                max={100}
                value={dustbinLimit}
                onChange={(e) => setDustbinLimit(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2.5 font-mono text-sm text-white focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500">Default: 85%</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              disabled={isSendingTestEmail}
              onClick={() => void handleSendTestEmail()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSendingTestEmail ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Sending Test Email...
                </>
              ) : (
                <>
                  <Mail className="h-3.5 w-3.5 text-amber-300" />
                  Send Test Email
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Thresholds"
              )}
            </button>
          </div>
        </form>

        {testEmailStatus && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              testEmailStatus.ok
                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                : "border-rose-500/40 bg-rose-500/15 text-rose-200"
            }`}
          >
            {testEmailStatus.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span>{testEmailStatus.message}</span>
          </div>
        )}

        {/* Enable / Disable Sensors */}
        <div className="space-y-3 border-t border-slate-800 pt-5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold text-white">
                Active Sensors
              </h4>
              <p className="text-xs text-slate-400">
                Hide sensors that are not installed or under maintenance
              </p>
            </div>
            {toggleNotice && (
              <span className="text-[11px] font-medium text-emerald-400">
                {toggleNotice}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                { key: "gas", label: "Gas & Smoke", hint: "Air Quality card" },
                {
                  key: "climate",
                  label: "Kitchen Climate",
                  hint: "Temp & Humidity card",
                },
                {
                  key: "floor",
                  label: "Floor Safety",
                  hint: "Rain / Water leak card",
                },
                {
                  key: "dustbin",
                  label: "Waste Bin",
                  hint: "Smart Dustbin card",
                },
              ] as const
            ).map((item) => {
              const isEnabled = enabledSensors[item.key];
              const isBusy = togglingSensor === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={isEnabled}
                  disabled={isBusy}
                  onClick={() => void handleToggleSensor(item.key)}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    isEnabled
                      ? "border-emerald-500/35 bg-emerald-500/10"
                      : "border-slate-800 bg-slate-950/60"
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-400">{item.hint}</p>
                  </div>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                      isEnabled ? "bg-emerald-500" : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                        isEnabled ? "translate-x-4.5" : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Column: API Key + Copy ESP32 Config Snippet */}
      <section className="space-y-4 rounded-2xl border border-slate-700/50 bg-slate-900/75 p-6 backdrop-blur-md lg:col-span-6">
        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <KeyRound className="h-3.5 w-3.5 text-amber-400" />
              Device API Key (x-api-key)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              >
                {showKey ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Reveal
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyKey()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-emerald-500/50 hover:text-white"
              >
                {copiedKey ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied Key
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy API Key
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="break-all rounded-lg bg-slate-900 px-3 py-2.5 font-mono text-xs text-amber-200">
            {showKey ? node.apiKey : maskedKey}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              ESP32 Config Snippet
            </h3>
            <button
              type="button"
              onClick={() => void handleCopySnippet()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              {copiedSnippet ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied Config!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy ESP32 Config
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
            {snippet}
          </pre>
        </div>
      </section>
    </div>
  );
}
