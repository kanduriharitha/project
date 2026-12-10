"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  CloudRain,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useResQFlow } from "@/context/ResQFlowContext";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { SUPPLY_CATEGORIES, MONITORED_LOCATIONS } from "@/lib/data/seedData";
import { evaluateWeatherRisk } from "@/lib/services/weatherService";
import { rankReliefRequests } from "@/lib/services/priorityEngine";
import { formatDateTime } from "@/lib/utils/format";
import type { WeatherSnapshot } from "@/types";

const CHART_COLORS = [
  "#22d3ee",
  "#2dd4bf",
  "#f97316",
  "#38bdf8",
  "#a78bfa",
  "#34d399",
];

export default function OverviewDashboardPage() {
  const { state, aiStatus } = useResQFlow();
  const [weatherPreview, setWeatherPreview] = useState<WeatherSnapshot | null>(
    null
  );
  const [weatherLoading, setWeatherLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const primaryLoc = MONITORED_LOCATIONS[0];
    fetch(
      `/api/weather?lat=${primaryLoc.lat}&lng=${primaryLoc.lng}&name=${encodeURIComponent(primaryLoc.name)}&district=${encodeURIComponent(primaryLoc.district)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WeatherSnapshot | null) => {
        if (mounted) setWeatherPreview(data);
      })
      .catch(() => {
        if (mounted) setWeatherPreview(null);
      })
      .finally(() => {
        if (mounted) setWeatherLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const metrics = useMemo(() => {
    const activeIncidents = state.incidents.filter(
      (i) => i.status !== "Contained"
    ).length;
    const uniqueLocations = new Set(
      state.requests
        .filter((r) => r.status !== "Delivered" && r.status !== "Cancelled")
        .map((r) => r.affectedLocation.name)
    ).size;
    const totalSupplyUnits = state.inventory.reduce(
      (sum, i) => sum + i.quantity,
      0
    );
    const lowStockCount = state.inventory.filter(
      (i) => i.quantity <= i.lowStockThreshold
    ).length;
    const activeVehicles = state.vehicles.filter(
      (v) => v.status === "In Transit" || v.status === "Assigned"
    ).length;
    const pendingOrders = state.requests.filter(
      (r) =>
        r.status === "Pending" ||
        r.status === "Approved" ||
        r.status === "Assigned"
    ).length;
    const completedDeliveries = state.requests.filter(
      (r) => r.status === "Delivered"
    ).length;

    return {
      activeIncidents,
      uniqueLocations,
      totalSupplyUnits,
      lowStockCount,
      activeVehicles,
      pendingOrders,
      completedDeliveries,
    };
  }, [state]);

  const weatherRisk = useMemo(
    () => evaluateWeatherRisk(weatherPreview, state.weatherRules),
    [weatherPreview, state.weatherRules]
  );

  const supplyDistributionData = useMemo(() => {
    return SUPPLY_CATEGORIES.map((category) => {
      const total = state.inventory
        .filter((item) => item.category === category)
        .reduce((sum, item) => sum + item.quantity, 0);
      return {
        category: category.replace(" ", "\n"),
        shortName: category.split(" ")[0],
        fullCategory: category,
        units: total,
      };
    });
  }, [state.inventory]);

  const deliveryPerformanceData = useMemo(() => {
    const statuses = [
      "Pending",
      "Approved",
      "Assigned",
      "In Transit",
      "Delivered",
      "Cancelled",
    ] as const;
    return statuses
      .map((status) => ({
        name: status,
        value: state.requests.filter((r) => r.status === status).length,
      }))
      .filter((entry) => entry.value > 0);
  }, [state.requests]);

  const responseTrendsData = useMemo(() => {
    // Aggregate requests & affected people chronologically by hour/day bucket from the store
    const sorted = [...state.requests].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );
    let cumulativeDemand = 0;
    let cumulativeDelivered = 0;
    return sorted.map((req) => {
      cumulativeDemand += req.quantity;
      if (req.status === "Delivered") {
        cumulativeDelivered += req.quantity;
      }
      return {
        label: req.id.replace("REQ-DEMO-", "R"),
        location: req.affectedLocation.name,
        requestedUnits: req.quantity,
        peopleAffected: req.peopleAffected,
        cumulativeDemand,
        cumulativeDelivered,
      };
    });
  }, [state.requests]);

  const topPriorityRequests = useMemo(() => {
    return rankReliefRequests({
      requests: state.requests,
      inventory: state.inventory,
      suppliers: state.suppliers,
      reliefCentres: state.reliefCentres,
      roadHazards: state.roadHazards,
      weights: state.priorityWeights,
    }).slice(0, 3);
  }, [state]);

  const statCards = [
    {
      label: "Active Incidents",
      value: metrics.activeIncidents,
      sub: `${state.incidents.length} total monitored (Demo)`,
      icon: AlertTriangle,
      accent: "text-orange-400",
      bg: "bg-orange-500/15",
      href: "/map",
    },
    {
      label: "Affected Locations",
      value: metrics.uniqueLocations,
      sub: "Chittoor & Tirupati region",
      icon: MapPin,
      accent: "text-cyan-400",
      bg: "bg-cyan-500/15",
      href: "/map",
    },
    {
      label: "Available Supply Units",
      value: metrics.totalSupplyUnits.toLocaleString(),
      sub: `${metrics.lowStockCount} item(s) low stock`,
      icon: Package,
      accent: "text-teal-400",
      bg: "bg-teal-500/15",
      href: "/inventory",
    },
    {
      label: "Active Delivery Vehicles",
      value: `${metrics.activeVehicles} / ${state.vehicles.length}`,
      sub: "Simulated fleet positions",
      icon: Truck,
      accent: "text-sky-400",
      bg: "bg-sky-500/15",
      href: "/vehicles",
    },
    {
      label: "Pending Relief Orders",
      value: metrics.pendingOrders,
      sub: "Awaiting coordination/dispatch",
      icon: Activity,
      accent: "text-orange-300",
      bg: "bg-orange-500/10",
      href: "/requests",
    },
    {
      label: "Completed Deliveries",
      value: metrics.completedDeliveries,
      sub: "Confirmed by operator",
      icon: CheckCircle2,
      accent: "text-emerald-400",
      bg: "bg-emerald-500/15",
      href: "/analytics",
    },
    {
      label: "Weather Alert Status",
      value: weatherLoading ? "..." : weatherRisk.riskLevel,
      sub: weatherPreview?.available
        ? `Open-Meteo · ${weatherPreview.location.name}`
        : "Open-Meteo unavailable / fallback",
      icon: CloudRain,
      accent:
        weatherRisk.riskLevel === "High"
          ? "text-orange-400"
          : "text-cyan-300",
      bg: "bg-cyan-500/10",
      href: "/weather",
    },
    {
      label: "AI Agent Executions",
      value: state.agentLogs.length,
      sub: aiStatus.configured ? `Gemini (${aiStatus.model})` : "Rule-based fallback",
      icon: Bot,
      accent: "text-teal-300",
      bg: "bg-teal-500/10",
      href: "/agents",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Action Hero Strip */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-navy-700/80 bg-gradient-to-r from-navy-850 via-navy-800/80 to-navy-850 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="cyan">Andhra Pradesh Demo Corridor</Badge>
            <Badge variant="warning">Human-in-the-Loop Required</Badge>
          </div>
          <h2 className="mt-2 text-lg font-semibold text-white sm:text-xl">
            Emergency Relief Operations Overview
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Real-time decision support combining Open-Meteo weather telemetry,
            supply inventory matching, road hazard checks, and multi-agent
            coordination.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/coordination"
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 transition hover:bg-cyan-400"
          >
            <ShieldCheck className="h-4 w-4" />
            Launch Coordination Workflow
          </Link>
          <Link
            href="/agents"
            className="inline-flex items-center gap-2 rounded-lg border border-navy-600 bg-navy-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-navy-700"
          >
            <Bot className="h-4 w-4 text-teal-400" />
            AI Command Center
          </Link>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="group">
              <Card className="h-full p-4 transition-colors group-hover:border-cyan-500/50">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      {card.label}
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tracking-tight text-white">
                      {card.value}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {card.sub}
                    </p>
                  </div>
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.bg} ${card.accent}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Supply Distribution */}
        <Card className="lg:col-span-1">
          <CardHeader
            title="Supply Distribution"
            subtitle="Available units by relief category (store data)"
          />
          <div className="h-64 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplyDistributionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#172b52" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#172b52" }}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#172b52" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1830",
                    borderColor: "#203969",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="units" name="Units" radius={[6, 6, 0, 0]}>
                  {supplyDistributionData.map((entry, idx) => (
                    <Cell
                      key={entry.fullCategory}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Delivery Performance */}
        <Card className="lg:col-span-1">
          <CardHeader
            title="Delivery Performance"
            subtitle="Relief request status breakdown"
          />
          <div className="h-64 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={deliveryPerformanceData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {deliveryPerformanceData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1830",
                    borderColor: "#203969",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "11px", color: "#cbd5e1" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Emergency Response Trends */}
        <Card className="lg:col-span-1">
          <CardHeader
            title="Emergency Response Trends"
            subtitle="People affected vs. requested supply volume"
          />
          <div className="h-64 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={responseTrendsData}>
                <defs>
                  <linearGradient id="cyanArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="orangeArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#172b52" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#172b52" }}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#172b52" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1830",
                    borderColor: "#203969",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="peopleAffected"
                  name="People Affected"
                  stroke="#f97316"
                  fill="url(#orangeArea)"
                />
                <Area
                  type="monotone"
                  dataKey="requestedUnits"
                  name="Requested Units"
                  stroke="#22d3ee"
                  fill="url(#cyanArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Panels: Smart Relief Priority Preview + Recent AI Agent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Smart Relief Priority Engine (Top Active)"
            subtitle="Transparent weighted decision-support ranking (human judgment required)"
            action={
              <Link
                href="/requests"
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:underline"
              >
                Open Priority Engine <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="divide-y divide-navy-700/60 p-4">
            {topPriorityRequests.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                All active relief requests have been resolved.
              </p>
            ) : (
              topPriorityRequests.map((ranked) => (
                <div
                  key={ranked.request.id}
                  className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-[11px] font-bold text-cyan-300">
                        {ranked.rank}
                      </span>
                      <span className="text-sm font-semibold text-white">
                        {ranked.request.id} ·{" "}
                        {ranked.request.affectedLocation.name}
                      </span>
                      <Badge
                        variant={
                          ranked.request.priority === "Critical"
                            ? "danger"
                            : ranked.request.priority === "High"
                              ? "warning"
                              : "cyan"
                        }
                      >
                        {ranked.request.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {ranked.request.quantity} {ranked.request.unit} of{" "}
                      {ranked.request.requiredCategory} ·{" "}
                      {ranked.request.peopleAffected} people ·{" "}
                      {ranked.nearestDistanceKm} km to hub
                    </p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-base font-bold text-cyan-300">
                      {ranked.totalScore} / 100
                    </p>
                    <p className="text-[10px] text-slate-400">Priority Score</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Recent AI Agent Activity"
            subtitle="Latest executions across the 5 coordination agents"
            action={
              <Link
                href="/agents"
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:underline"
              >
                Run Agents <Sparkles className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="divide-y divide-navy-700/60 p-4">
            {state.agentLogs.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-xs text-slate-400">
                  No agent runs recorded yet in this session.
                </p>
                <Link
                  href="/agents"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/25"
                >
                  <Bot className="h-3.5 w-3.5" />
                  Run Multi-Agent Coordinator
                </Link>
              </div>
            ) : (
              state.agentLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {log.agentDisplayName} ({log.requestId})
                    </span>
                    <Badge
                      variant={
                        log.executionMode === "gemini-ai" ? "teal" : "neutral"
                      }
                    >
                      {log.executionMode === "gemini-ai"
                        ? "Gemini AI"
                        : "Rule-Based"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {log.recommendation}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {formatDateTime(log.executedAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
