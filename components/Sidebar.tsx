"use client";

import {
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Cpu,
  LayoutDashboard,
  SlidersHorizontal,
  X,
} from "lucide-react";

export type DashboardTab = "dashboard" | "settings" | "nodes";

interface SidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  nodeCount: number;
  activeNodeName: string;
}

const NAV_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Live Dashboard", icon: LayoutDashboard },
  { id: "settings", label: "Node Settings", icon: SlidersHorizontal },
  { id: "nodes", label: "Manage Nodes", icon: Cpu },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  nodeCount,
  activeNodeName,
}: SidebarProps) {
  const handleNavClick = (tab: DashboardTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-700/50 bg-slate-900/75 backdrop-blur-md transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${isCollapsed ? "w-64 lg:w-20" : "w-64"}`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <ChefHat className="h-5 w-5" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">
                  KitchenGuard
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  IoT Safety Monitor
                </p>
              </div>
            )}
          </div>

          {/* Mobile Close */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Desktop Collapse Toggle */}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden cursor-pointer rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 transition hover:border-slate-700 hover:text-white lg:inline-flex"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={isCollapsed ? item.label : undefined}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                  isActive
                    ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 shadow-sm shadow-emerald-950/30"
                    : "border border-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/70 hover:text-slate-100"
                } ${isCollapsed ? "lg:justify-center lg:px-2" : ""}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-emerald-400" : "text-slate-400"
                  }`}
                />
                <span className={isCollapsed ? "lg:hidden" : "flex-1 truncate"}>
                  {item.label}
                </span>
                {item.id === "nodes" && !isCollapsed && (
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {nodeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Kitchen Footer Pill */}
        <div className="border-t border-slate-700/50 p-3">
          <div
            className={`rounded-xl border border-slate-700/50 bg-slate-950/50 p-3 ${
              isCollapsed ? "lg:flex lg:justify-center lg:p-2" : ""
            }`}
          >
            {isCollapsed ? (
              <span
                title={`Active: ${activeNodeName}`}
                className="hidden h-2.5 w-2.5 rounded-full bg-emerald-400 lg:inline-block"
              />
            ) : (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Selected Kitchen
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-200">
                  {activeNodeName}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
