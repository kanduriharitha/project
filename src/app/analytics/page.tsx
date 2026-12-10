"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  Package,
  Truck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useResQFlow } from "@/context/ResQFlowContext";
import { SUPPLY_CATEGORIES } from "@/lib/data/seedData";
import { formatDateTime, generateCsvContent } from "@/lib/utils/format";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function AnalyticsReportsPage() {
  const { state, pushToast } = useResQFlow();
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const filteredRequests = useMemo(() => {
    return state.requests.filter((r) => {
      const createdMs = Date.parse(r.createdAt);
      if (startDate) {
        const startMs = Date.parse(`${startDate}T00:00:00Z`);
        if (!Number.isNaN(startMs) && createdMs < startMs) return false;
      }
      if (endDate) {
        const endMs = Date.parse(`${endDate}T23:59:59Z`);
        if (!Number.isNaN(endMs) && createdMs > endMs) return false;
      }
      return true;
    });
  }, [endDate, startDate, state.requests]);

  const summary = useMemo(() => {
    const delivered = filteredRequests.filter((r) => r.status === "Delivered");
    const distributedUnits = delivered.reduce((sum, r) => sum + r.quantity, 0);
    const pendingCount = filteredRequests.filter(
      (r) =>
        r.status === "Pending" ||
        r.status === "Approved" ||
        r.status === "Assigned"
    ).length;
    const nonCancelled = filteredRequests.filter(
      (r) => r.status !== "Cancelled"
    ).length;
    const completionRate =
      nonCancelled > 0
        ? Math.round((delivered.length / nonCancelled) * 100)
        : 0;

    const totalFleetCap = state.vehicles.reduce(
      (sum, v) => sum + v.maxCapacityUnits,
      0
    );
    const usedFleetCap = state.vehicles.reduce(
      (sum, v) => sum + (v.maxCapacityUnits - v.availableCapacityUnits),
      0
    );
    const utilizationPct =
      totalFleetCap > 0 ? Math.round((usedFleetCap / totalFleetCap) * 100) : 0;

    return {
      distributedUnits,
      pendingCount,
      completionRate,
      deliveredCount: delivered.length,
      totalNonCancelled: nonCancelled,
      utilizationPct,
    };
  }, [filteredRequests, state.vehicles]);

  const inventoryByCategory = useMemo(() => {
    return SUPPLY_CATEGORIES.map((category) => {
      const items = state.inventory.filter((i) => i.category === category);
      return {
        category: category.split(" ")[0],
        fullCategory: category,
        quantity: items.reduce((sum, i) => sum + i.quantity, 0),
        threshold: items.reduce((sum, i) => sum + i.lowStockThreshold, 0),
      };
    });
  }, [state.inventory]);

  const vehicleUtilizationData = useMemo(() => {
    return state.vehicles.map((v) => ({
      name: v.registrationCode.replace(" (Sim)", ""),
      allocated: v.maxCapacityUnits - v.availableCapacityUnits,
      available: v.availableCapacityUnits,
      status: v.status,
    }));
  }, [state.vehicles]);

  const downloadCsv = (filename: string, csvText: string) => {
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast({
      title: "CSV Report Exported",
      description: filename,
      variant: "success",
    });
  };

  const handleExportRequests = () => {
    const csv = generateCsvContent(
      [
        "Request ID",
        "Location",
        "District",
        "Category",
        "Quantity",
        "Unit",
        "Priority",
        "Status",
        "People Affected",
        "Created At",
        "Approved By",
      ],
      filteredRequests.map((r) => [
        r.id,
        r.affectedLocation.name,
        r.affectedLocation.district,
        r.requiredCategory,
        r.quantity,
        r.unit,
        r.priority,
        r.status,
        r.peopleAffected,
        r.createdAt,
        r.approvedByOperator ?? "",
      ])
    );
    downloadCsv("resqflow-relief-requests-demo.csv", csv);
  };

  const handleExportInventory = () => {
    const csv = generateCsvContent(
      [
        "Item ID",
        "Name",
        "Category",
        "Quantity",
        "Unit",
        "Low Stock Threshold",
        "Warehouse",
        "City",
        "Last Updated",
      ],
      state.inventory.map((i) => [
        i.id,
        i.name,
        i.category,
        i.quantity,
        i.unit,
        i.lowStockThreshold,
        i.warehouseName,
        i.warehouseLocation.name,
        i.lastUpdated,
      ])
    );
    downloadCsv("resqflow-inventory-demo.csv", csv);
  };

  const handleExportFleet = () => {
    const csv = generateCsvContent(
      [
        "Vehicle ID",
        "Code",
        "Type",
        "Status",
        "Simulated Location",
        "Assigned Request",
        "Available Capacity",
        "Max Capacity",
      ],
      state.vehicles.map((v) => [
        v.id,
        v.registrationCode,
        v.type,
        v.status,
        v.currentLocation.name,
        v.assignedRequestId ?? "",
        v.availableCapacityUnits,
        v.maxCapacityUnits,
      ])
    );
    downloadCsv("resqflow-fleet-demo.csv", csv);
  };

  return (
    <div className="space-y-6">
      {/* Date Filter & CSV Exports */}
      <Card className="p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-3 text-xs">
            <div>
              <label
                htmlFor="start-date"
                className="block font-medium text-slate-400"
              >
                From Date
              </label>
              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
              />
            </div>
            <div>
              <label
                htmlFor="end-date"
                className="block font-medium text-slate-400"
              >
                To Date
              </label>
              <input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
              />
            </div>
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                }}
                className="rounded-lg border border-navy-600 px-3 py-1.5 text-slate-300 hover:bg-navy-800"
              >
                Clear Dates
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={handleExportRequests}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 font-semibold text-navy-950 hover:bg-cyan-400"
            >
              <Download className="h-3.5 w-3.5" />
              Export Requests CSV
            </button>
            <button
              type="button"
              onClick={handleExportInventory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy-600 bg-navy-800 px-3 py-2 font-medium text-slate-200 hover:bg-navy-700"
            >
              <Download className="h-3.5 w-3.5 text-teal-400" />
              Inventory CSV
            </button>
            <button
              type="button"
              onClick={handleExportFleet}
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy-600 bg-navy-800 px-3 py-2 font-medium text-slate-200 hover:bg-navy-700"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              Fleet CSV
            </button>
          </div>
        </div>
      </Card>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Supplies Distributed</span>
            <Package className="h-4 w-4 text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {summary.distributedUnits.toLocaleString()} units
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Across {summary.deliveredCount} delivered request(s)
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Pending Requests</span>
            <Clock className="h-4 w-4 text-orange-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {summary.pendingCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Pending, Approved, or Assigned
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Delivery Completion Rate</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {summary.completionRate}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {summary.deliveredCount} of {summary.totalNonCancelled} active
            orders
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Vehicle Capacity Utilization</span>
            <Truck className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {summary.utilizationPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {state.vehicles.length} simulated fleet vehicles
          </p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Inventory by Category vs. Low-Stock Threshold"
            subtitle="Current warehouse reserves across 6 relief categories"
          />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryByCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#172b52" />
                <XAxis
                  dataKey="category"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1830",
                    borderColor: "#203969",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="quantity"
                  name="Available Units"
                  fill="#22d3ee"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="threshold"
                  name="Min Threshold"
                  fill="#f97316"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Vehicle Utilization"
            subtitle="Allocated payload vs. remaining available capacity"
          />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vehicleUtilizationData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#172b52" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1830",
                    borderColor: "#203969",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="allocated"
                  stackId="cap"
                  name="Allocated Units"
                  fill="#f97316"
                />
                <Bar
                  dataKey="available"
                  stackId="cap"
                  name="Available Capacity"
                  fill="#2dd4bf"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Emergency Response History Table */}
      <Card>
        <CardHeader
          title={`Emergency Response History (${filteredRequests.length})`}
          subtitle="Filtered by selected date window (DEMONSTRATION DATA)"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 bg-navy-900/70 text-slate-400">
              <tr>
                <th className="px-4 py-3">Request ID</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Supply &amp; Qty</th>
                <th className="px-4 py-3">People Affected</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Operator Approval</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-700/50">
              {filteredRequests.map((r) => (
                <tr key={r.id} className="hover:bg-navy-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-white">
                    {r.id}
                  </td>
                  <td className="px-4 py-3 text-slate-200">
                    {r.affectedLocation.name}
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    {r.quantity} {r.unit} · {r.requiredCategory}
                  </td>
                  <td className="px-4 py-3 text-slate-200">
                    {r.peopleAffected}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        r.status === "Delivered"
                          ? "success"
                          : r.status === "In Transit"
                            ? "cyan"
                            : r.status === "Cancelled"
                              ? "danger"
                              : "warning"
                      }
                    >
                      {r.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    {r.approvedByOperator ?? "Pending approval"}
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {formatDateTime(r.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
