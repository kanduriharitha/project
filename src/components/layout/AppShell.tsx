"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Compass,
  GitMerge,
  LayoutDashboard,
  MapPin,
  Menu,
  Package,
  RotateCcw,
  Search,
  ShieldAlert,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { formatDateTime } from "@/lib/utils/format";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Live Emergency Map", href: "/map", icon: MapPin },
  { label: "Weather Intelligence", href: "/weather", icon: CloudRain },
  { label: "Supply Inventory", href: "/inventory", icon: Package },
  { label: "Suppliers", href: "/suppliers", icon: Users },
  { label: "Vehicles & Fleet", href: "/vehicles", icon: Truck },
  { label: "Relief Requests", href: "/requests", icon: AlertTriangle },
  { label: "AI Command Center", href: "/agents", icon: Bot },
  { label: "Coordination Center", href: "/coordination", icon: GitMerge },
  { label: "Analytics & Reports", href: "/analytics", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    aiStatus,
    resetDemoData,
    markNotificationRead,
    markAllNotificationsRead,
  } = useResQFlow();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [disclaimerDismissed, setDisclaimerDismissed] = useState(false);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];

    const results: Array<{
      id: string;
      title: string;
      category: string;
      href: string;
    }> = [];

    for (const req of state.requests) {
      if (
        req.id.toLowerCase().includes(q) ||
        req.affectedLocation.name.toLowerCase().includes(q) ||
        req.requiredCategory.toLowerCase().includes(q)
      ) {
        results.push({
          id: req.id,
          title: `${req.id} · ${req.affectedLocation.name} (${req.requiredCategory})`,
          category: "Relief Request",
          href: "/requests",
        });
      }
    }

    for (const item of state.inventory) {
      if (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.warehouseName.toLowerCase().includes(q)
      ) {
        results.push({
          id: item.id,
          title: `${item.name} · ${item.quantity} ${item.unit}`,
          category: "Inventory",
          href: "/inventory",
        });
      }
    }

    for (const sup of state.suppliers) {
      if (
        sup.name.toLowerCase().includes(q) ||
        sup.location.name.toLowerCase().includes(q)
      ) {
        results.push({
          id: sup.id,
          title: `${sup.name} (${sup.location.name})`,
          category: "Supplier",
          href: "/suppliers",
        });
      }
    }

    for (const veh of state.vehicles) {
      if (
        veh.registrationCode.toLowerCase().includes(q) ||
        veh.type.toLowerCase().includes(q) ||
        veh.currentLocation.name.toLowerCase().includes(q)
      ) {
        results.push({
          id: veh.id,
          title: `${veh.registrationCode} · ${veh.type}`,
          category: "Vehicle",
          href: "/vehicles",
        });
      }
    }

    return results.slice(0, 8);
  }, [searchQuery, state.inventory, state.requests, state.suppliers, state.vehicles]);

  const currentPageTitle =
    NAV_ITEMS.find((n) => n.href === pathname)?.label ?? "ResQFlow AI";

  return (
    <div className="flex min-h-screen bg-navy-950 text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-navy-700/70 bg-navy-900/95 backdrop-blur transition-all duration-200 lg:static ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${sidebarCollapsed ? "lg:w-20" : "lg:w-64"} w-64`}
      >
        <div className="flex h-16 items-center justify-between border-b border-navy-700/70 px-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 overflow-hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-teal-500 text-navy-950 shadow-glow">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-wider text-white">
                  RESQFLOW AI
                </p>
                <p className="truncate text-[10px] font-medium text-cyan-400">
                  RELIEF COORDINATION
                </p>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={
              sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
            }
            className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30"
                    : "text-slate-300 hover:bg-navy-800/80 hover:text-white"
                } ${sidebarCollapsed ? "lg:justify-center lg:px-2" : ""}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-cyan-400" : "text-slate-400"
                  }`}
                />
                {!sidebarCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {!sidebarCollapsed && (
          <div className="border-t border-navy-700/70 p-3">
            <div className="rounded-lg border border-navy-700 bg-navy-850 p-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-teal-300">
                <Activity className="h-3.5 w-3.5" />
                <span>AI Engine Status</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                {aiStatus.configured
                  ? `Gemini connected (${aiStatus.model})`
                  : "Rule-based deterministic fallback active (no API key)"}
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-navy-700/70 bg-navy-900/90 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-navy-700 p-2 text-slate-300 hover:bg-navy-800 hover:text-white lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-sm font-semibold text-white sm:text-base">
                  {currentPageTitle}
                </h1>
                <p className="hidden text-[11px] text-slate-400 sm:block">
                  Intelligent Coordination. Faster Relief. Safer Communities.
                </p>
              </div>
            </div>

            {/* Global Search */}
            <div className="relative hidden max-w-sm flex-1 md:block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search requests, supplies, suppliers, vehicles..."
                aria-label="Global platform search"
                className="w-full rounded-lg border border-navy-700 bg-navy-950/80 py-1.5 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
                  {searchResults.map((res) => (
                    <button
                      key={`${res.category}-${res.id}`}
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        router.push(res.href);
                      }}
                      className="flex w-full items-center justify-between border-b border-navy-700/50 px-3.5 py-2.5 text-left text-xs hover:bg-navy-800 last:border-b-0"
                    >
                      <span className="truncate font-medium text-white">
                        {res.title}
                      </span>
                      <span className="ml-2 shrink-0 rounded bg-navy-700 px-2 py-0.5 text-[10px] text-cyan-300">
                        {res.category}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              <span
                title="Hackathon prototype using demonstration data persisted locally in this browser."
                className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/40 bg-orange-500/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-orange-300"
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>DEMO MODE</span>
              </span>

              {/* Notifications Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen((o) => !o);
                    setProfileOpen(false);
                  }}
                  aria-label="Toggle notifications panel"
                  className="relative rounded-lg border border-navy-700 bg-navy-850 p-2 text-slate-300 hover:bg-navy-800 hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
                    <div className="flex items-center justify-between border-b border-navy-700 px-4 py-2.5">
                      <span className="text-xs font-semibold text-white">
                        Operational Alerts ({unreadCount} unread)
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] text-cyan-400 hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {state.notifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-slate-400">
                          No operational notifications.
                        </p>
                      ) : (
                        state.notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotificationsOpen(false);
                              if (n.href) router.push(n.href);
                            }}
                            className={`w-full border-b border-navy-700/50 px-4 py-3 text-left transition-colors hover:bg-navy-800 last:border-b-0 ${
                              n.read ? "opacity-65" : "bg-navy-800/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">
                                {n.title}
                              </span>
                              {!n.read && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {n.description}
                            </p>
                            <p className="mt-1 text-[10px] text-slate-500">
                              {formatDateTime(n.timestamp)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotificationsOpen(false);
                  }}
                  aria-label="Open operator profile menu"
                  className="flex items-center gap-2 rounded-lg border border-navy-700 bg-navy-850 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-navy-800"
                >
                  <UserCheck className="h-4 w-4 text-teal-400" />
                  <span className="hidden sm:inline">Demo Ops Lead</span>
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl border border-navy-700 bg-navy-850 p-3 shadow-panel">
                    <p className="text-xs font-semibold text-white">
                      Demo Relief Coordinator
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Authorized Human-in-the-Loop Role (Prototype)
                    </p>
                    <div className="my-2.5 border-t border-navy-700/70" />
                    <p className="text-[11px] text-slate-400">
                      Changes persist in your browser&apos;s localStorage only and
                      do not synchronize across users.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setProfileOpen(false);
                      }}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-orange-500/40 bg-orange-500/15 px-3 py-1.5 text-xs font-medium text-orange-300 hover:bg-orange-500/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Demo Dataset
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Safety & Demo Prototype Banner */}
          {!disclaimerDismissed && (
            <div className="flex items-center justify-between gap-3 border-t border-orange-500/25 bg-orange-500/10 px-4 py-1.5 text-[11px] text-orange-200 sm:px-6">
              <p className="leading-snug">
                <strong>HACKATHON PROTOTYPE — DEMONSTRATION DATA:</strong>{" "}
                Locations (Chittoor/Tirupati region), stock, vehicles, and road
                reports are fictional samples stored locally in your browser.
                Not a certified emergency dispatch system; human operator
                approval is mandatory for all actions.
              </p>
              <button
                type="button"
                onClick={() => setDisclaimerDismissed(true)}
                aria-label="Hide prototype disclaimer banner"
                className="shrink-0 rounded p-0.5 text-orange-300 hover:bg-orange-500/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>

      <ToastContainer />
    </div>
  );
}
