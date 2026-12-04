"use client";

import {
  BellOff,
  BellRing,
  ChefHat,
  LogOut,
  Menu,
  Radio,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
  WifiOff,
} from "lucide-react";
import type { SensorEvaluation } from "@/lib/thresholds";

export type NotificationPermissionState =
  | "default"
  | "granted"
  | "denied"
  | "unsupported";

export interface DashboardUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface StatusBannerProps {
  activeNodeName: string;
  evaluation: SensorEvaluation;
  hasLiveData: boolean;
  isOffline: boolean;
  lastSeen: string | null;
  isLoading: boolean;
  error: string | null;
  lastUpdated: string;
  soundEnabled: boolean;
  notificationPermission: NotificationPermissionState;
  onEnableAlerts: () => void;
  onToggleSound: () => void;
  user: DashboardUser;
  isLoggingOut: boolean;
  onLogout: () => void;
  onOpenMobileMenu?: () => void;
  showStatusBanner?: boolean;
}

function formatLastSeen(lastSeen: string | null): string {
  if (!lastSeen) return "Never connected";
  const d = new Date(lastSeen);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function StatusBanner({
  activeNodeName,
  evaluation,
  hasLiveData,
  isOffline,
  lastSeen,
  isLoading,
  error,
  lastUpdated,
  soundEnabled,
  notificationPermission,
  onEnableAlerts,
  onToggleSound,
  user,
  isLoggingOut,
  onLogout,
  onOpenMobileMenu,
  showStatusBanner = true,
}: StatusBannerProps) {
  const { anyDanger, activeHazards } = evaluation;
  const alertsOn = soundEnabled || notificationPermission === "granted";

  const handleAlertToggle = () => {
    if (!alertsOn) {
      onEnableAlerts();
    } else {
      onToggleSound();
    }
  };

  const dangerHeadline =
    activeHazards.length === 1
      ? `Action Required! ${activeHazards[0].headline} Detected in ${activeNodeName}`
      : `Action Required! ${activeHazards
          .map((h) => h.headline)
          .join(" & ")} Detected in ${activeNodeName}`;

  const bannerTone = isOffline
    ? "border-slate-700/50 bg-slate-900/75 backdrop-blur-md shadow-xl shadow-black/40"
    : anyDanger
    ? "border-rose-500/70 bg-rose-950/65 backdrop-blur-md shadow-xl shadow-rose-950/50"
    : "border-emerald-500/40 bg-emerald-950/40 backdrop-blur-md shadow-xl shadow-emerald-950/30";

  return (
    <header className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-slate-700 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-emerald-400 shadow-lg shadow-black/30 lg:hidden">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                Smart Kitchen Monitor
              </h1>

              {error ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300">
                  <WifiOff className="h-3 w-3" />
                  Connection Issue
                </span>
              ) : isOffline ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-rose-200">
                  <WifiOff className="h-3 w-3" />
                  DEVICE OFFLINE
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                  <Radio className="h-3 w-3 animate-pulse text-emerald-400" />
                  {isLoading && !hasLiveData ? "Connecting..." : "Live"}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Monitoring{" "}
              <span className="font-medium text-slate-200">
                {activeNodeName}
              </span>{" "}
              • Updated <span className="text-slate-300">{lastUpdated}</span>
            </p>
          </div>
        </div>

        {/* Enable Alerts Toggle + User Logout */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleAlertToggle}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              alertsOn && soundEnabled
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                : alertsOn && !soundEnabled
                ? "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600"
                : "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
          >
            {alertsOn && soundEnabled ? (
              <>
                <BellRing className="h-4 w-4 text-emerald-400" />
                <span>Alerts Enabled</span>
              </>
            ) : alertsOn && !soundEnabled ? (
              <>
                <BellOff className="h-4 w-4 text-slate-400" />
                <span>Sound Muted</span>
              </>
            ) : (
              <>
                <BellRing className="h-4 w-4 text-amber-300" />
                <span>Enable Alerts</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-slate-700/50 bg-slate-900/75 px-3 py-1.5 backdrop-blur-md">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
              <UserIcon className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-medium text-slate-200">
              {user.name}
            </span>
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              title={`Sign out (${user.email})`}
              className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{isLoggingOut ? "..." : "Logout"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Big Human-Friendly Status Banner */}
      {showStatusBanner && (
      <div
        role="status"
        aria-live="polite"
        className={`relative overflow-hidden rounded-2xl border p-6 transition-all duration-300 ${bannerTone}`}
      >
        {!isOffline && anyDanger && (
          <div className="pointer-events-none absolute inset-0 animate-pulse bg-rose-500/10" />
        )}

        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4 sm:items-center">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${
                isOffline
                  ? "border-rose-500/40 bg-slate-800 text-rose-300"
                  : anyDanger
                  ? "animate-pulse border-rose-400/50 bg-rose-500/25 text-rose-200"
                  : "border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
              }`}
            >
              {isOffline ? (
                <WifiOff className="h-8 w-8" />
              ) : anyDanger ? (
                <ShieldAlert className="h-8 w-8" />
              ) : (
                <ShieldCheck className="h-8 w-8" />
              )}
            </div>

            <div className="space-y-1">
              <h2
                className={`text-xl font-bold tracking-tight sm:text-2xl ${
                  isOffline
                    ? "text-slate-100"
                    : anyDanger
                    ? "text-rose-100"
                    : "text-emerald-100"
                }`}
              >
                {isOffline
                  ? `Device Offline — ${activeNodeName} is not reporting`
                  : anyDanger
                  ? dangerHeadline
                  : "Everything is Safe — No action needed"}
              </h2>

              {isOffline ? (
                <p className="text-sm text-slate-300">
                  No live data received in the last 30 seconds (last seen:{" "}
                  <span className="font-mono text-slate-200">
                    {formatLastSeen(lastSeen)}
                  </span>
                  ). Check ESP32 power &amp; Wi-Fi before relying on sensor
                  cards below.
                </p>
              ) : anyDanger ? (
                <div className="space-y-1 pt-0.5">
                  {activeHazards.map((hazard) => (
                    <p
                      key={hazard.id}
                      className="text-sm font-medium text-rose-200"
                    >
                      • {hazard.instruction}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-emerald-200/80">
                  {!hasLiveData && !isLoading
                    ? `Waiting for sensor readings from ${activeNodeName}.`
                    : `All kitchen safety checks in ${activeNodeName} are normal.`}
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                isOffline
                  ? "border-rose-500/50 bg-rose-500/20 text-rose-200"
                  : anyDanger
                  ? "animate-pulse border-rose-400/60 bg-rose-500/25 text-rose-100"
                  : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isOffline
                    ? "bg-rose-400"
                    : anyDanger
                    ? "bg-rose-300"
                    : "bg-emerald-400"
                }`}
              />
              {isOffline
                ? "DEVICE OFFLINE"
                : anyDanger
                ? "Action Required"
                : "All Clear"}
            </span>
          </div>
        </div>
      </div>
      )}
    </header>
  );
}
