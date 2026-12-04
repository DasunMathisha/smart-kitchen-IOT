"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  MapPin,
  Plus,
  Settings,
  Trash2,
} from "lucide-react";
import { buildEsp32ConfigSnippet } from "@/components/AddNodeModal";
import type { KitchenNode } from "@/lib/thresholds";

interface NodeManagerBarProps {
  nodes: KitchenNode[];
  nodesLoaded: boolean;
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onOpenAddModal: () => void;
  onOpenSettingsModal: () => void;
  onDeleteNode: (node: KitchenNode) => Promise<void>;
}

export function NodeManagerBar({
  nodes,
  nodesLoaded,
  selectedNodeId,
  onSelectNode,
  onOpenAddModal,
  onOpenSettingsModal,
  onDeleteNode,
}: NodeManagerBarProps) {
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeNode =
    nodes.find((n) => n.nodeId === selectedNodeId) ?? nodes[0] ?? null;

  const handleCopyActiveConfig = async () => {
    if (!activeNode?.apiKey) return;
    try {
      await navigator.clipboard.writeText(
        buildEsp32ConfigSnippet(activeNode.nodeId, activeNode.apiKey)
      );
      setCopiedConfig(true);
      setTimeout(() => setCopiedConfig(false), 2000);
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
    <section
      aria-label="Kitchen Zone Selector"
      className="flex flex-col gap-3 rounded-2xl border border-slate-700/50 bg-slate-900/75 px-4 py-3 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
    >
      {/* Simple Node Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {!nodesLoaded && nodes.length === 0 && (
          <span className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-1.5 text-xs text-slate-400">
            Loading kitchens...
          </span>
        )}

        {nodes.map((node) => {
          const isSelected = activeNode?.nodeId === node.nodeId;
          const isConfirming = confirmDeleteId === node._id;
          const isDeleting = deletingId === node._id;

          return (
            <div
              key={node._id}
              className={`inline-flex items-center rounded-xl border transition ${
                isSelected
                  ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-100"
                  : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(null);
                  onSelectNode(node.nodeId);
                }}
                className="cursor-pointer px-3.5 py-1.5 text-xs font-semibold"
              >
                {node.name}
              </button>

              {nodes.length > 1 && (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleDeleteClick(node)}
                  title={
                    isConfirming
                      ? "Click again to remove this kitchen"
                      : `Remove ${node.name}`
                  }
                  className={`mr-1 cursor-pointer rounded-lg p-1 text-xs transition ${
                    isConfirming
                      ? "bg-rose-500/25 text-rose-200"
                      : "text-slate-500 hover:bg-slate-800 hover:text-rose-300"
                  }`}
                >
                  {isConfirming ? (
                    <span className="px-1 text-[10px] font-bold">Remove?</span>
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Node
        </button>
      </div>

      {/* Location + Settings + ESP32 Config */}
      <div className="flex flex-wrap items-center gap-2">
        {activeNode && (
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <MapPin className="h-3.5 w-3.5 text-slate-500" />
            {activeNode.location}
          </span>
        )}

        <button
          type="button"
          disabled={!activeNode}
          onClick={onOpenSettingsModal}
          title={
            activeNode
              ? `Edit thresholds & API key for ${activeNode.name}`
              : "Loading node settings..."
          }
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Settings className="h-3.5 w-3.5 text-sky-300" />
          Settings
        </button>

        <button
          type="button"
          disabled={!activeNode?.apiKey}
          onClick={() => void handleCopyActiveConfig()}
          title={
            activeNode?.apiKey
              ? `Copy ESP32 config with API key for ${activeNode.nodeId}`
              : "Loading node API key..."
          }
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {copiedConfig ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              Copied Config
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-400" />
              Copy ESP32 Config
            </>
          )}
        </button>
      </div>
    </section>
  );
}
