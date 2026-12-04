"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar, type DashboardTab } from "@/components/Sidebar";
import {
  StatusBanner,
  type DashboardUser,
  type NotificationPermissionState,
} from "@/components/StatusBanner";
import { NodeManagerBar } from "@/components/NodeManagerBar";
import { AddNodeModal } from "@/components/AddNodeModal";
import { NodeSettingsView } from "@/components/NodeSettingsView";
import { ManageNodesView } from "@/components/ManageNodesView";
import { SensorCards } from "@/components/SensorCards";
import { SensorChart } from "@/components/SensorChart";
import { AlertHistoryTable } from "@/components/AlertHistoryTable";
import { DeveloperTestPanel } from "@/components/DeveloperTestPanel";
import { playAlertBeep, unlockAudioContext } from "@/lib/alertSound";
import {
  DEFAULT_ENABLED_SENSORS,
  DEFAULT_NODE_THRESHOLDS,
  evaluateSensorStatus,
  isNodeOffline,
  type AlertLogItem,
  type EnabledSensors,
  type KitchenNode,
  type NodeThresholds,
  type SensorReading,
} from "@/lib/thresholds";

const POLL_INTERVAL_MS = 2000;
const ALERT_COOLDOWN_MS = 15000;
const DEFAULT_NODE_ID = "KITCHEN-01";

const EMPTY_BASELINE_READING: SensorReading = {
  gasValue: 0,
  temperature: 0,
  humidity: 0,
  isWet: false,
  dustbinPct: 0,
};

interface NodePublicMeta {
  name: string;
  location: string;
  thresholds?: NodeThresholds;
  enabledSensors?: EnabledSensors;
  lastSeen?: string | null;
}

interface SensorsApiResponse {
  nodeId: string | null;
  nodeMeta: NodePublicMeta | null;
  latest: SensorReading | null;
  readings: SensorReading[];
  alerts: AlertLogItem[];
}

interface NodesApiResponse {
  nodes: KitchenNode[];
}

interface KitchenDashboardProps {
  user: DashboardUser;
}

