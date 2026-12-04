"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Cpu,
  LayoutDashboard,
  MapPin,
  Plus,
  SlidersHorizontal,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { buildEsp32ConfigSnippet } from "@/components/AddNodeModal";
import { isNodeOffline, type KitchenNode } from "@/lib/thresholds";

interface ManageNodesViewProps {
  nodes: KitchenNode[];
  selectedNodeId: string;
  nowMs: number;
  onSelectAndOpenDashboard: (nodeId: string) => void;
  onSelectAndOpenSettings: (nodeId: string) => void;
  onOpenAddModal: () => void;
  onDeleteNode: (node: KitchenNode) => Promise<void>;
}

export function ManageNodesView({
  nodes,
  selectedNodeId,
  nowMs,
  onSelectAndOpenDashboard,
  onSelectAndOpenSettings,
  onOpenAddModal,
  onDeleteNode,
}: ManageNodesViewProps) {
  const [copiedNodeId, setCopiedNodeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleCopyConfig = async (node: KitchenNode) => {
    try {
      await navigator.clipboard.writeText(
        buildEsp32ConfigSnippet(node.nodeId, node.apiKey)
      );
      setCopiedNodeId(node._id);
      setTimeout(() => setCopiedNodeId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDeleteClick = async (node: KitchenNode) => {
    if (confirmDeleteId !== node._id) {
      setConfirmDeleteId(node._id);
      return;
    }

    setDeletingId(node._id);
    try {
      await onDeleteNode(node);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-700/50 bg-slate-900/75 p-5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Manage Nodes</h2>
            <p className="text-xs text-slate-400">
              Add, inspect, configure, or remove ESP32 kitchen sensor units
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Add New Node
        </button>
      </div>

      {nodes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center">
          <p className="text-sm font-semibold text-slate-300">
            No Kitchen Nodes Registered
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Add New Node&rdquo; to register your first ESP32 unit.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {nodes.map((node) => {
            const offline = isNodeOffline(node.lastSeen, nowMs);
            const isSelected = node.nodeId === selectedNodeId;
            const isConfirming = confirmDeleteId === node._id;
            const isDeleting = deletingId === node._id;

            return (
              <article
                key={node._id}
                className={`flex flex-col justify-between rounded-2xl border p-5 backdrop-blur-md transition ${
                  isSelected
                    ? "border-emerald-500/50 bg-slate-900/80 shadow-lg shadow-emerald-950/20"
                    : "border-slate-700/50 bg-slate-900/75 hover:border-slate-600/70"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {node.name}
                      </h3>
                      <p className="font-mono text-xs text-slate-400">
                        {node.nodeId}
                      </p>
                    </div>

                    {offline ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                        <WifiOff className="h-3 w-3" />
                        Offline
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        <Wifi className="h-3 w-3" />
                        Online
                      </span>
                    )}
                  </div>

                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-slate-500" />
                    {node.location}
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-center text-[11px]">
                    <div>
                      <span className="block text-slate-500">Gas</span>
                      <span className="font-mono font-semibold text-slate-200">
                        {node.thresholds?.gasLimit ?? 2000}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Temp</span>
                      <span className="font-mono font-semibold text-slate-200">
                        {node.thresholds?.tempLimit ?? 38}°C
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Dustbin</span>
                      <span className="font-mono font-semibold text-slate-200">
                        {node.thresholds?.dustbinLimit ?? 85}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectAndOpenDashboard(node.nodeId)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5 text-emerald-400" />
                      Monitor
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAndOpenSettings(node.nodeId)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/50 hover:text-white"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                      Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyConfig(node)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
                    >
                      {copiedNodeId === node._id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-slate-400" />
                          ESP32
                        </>
                      )}
                    </button>
                  </div>

                  {nodes.length > 1 && (
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleDeleteClick(node)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        isConfirming
                          ? "border-rose-500/60 bg-rose-500/25 text-rose-100"
                          : "border-slate-800 bg-slate-950/70 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {isConfirming ? "Confirm?" : "Delete"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
