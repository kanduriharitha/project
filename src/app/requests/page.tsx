"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  GitMerge,
  Plus,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import { MONITORED_LOCATIONS, SUPPLY_CATEGORIES } from "@/lib/data/seedData";
import { rankReliefRequests } from "@/lib/services/priorityEngine";
import { formatDateTime, sanitizeInput } from "@/lib/utils/format";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type {
  RankedReliefRequest,
  ReliefRequest,
  RequestPriority,
  RequestStatus,
  SupplyCategory,
} from "@/types";

const STATUS_OPTIONS: RequestStatus[] = [
  "Pending",
  "Approved",
  "Assigned",
  "In Transit",
  "Delivered",
  "Cancelled",
];

const PRIORITY_OPTIONS: RequestPriority[] = [
  "Critical",
  "High",
  "Medium",
  "Low",
];

export default function ReliefRequestsPage() {
  const {
    state,
    createReliefRequest,
    updateRequestStatus,
    updatePriorityWeights,
  } = useResQFlow();

  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedRequest, setSelectedRequest] = useState<ReliefRequest | null>(
    null
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [showWeightControls, setShowWeightControls] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    locationName: "Srikalahasti",
    requiredCategory: "Drinking water" as SupplyCategory,
    quantity: "250",
    unit: "canisters",
    priority: "High" as RequestPriority,
    peopleAffected: "400",
    hasRoadAccessConstraint: false,
    accessConstraints: "",
    notes: "",
  });

  const rankedActive = useMemo(() => {
    return rankReliefRequests({
      requests: state.requests,
      inventory: state.inventory,
      suppliers: state.suppliers,
      reliefCentres: state.reliefCentres,
      roadHazards: state.roadHazards,
      weights: state.priorityWeights,
    });
  }, [state]);

  const rankedMap = useMemo(
    () => new Map(rankedActive.map((r) => [r.request.id, r])),
    [rankedActive]
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === "All") return state.requests;
    return state.requests.filter((r) => r.status === statusFilter);
  }, [state.requests, statusFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(form.quantity);
    const people = Number(form.peopleAffected);
    const cleanUnit = sanitizeInput(form.unit, 30);

    if (Number.isNaN(qty) || qty <= 0) {
      setFormError("Quantity must be greater than zero.");
      return;
    }
    if (Number.isNaN(people) || people < 1) {
      setFormError("People affected must be at least 1.");
      return;
    }
    if (!cleanUnit) {
      setFormError("Unit of measure is required.");
      return;
    }

    const loc =
      MONITORED_LOCATIONS.find((l) => l.name === form.locationName) ??
      MONITORED_LOCATIONS[0];

    const created = createReliefRequest({
      affectedLocation: loc,
      requiredCategory: form.requiredCategory,
      quantity: Math.round(qty),
      unit: cleanUnit,
      priority: form.priority,
      status: "Pending",
      peopleAffected: Math.round(people),
      hasRoadAccessConstraint: form.hasRoadAccessConstraint,
      accessConstraints:
        sanitizeInput(form.accessConstraints, 240) ||
        "No specific road constraint noted (field verification required).",
      notes: sanitizeInput(form.notes, 300) || "Demo relief request.",
    });

    setSelectedRequest(created);
    setCreateOpen(false);
    setFormError(null);
  };

  const selectedRanked: RankedReliefRequest | undefined = selectedRequest
    ? rankedMap.get(selectedRequest.id)
    : rankedActive[0];

  const activeRequestForDetail =
    selectedRequest ?? selectedRanked?.request ?? state.requests[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="cyan">Smart Relief Priority Engine Active</Badge>
            <Badge variant="warning">
              Ranking Assists — Never Replaces Human Judgment
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Create relief orders, inspect transparent priority score breakdowns,
            and advance requests to the Coordination Center.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowWeightControls((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-600 bg-navy-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-navy-700"
          >
            <Sliders className="h-3.5 w-3.5 text-cyan-400" />
            Configure Priority Weights
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            New Relief Request
          </button>
        </div>
      </div>

      {/* Configurable Priority Weights Panel */}
      {showWeightControls && (
        <Card className="p-4">
          <div className="flex items-center justify-between border-b border-navy-700/60 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Smart Relief Priority Engine — Configurable Weights
              </h2>
              <p className="text-[11px] text-slate-400">
                Weights are automatically normalized to 100% when scoring active
                requests.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
            {(
              [
                ["urgencyWeight", "Reported Urgency"],
                ["peopleAffectedWeight", "People Affected"],
                ["supplyAvailabilityWeight", "Supply Availability"],
                ["distanceWeight", "Hub Proximity"],
                ["accessConstraintWeight", "Access Constraints"],
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className="rounded-lg border border-navy-700 bg-navy-900/60 p-3"
              >
                <div className="flex justify-between">
                  <span className="font-medium text-slate-300">{label}</span>
                  <span className="font-mono text-cyan-300">
                    {state.priorityWeights[key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={state.priorityWeights[key]}
                  aria-label={label}
                  onChange={(e) =>
                    updatePriorityWeights({
                      ...state.priorityWeights,
                      [key]: Number(e.target.value),
                    })
                  }
                  className="mt-2 w-full accent-cyan-400"
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Main Split: Priority Ranked List & Request Details */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left 2 cols: Requests Table */}
        <Card className="xl:col-span-2">
          <CardHeader
            title={`Relief Requests (${filteredRequests.length})`}
            subtitle="Active orders automatically scored by the Smart Relief Priority Engine"
            action={
              <select
                aria-label="Filter requests by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="All">All Statuses</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            }
          />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-700 bg-navy-900/70 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Rank / ID</th>
                  <th className="px-4 py-3">Affected Location</th>
                  <th className="px-4 py-3">Supplies Needed</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Engine Score</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/50">
                {filteredRequests.map((req) => {
                  const ranked = rankedMap.get(req.id);
                  const isSelected = activeRequestForDetail?.id === req.id;
                  return (
                    <tr
                      key={req.id}
                      onClick={() => setSelectedRequest(req)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-cyan-500/10"
                          : "hover:bg-navy-800/50"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {ranked && (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-[10px] font-bold text-cyan-300">
                              #{ranked.rank}
                            </span>
                          )}
                          <span className="font-mono font-semibold text-white">
                            {req.id}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">
                          {req.affectedLocation.name}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {req.peopleAffected} people affected
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-200">
                        {req.quantity} {req.unit}
                        <span className="block text-[10px] text-cyan-300">
                          {req.requiredCategory}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            req.priority === "Critical"
                              ? "danger"
                              : req.priority === "High"
                                ? "warning"
                                : req.priority === "Medium"
                                  ? "cyan"
                                  : "neutral"
                          }
                        >
                          {req.priority}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {ranked ? (
                          <span className="font-semibold text-cyan-300">
                            {ranked.totalScore} / 100
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Status for ${req.id}`}
                          value={req.status}
                          onChange={(e) =>
                            updateRequestStatus(
                              req.id,
                              e.target.value as RequestStatus
                            )
                          }
                          className="rounded-md border border-navy-700 bg-navy-950 px-2 py-1 text-xs text-white"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-400">
                        {formatDateTime(req.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Right Col: Request Details + Visual Priority Breakdown */}
        <Card>
          <CardHeader
            title="Request Details & Priority Breakdown"
            subtitle="Click any row to inspect factor explanations"
          />
          {!activeRequestForDetail ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Select a request to view details.
            </div>
          ) : (
            <div className="space-y-4 p-4 text-xs">
              <div className="rounded-lg border border-navy-700 bg-navy-900/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-white">
                    {activeRequestForDetail.id}
                  </span>
                  <Badge variant="cyan">{activeRequestForDetail.status}</Badge>
                </div>
                <p className="mt-1 font-medium text-slate-200">
                  {activeRequestForDetail.affectedLocation.name} (
                  {activeRequestForDetail.affectedLocation.district})
                </p>
                <p className="mt-1 text-slate-400">
                  Requires{" "}
                  <strong className="text-white">
                    {activeRequestForDetail.quantity}{" "}
                    {activeRequestForDetail.unit}
                  </strong>{" "}
                  of {activeRequestForDetail.requiredCategory} for{" "}
                  <strong className="text-white">
                    {activeRequestForDetail.peopleAffected} people
                  </strong>
                  .
                </p>
                <p className="mt-2 text-[11px] text-slate-300">
                  <strong>Access notes:</strong>{" "}
                  {activeRequestForDetail.accessConstraints}
                </p>
              </div>

              {/* Priority Score Breakdown */}
              {rankedMap.get(activeRequestForDetail.id) ? (
                (() => {
                  const breakdown = rankedMap.get(activeRequestForDetail.id)!;
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          Priority Score: {breakdown.totalScore} / 100 (Rank #
                          {breakdown.rank})
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {breakdown.factors.map((f) => (
                          <div
                            key={f.factor}
                            className="rounded-lg border border-navy-700/70 bg-navy-900/40 p-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-white">
                                {f.factor}
                              </span>
                              <span className="font-mono text-cyan-300">
                                +{f.weightedContribution} pts (
                                {Math.round(f.weight * 100)}% wt)
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-navy-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-teal-400"
                                style={{ width: `${f.normalizedScore}%` }}
                              />
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {f.rawLabel} — {f.explanation}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-start gap-2 rounded-lg border border-orange-500/30 bg-orange-500/10 p-2.5 text-[11px] text-orange-200">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-400" />
                        <span>
                          {breakdown.summaryExplanation} Priority scores assist
                          triage and never replace human operator judgement.
                        </span>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="rounded-lg border border-navy-700 bg-navy-900/50 p-3 text-slate-400">
                  Completed or cancelled requests are excluded from active
                  priority ranking.
                </div>
              )}

              <Link
                href="/coordination"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-navy-950 hover:bg-cyan-400"
              >
                <GitMerge className="h-4 w-4" />
                Coordinate in Workflow Center
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </Card>
      </div>

      {/* Create Request Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Relief Request"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
            <div className="flex items-center justify-between border-b border-navy-700 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                Create New Relief Request (Demo)
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded p-1 text-slate-400 hover:bg-navy-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5 p-5 text-xs">
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-rose-200"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">
                    Affected Location *
                  </label>
                  <select
                    value={form.locationName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, locationName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    {MONITORED_LOCATIONS.map((loc) => (
                      <option key={loc.name} value={loc.name}>
                        {loc.name} ({loc.district})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-300">
                    Required Supply Category *
                  </label>
                  <select
                    value={form.requiredCategory}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        requiredCategory: e.target.value as SupplyCategory,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    {SUPPLY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.quantity}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, quantity: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Unit *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.unit}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, unit: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Priority *
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        priority: e.target.value as RequestPriority,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300">
                  Estimated People Affected *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.peopleAffected}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, peopleAffected: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={form.hasRoadAccessConstraint}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      hasRoadAccessConstraint: e.target.checked,
                    }))
                  }
                  className="rounded border-navy-600 bg-navy-950 accent-cyan-400"
                />
                Reported road access constraint / flooding on approach
              </label>

              <div>
                <label className="block font-medium text-slate-300">
                  Access Constraints / Field Notes
                </label>
                <textarea
                  rows={2}
                  value={form.accessConstraints}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      accessConstraints: e.target.value,
                    }))
                  }
                  placeholder="Describe known road issues or shelter delivery instructions..."
                  className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-navy-600 px-4 py-2 text-slate-300 hover:bg-navy-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-navy-950 hover:bg-cyan-400"
                >
                  Submit Relief Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