export function KitchenDashboard({ user }: KitchenDashboardProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<DashboardTab>("dashboard");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] =
    useState<boolean>(false);

  const [nodes, setNodes] = useState<KitchenNode[]>([]);
  const [nodesLoaded, setNodesLoaded] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(DEFAULT_NODE_ID);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  const [nodeMeta, setNodeMeta] = useState<NodePublicMeta | null>(null);
  const [latest, setLatest] = useState<SensorReading | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [alerts, setAlerts] = useState<AlertLogItem[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>("default");
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const inFlightRef = useRef<boolean>(false);
  const lastAlertAtRef = useRef<Record<string, number>>({});
  const soundEnabledRef = useRef<boolean>(false);
  const selectedNodeRef = useRef<string>(DEFAULT_NODE_ID);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    selectedNodeRef.current = selectedNodeId;
  }, [selectedNodeId]);

  const activeNode = useMemo(
    () => nodes.find((n) => n.nodeId === selectedNodeId) ?? nodes[0] ?? null,
    [nodes, selectedNodeId]
  );

  const activeThresholds: NodeThresholds = useMemo(
    () =>
      activeNode?.thresholds ??
      nodeMeta?.thresholds ??
      DEFAULT_NODE_THRESHOLDS,
    [activeNode, nodeMeta]
  );

  const activeEnabledSensors: EnabledSensors = useMemo(
    () =>
      activeNode?.enabledSensors ??
      nodeMeta?.enabledSensors ??
      DEFAULT_ENABLED_SENSORS,
    [activeNode, nodeMeta]
  );

  const effectiveLastSeen = nodeMeta?.lastSeen ?? activeNode?.lastSeen ?? null;
  const offline = !isLoading && isNodeOffline(effectiveLastSeen, nowMs);

  const suggestedNodeId = useMemo(() => {
    const existingIds = new Set(nodes.map((n) => n.nodeId));
    for (let i = 1; i <= 99; i++) {
      const candidate = `KITCHEN-${String(i).padStart(2, "0")}`;
      if (!existingIds.has(candidate)) {
        return candidate;
      }
    }
    return `KITCHEN-${nodes.length + 1}`;
  }, [nodes]);

  const triggerAlertsIfNeeded = useCallback(
    (
      reading: SensorReading,
      nodeId: string,
      thresholds: NodeThresholds,
      enabledSensors: EnabledSensors
    ) => {
      const now = Date.now();
      const alertsToNotify: Array<{
        key: string;
        title: string;
        body: string;
      }> = [];

      if (
        enabledSensors.gas !== false &&
        reading.gasValue !== null &&
        reading.gasValue > thresholds.gasLimit
      ) {
        alertsToNotify.push({
          key: `${nodeId}:gas`,
          title: `[${nodeId}] Danger: Gas & Smoke`,
          body: `Gas & Smoke reading reached ${reading.gasValue} ADC (limit > ${thresholds.gasLimit}).`,
        });
      }

      if (
        enabledSensors.climate !== false &&
        reading.temperature !== null &&
        reading.temperature > thresholds.tempLimit
      ) {
        alertsToNotify.push({
          key: `${nodeId}:temperature`,
          title: `[${nodeId}] Danger: High Temperature`,
          body: `Temperature reached ${reading.temperature.toFixed(1)}°C (limit > ${thresholds.tempLimit}°C).`,
        });
      }

      if (enabledSensors.floor !== false && reading.isWet === true) {
        alertsToNotify.push({
          key: `${nodeId}:water`,
          title: `[${nodeId}] Danger: Wet Floor Leak`,
          body: "Floor moisture sensor triggered: Wet Floor Leak detected.",
        });
      }

      if (
        enabledSensors.dustbin !== false &&
        reading.dustbinPct !== null &&
        reading.dustbinPct >= thresholds.dustbinLimit
      ) {
        alertsToNotify.push({
          key: `${nodeId}:dustbin`,
          title: `[${nodeId}] Danger: Smart Dustbin Full`,
          body: `Smart Dustbin level reached ${reading.dustbinPct}% (limit >= ${thresholds.dustbinLimit}%).`,
        });
      }

      if (alertsToNotify.length === 0) return;

      let anyFired = false;

      for (const item of alertsToNotify) {
        const lastFired = lastAlertAtRef.current[item.key] ?? 0;
        if (now - lastFired < ALERT_COOLDOWN_MS) {
          continue;
        }

        lastAlertAtRef.current[item.key] = now;
        anyFired = true;

        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification(item.title, {
              body: item.body,
              tag: `kitchen-alert-${item.key}`,
            });
          } catch {
            // Ignore environments where Notification constructor is restricted
          }
        }
      }

      if (anyFired && soundEnabledRef.current) {
        void playAlertBeep();
      }
    },
    []
  );

  const fetchNodes = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/nodes", {
        method: "GET",
        cache: "no-store",
        signal,
      });
      if (!res.ok) return;
      const data = (await res.json()) as NodesApiResponse;
      if (Array.isArray(data.nodes)) {
        setNodes(data.nodes);
        if (data.nodes.length > 0) {
          setSelectedNodeId((prev) =>
            data.nodes.some((n) => n.nodeId === prev)
              ? prev
              : data.nodes[0].nodeId
          );
        }
      }
    } catch {
      // Ignore abort or transient node fetch errors
    } finally {
      setNodesLoaded(true);
    }
  }, []);

  const fetchTelemetry = useCallback(
    async (nodeIdOverride?: string, signal?: AbortSignal) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;

      const targetNodeId = nodeIdOverride ?? selectedNodeRef.current;

      try {
        const res = await fetch(
          `/api/sensors?nodeId=${encodeURIComponent(targetNodeId)}`,
          {
            method: "GET",
            cache: "no-store",
            signal,
          }
        );

        if (!res.ok) {
          throw new Error(`API returned ${res.status}`);
        }

        const data = (await res.json()) as SensorsApiResponse;

        if (targetNodeId !== selectedNodeRef.current) {
          return;
        }

        const currentNow = Date.now();
        setNowMs(currentNow);
        setNodeMeta(data.nodeMeta ?? null);
        setLatest(data.latest ?? null);
        setReadings(Array.isArray(data.readings) ? data.readings : []);
        setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
        setError(null);

        if (data.nodeMeta?.lastSeen) {
          setNodes((prev) =>
            prev.map((n) =>
              n.nodeId === targetNodeId
                ? {
                    ...n,
                    lastSeen: data.nodeMeta?.lastSeen ?? n.lastSeen,
                  }
                : n
            )
          );
        }

        const thresholdsForAlerts =
          data.nodeMeta?.thresholds ?? DEFAULT_NODE_THRESHOLDS;
        const enabledForAlerts =
          data.nodeMeta?.enabledSensors ?? DEFAULT_ENABLED_SENSORS;
        const offlineNow = isNodeOffline(
          data.nodeMeta?.lastSeen ?? null,
          currentNow
        );

        if (data.latest && !offlineNow) {
          triggerAlertsIfNeeded(
            data.latest,
            targetNodeId,
            thresholdsForAlerts,
            enabledForAlerts
          );
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(
            err instanceof Error ? err.message : "Failed to fetch sensor data"
          );
        }
      } finally {
        inFlightRef.current = false;
        setIsLoading(false);
      }
    },
    [triggerAlertsIfNeeded]
  );

  useEffect(() => {
    const controller = new AbortController();

    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      if (typeof window === "undefined" || !("Notification" in window)) {
        setNotificationPermission("unsupported");
      } else {
        setNotificationPermission(Notification.permission);
      }
      void fetchNodes(controller.signal);
    });

    const clockId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 5000);

    return () => {
      controller.abort();
      window.clearInterval(clockId);
    };
  }, [fetchNodes]);

  useEffect(() => {
    const controller = new AbortController();
    inFlightRef.current = false;

    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setIsLoading(true);
      void fetchTelemetry(selectedNodeId, controller.signal);
    });

    const intervalId = window.setInterval(() => {
      void fetchTelemetry(selectedNodeId, controller.signal);
    }, POLL_INTERVAL_MS);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [selectedNodeId, fetchTelemetry]);

  const handleEnableAlerts = async () => {
    await unlockAudioContext();
    soundEnabledRef.current = true;
    setSoundEnabled(true);

    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationPermission("unsupported");
    } else if (Notification.permission === "default") {
      try {
        const perm = await Notification.requestPermission();
        setNotificationPermission(perm);
      } catch {
        setNotificationPermission(Notification.permission);
      }
    } else {
      setNotificationPermission(Notification.permission);
    }

    if (latest && !offline) {
      triggerAlertsIfNeeded(
        latest,
        selectedNodeId,
        activeThresholds,
        activeEnabledSensors
      );
    }
  };

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    if (next) {
      await unlockAudioContext();
    }
    soundEnabledRef.current = next;
    setSoundEnabled(next);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const handleNodeCreated = (newNode: KitchenNode) => {
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(newNode.nodeId);
  };

  const handleNodeUpdated = (updatedNode: KitchenNode) => {
    setNodes((prev) =>
      prev.map((n) => (n._id === updatedNode._id ? updatedNode : n))
    );
    setNodeMeta((prev) =>
      prev
        ? {
            ...prev,
            name: updatedNode.name,
            location: updatedNode.location,
            thresholds: updatedNode.thresholds,
            enabledSensors: updatedNode.enabledSensors,
          }
        : prev
    );
  };

  const handleDeleteNode = async (node: KitchenNode) => {
    const res = await fetch(`/api/nodes/${encodeURIComponent(node._id)}`, {
      method: "DELETE",
    });

    if (!res.ok) return;

    setNodes((prev) => {
      const remaining = prev.filter((n) => n._id !== node._id);
      if (selectedNodeId === node.nodeId) {
        setSelectedNodeId(
          remaining.length > 0 ? remaining[0].nodeId : DEFAULT_NODE_ID
        );
      }
      return remaining;
    });
  };

  const activeReading = latest ?? EMPTY_BASELINE_READING;
  const evaluation = evaluateSensorStatus(
    activeReading,
    activeThresholds,
    activeEnabledSensors
  );
  const activeNodeName =
    activeNode?.name ??
    nodeMeta?.name ??
    (selectedNodeId === DEFAULT_NODE_ID ? "Main Kitchen" : selectedNodeId);
  const activeNodeLocation =
    activeNode?.location ?? nodeMeta?.location ?? "Primary Cooking Line";

  const formattedTimestamp = latest?.timestamp
    ? new Date(latest.timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : isLoading
    ? "Connecting..."
    : `Waiting for ${activeNodeName}...`;

  return (
    <div
      className="relative min-h-screen bg-slate-950 bg-cover bg-center bg-fixed"
      style={{ backgroundImage: "url('/kitchen-bg.jpg')" }}
    >
      <div className="flex min-h-screen bg-slate-950/88 backdrop-blur-sm">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          nodeCount={nodes.length}
          activeNodeName={activeNodeName}
        />

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
          <StatusBanner
            activeNodeName={activeNodeName}
            evaluation={evaluation}
            hasLiveData={latest !== null}
            isOffline={offline}
            lastSeen={effectiveLastSeen}
            isLoading={isLoading}
            error={error}
            lastUpdated={formattedTimestamp}
            soundEnabled={soundEnabled}
            notificationPermission={notificationPermission}
            onEnableAlerts={handleEnableAlerts}
            onToggleSound={handleToggleSound}
            user={user}
            isLoggingOut={isLoggingOut}
            onLogout={handleLogout}
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            showStatusBanner={activeTab === "dashboard"}
          />

          {activeTab === "dashboard" && (
            <>
              <NodeManagerBar
                nodes={nodes}
                nodesLoaded={nodesLoaded}
                selectedNodeId={selectedNodeId}
                onSelectNode={setSelectedNodeId}
                onOpenAddModal={() => setIsAddModalOpen(true)}
                onOpenSettingsModal={() => setActiveTab("settings")}
                onDeleteNode={handleDeleteNode}
              />

              <SensorCards
                reading={activeReading}
                evaluation={evaluation}
                thresholds={activeThresholds}
                enabledSensors={activeEnabledSensors}
                isOffline={offline}
              />

              <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <SensorChart
                  readings={readings}
                  isLoading={isLoading}
                  thresholds={activeThresholds}
                />
                <AlertHistoryTable
                  alerts={alerts}
                  isLoading={isLoading}
                  nodeId={selectedNodeId}
                  nodeName={activeNodeName}
                  nodeLocation={activeNodeLocation}
                />
              </section>

              <DeveloperTestPanel
                selectedNodeId={selectedNodeId}
                activeNode={activeNode}
                onSimulated={() => fetchTelemetry(selectedNodeId)}
              />
            </>
          )}

          {activeTab === "settings" && (
            <NodeSettingsView
              nodes={nodes}
              activeNode={activeNode}
              onSelectNode={setSelectedNodeId}
              onNodeUpdated={handleNodeUpdated}
            />
          )}

          {activeTab === "nodes" && (
            <ManageNodesView
              nodes={nodes}
              selectedNodeId={selectedNodeId}
              nowMs={nowMs}
              onSelectAndOpenDashboard={(nodeId) => {
                setSelectedNodeId(nodeId);
                setActiveTab("dashboard");
              }}
              onSelectAndOpenSettings={(nodeId) => {
                setSelectedNodeId(nodeId);
                setActiveTab("settings");
              }}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onDeleteNode={handleDeleteNode}
            />
          )}
        </div>
      </main>
      </div>

      {isAddModalOpen && (
        <AddNodeModal
          isOpen={isAddModalOpen}
          suggestedNodeId={suggestedNodeId}
          onClose={() => setIsAddModalOpen(false)}
          onNodeCreated={handleNodeCreated}
        />
      )}
    </div>
  );
}
