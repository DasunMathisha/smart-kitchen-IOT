"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Loader2,
  MapPin,
  Plus,
  X,
} from "lucide-react";
import type { KitchenNode } from "@/lib/thresholds";

interface AddNodeModalProps {
  isOpen: boolean;
  suggestedNodeId: string;
  onClose: () => void;
  onNodeCreated: (node: KitchenNode) => void;
}

export function buildEsp32ConfigSnippet(
  nodeId: string,
  apiKey = "YOUR_NODE_API_KEY"
): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  return `// ESP32 HTTP POST Config for ${nodeId}
const char* SERVER_URL = "${origin}/api/sensors";
const char* NODE_ID    = "${nodeId}";
const char* API_KEY    = "${apiKey}";

// Header: x-api-key: ${apiKey}
// JSON Payload format:
// {
//   "nodeId": "${nodeId}",
//   "gasValue": 420,
//   "temperature": 27.5,
//   "humidity": 53,
//   "isWet": false,
//   "dustbinPct": 35
// }`;
}

export function AddNodeModal({
  isOpen,
  suggestedNodeId,
  onClose,
  onNodeCreated,
}: AddNodeModalProps) {
  const [nodeId, setNodeId] = useState(suggestedNodeId);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdNode, setCreatedNode] = useState<KitchenNode | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setError(null);
    setCreatedNode(null);
    setCopied(false);
    setName("");
    setLocation("");
    setNodeId(suggestedNodeId);
    onClose();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const normalizedId = nodeId.trim().toUpperCase();
    const trimmedName = name.trim();
    const trimmedLocation = location.trim();

    if (!/^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(normalizedId)) {
      setError(
        "Node ID must be 2–32 characters (letters, numbers, hyphens, or underscores)."
      );
      return;
    }
    if (trimmedName.length < 2) {
      setError("Node name must be at least 2 characters.");
      return;
    }
    if (trimmedLocation.length < 2) {
      setError("Location must be at least 2 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/nodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodeId: normalizedId,
          name: trimmedName,
          location: trimmedLocation,
        }),
      });

      const data = (await res.json()) as {
        node?: KitchenNode;
        error?: string;
      };

      if (!res.ok || !data.node) {
        setError(data.error ?? "Failed to create kitchen node.");
        return;
      }

      setCreatedNode(data.node);
      onNodeCreated(data.node);
    } catch {
      setError("Network error while creating node. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!createdNode) return;
    try {
      await navigator.clipboard.writeText(
        buildEsp32ConfigSnippet(createdNode.nodeId, createdNode.apiKey)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-node-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/70">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="add-node-modal-title"
                className="text-base font-semibold text-white"
              >
                {createdNode ? "ESP32 Node Registered" : "Add New Kitchen Node"}
              </h2>
              <p className="text-xs text-slate-400">
                {createdNode
                  ? "Copy this configuration into your ESP32 firmware"
                  : "Register a new ESP32 sensor unit to monitor"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {createdNode ? (
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Registered <strong>{createdNode.name}</strong> (
                <span className="font-mono">{createdNode.nodeId}</span>) at{" "}
                {createdNode.location}.
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  ESP32 Config Snippet
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy ESP32 Config
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300">
                {buildEsp32ConfigSnippet(createdNode.nodeId, createdNode.apiKey)}
              </pre>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="nodeId"
                className="block text-xs font-medium text-slate-300"
              >
                Node ID
              </label>
              <input
                id="nodeId"
                type="text"
                required
                value={nodeId}
                onChange={(e) => setNodeId(e.target.value.toUpperCase())}
                placeholder="KITCHEN-02"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-600 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
              <p className="text-[11px] text-slate-500">
                Unique hardware identifier sent by your ESP32 (e.g., KITCHEN-01,
                BAKERY-01).
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nodeName"
                className="block text-xs font-medium text-slate-300"
              >
                Kitchen / Zone Name
              </label>
              <input
                id="nodeName"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Main Kitchen"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nodeLocation"
                className="block text-xs font-medium text-slate-300"
              >
                Location
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="nodeLocation"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ground Floor — Grill & Fry Line"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={handleClose}
                className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 transition hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Register Node
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
