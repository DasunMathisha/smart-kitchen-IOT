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
  X,
} from "lucide-react";
import { buildEsp32ConfigSnippet } from "@/components/AddNodeModal";
import type { KitchenNode } from "@/lib/thresholds";

interface NodeSettingsModalProps {
  node: KitchenNode;
  onClose: () => void;
  onNodeUpdated: (updated: KitchenNode) => void;
}

export function NodeSettingsModal({
  node,
  onClose,
  onNodeUpdated,
}: NodeSettingsModalProps) {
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
      await navigator.clipboard.writeText(
        buildEsp32ConfigSnippet(node.nodeId, node.apiKey)
      );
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="node-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/70">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="node-settings-title"
                className="text-base font-semibold text-white"
              >
                {node.name} Settings
              </h2>
              <p className="text-xs text-slate-400">
                Node ID: <span className="font-mono text-slate-300">{node.nodeId}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* API Key Box */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                Device API Key (x-api-key)
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                >
                  {showKey ? (
                    <>
                      <EyeOff className="h-3 w-3" />
                      Hide
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" />
                      Reveal
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyKey()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-emerald-500/50 hover:text-white"
                >
                  {copiedKey ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Key
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className="break-all rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-amber-200">
              {showKey ? node.apiKey : maskedKey}
            </p>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500">
                Required in <span className="font-mono">x-api-key</span> header on
                ESP32 POSTs
              </span>
              <button
                type="button"
                onClick={() => void handleCopySnippet()}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-sky-400 hover:text-sky-300"
              >
                {copiedSnippet ? "Copied ESP32 Snippet!" : "Copy ESP32 Config"}
              </button>
            </div>
          </div>

          {/* Thresholds Form */}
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="gasLimit"
                  className="block text-xs font-medium text-slate-300"
                >
                  Gas Limit (ADC)
                </label>
                <input
                  id="gasLimit"
                  type="number"
                  min={100}
                  max={4095}
                  value={gasLimit}
                  onChange={(e) => setGasLimit(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                />
                <p className="text-[10px] text-slate-500">Default: 2000</p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="tempLimit"
                  className="block text-xs font-medium text-slate-300"
                >
                  Temp Limit (°C)
                </label>
                <input
                  id="tempLimit"
                  type="number"
                  step="0.5"
                  min={0}
                  max={150}
                  value={tempLimit}
                  onChange={(e) => setTempLimit(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                />
                <p className="text-[10px] text-slate-500">Default: 38°C</p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dustbinLimit"
                  className="block text-xs font-medium text-slate-300"
                >
                  Dustbin Limit (%)
                </label>
                <input
                  id="dustbinLimit"
                  type="number"
                  min={10}
                  max={100}
                  value={dustbinLimit}
                  onChange={(e) => setDustbinLimit(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                />
                <p className="text-[10px] text-slate-500">Default: 85%</p>
              </div>
            </div>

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

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 pt-4">
              <button
                type="button"
                disabled={isSendingTestEmail}
                onClick={() => void handleSendTestEmail()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-60"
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

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 transition hover:text-white"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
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
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
