"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  Truck,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import { runCoordinatorAgent, type CoordinatorAgentDetails } from "@/lib/agents/coordinatorAgent";
import { findMatchingInventory, findSuitableSuppliers } from "@/lib/services/inventoryService";
import { evaluateRouteHazards } from "@/lib/services/mapService";
import { evaluateWeatherRisk } from "@/lib/services/weatherService";
import { formatDateTime, sanitizeInput } from "@/lib/utils/format";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { AgentResult, WeatherSnapshot } from "@/types";

const WORKFLOW_STEPS = [
  { step: 1, label: "Receive Relief Request" },
  { step: 2, label: "Check Available Inventory" },
  { step: 3, label: "Identify Suitable Supplier" },
  { step: 4, label: "Check Weather Conditions" },
  { step: 5, label: "Evaluate Road Hazards" },
  { step: 6, label: "Identify Suitable Vehicle" },
  { step: 7, label: "Generate Recommendation" },
  { step: 8, label: "Human Operator Approval" },
  { step: 9, label: "Track Delivery Progress" },
  { step: 10, label: "Confirm Delivery" },
];

export default function CoordinationCenterPage() {
  const {
    state,
    appendAgentLogs,
    approveCoordinationPlan,
    markRequestDelivered,
    updateCoordinationStep,
    pushToast,
  } = useResQFlow();

  const [selectedReqId, setSelectedReqId] = useState<string>(
    state.requests.find((r) => r.status !== "Delivered")?.id ??
      state.requests[0]?.id ??
      ""
  );
  const [operatorName, setOperatorName] = useState("Demo Ops Lead");
  const [humanSafetyChecked, setHumanSafetyChecked] = useState(false);
  const [deductStockOnApprove, setDeductStockOnApprove] = useState(true);
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [weatherSnap, setWeatherSnap] = useState<WeatherSnapshot | null>(null);
  const [coordResult, setCoordResult] = useState<
    AgentResult<CoordinatorAgentDetails> | null
  >(null);

  const selectedRequest =
    state.requests.find((r) => r.id === selectedReqId) ??
    state.requests[0] ??
    null;

  const inventoryMatch = useMemo(() => {
    if (!selectedRequest) return null;
    return findMatchingInventory(
      selectedRequest.requiredCategory,
      selectedRequest.quantity,
      selectedRequest.affectedLocation,
      state.inventory,
      state.suppliers
    );
  }, [selectedRequest, state.inventory, state.suppliers]);

  const supplierMatches = useMemo(() => {
    if (!selectedRequest) return [];
    return findSuitableSuppliers(
      selectedRequest.requiredCategory,
      selectedRequest.affectedLocation,
      state.suppliers
    );
  }, [selectedRequest, state.suppliers]);

  const [overrideSupplierId, setOverrideSupplierId] = useState<string>("");
  const [overrideVehicleId, setOverrideVehicleId] = useState<string>("");

  const effectiveSupplierId =
    overrideSupplierId ||
    coordResult?.details.recommendedSupplierId ||
    inventoryMatch?.bestCandidate?.supplier?.id ||
    supplierMatches[0]?.supplier.id ||
    "";

  const availableVehicles = useMemo(
    () =>
      state.vehicles.filter(
        (v) =>
          v.status === "Available" ||
          v.assignedRequestId === selectedRequest?.id
      ),
    [selectedRequest?.id, state.vehicles]
  );

  const effectiveVehicleId =
    overrideVehicleId ||
    coordResult?.details.recommendedVehicleId ||
    availableVehicles.find(
      (v) =>
        v.availableCapacityUnits >= (selectedRequest?.quantity ?? 0) &&
        v.status === "Available"
    )?.id ||
    availableVehicles[0]?.id ||
    "";

  const routePreview = useMemo(() => {
    if (!selectedRequest) return null;
    const origin =
      inventoryMatch?.bestCandidate?.item.warehouseLocation ??
      state.reliefCentres[0]?.location ??
      selectedRequest.affectedLocation;
    return evaluateRouteHazards(
      origin,
      selectedRequest.affectedLocation,
      state.roadHazards
    );
  }, [inventoryMatch, selectedRequest, state.reliefCentres, state.roadHazards]);

  const weatherRisk = useMemo(
    () => evaluateWeatherRisk(weatherSnap, state.weatherRules),
    [weatherSnap, state.weatherRules]
  );

  const handleRunAssessment = async () => {
    if (!selectedRequest) return;
    setRunningPipeline(true);
    try {
      let snap: WeatherSnapshot | null = null;
      try {
        const loc = selectedRequest.affectedLocation;
        const wRes = await fetch(
          `/api/weather?lat=${loc.lat}&lng=${loc.lng}&name=${encodeURIComponent(loc.name)}&district=${encodeURIComponent(loc.district)}`
        );
        if (wRes.ok) {
          snap = (await wRes.json()) as WeatherSnapshot;
          setWeatherSnap(snap);
        }
      } catch {
        setWeatherSnap(null);
      }

      const result = await runCoordinatorAgent({
        request: selectedRequest,
        inventory: state.inventory,
        suppliers: state.suppliers,
        vehicles: state.vehicles,
        reliefCentres: state.reliefCentres,
        roadHazards: state.roadHazards,
        weatherSnapshot: snap,
        weatherRules: state.weatherRules,
        llmSynthesizer: async (input) => {
          try {
            const res = await fetch("/api/ai/analyze", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                requestSummary: `${input.request.id} (${input.request.affectedLocation.name})`,
                inventoryRecommendation: input.inventoryResult.recommendation,
                weatherRecommendation: input.weatherResult.recommendation,
                routeRecommendation: input.routeResult.recommendation,
                logisticsRecommendation: input.logisticsResult.recommendation,
                missingInformation: input.missingInformation,
                conflictsDetected: input.conflictsDetected,
              }),
            });
            if (!res.ok) {
              return {
                usedGemini: false,
                providerLabel: "Rule-Based Fallback",
                summaryText: "Deterministic coordination recommendation ready.",
              };
            }
            return (await res.json()) as {
              usedGemini: boolean;
              providerLabel: string;
              summaryText: string;
            };
          } catch {
            return {
              usedGemini: false,
              providerLabel: "Rule-Based Fallback",
              summaryText: "Deterministic coordination recommendation ready.",
            };
          }
        },
      });

      setCoordResult(result);
      updateCoordinationStep(selectedRequest.id, Math.max(selectedRequest.coordinationStep, 7));

      const sub = result.details.subAgentResults;
      appendAgentLogs([
        {
          agent: "coordinator",
          agentDisplayName: "Relief Coordinator Agent",
          requestId: selectedRequest.id,
          status: result.status,
          recommendation: result.recommendation,
          executionMode: result.executionMode,
          executedAt: result.executedAt,
          inputsSummary: result.inputsSummary,
          outputSummary: result.reasoning.join(" "),
        },
        {
          agent: "inventory",
          agentDisplayName: "Inventory Agent",
          requestId: selectedRequest.id,
          status: sub.inventory.status,
          recommendation: sub.inventory.recommendation,
          executionMode: sub.inventory.executionMode,
          executedAt: sub.inventory.executedAt,
          inputsSummary: sub.inventory.inputsSummary,
          outputSummary: sub.inventory.reasoning.join(" "),
        },
      ]);

      pushToast({
        title: "Coordination assessment ready",
        description: "Review Steps 2–7 and confirm human approval at Step 8.",
        variant: "success",
      });
    } finally {
      setRunningPipeline(false);
    }
  };

  const handleApprove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    if (!humanSafetyChecked) {
      pushToast({
        title: "Operator confirmation required",
        description: "Check the human safety verification box before approving.",
        variant: "warning",
      });
      return;
    }

    const cleanOperator = sanitizeInput(operatorName, 60) || "Demo Ops Lead";
    approveCoordinationPlan({
      requestId: selectedRequest.id,
      supplierId: effectiveSupplierId || null,
      vehicleId: effectiveVehicleId || null,
      operatorName: cleanOperator,
      deductInventoryId: deductStockOnApprove
        ? inventoryMatch?.bestCandidate?.item.id ?? null
        : null,
    });
    setHumanSafetyChecked(false);
  };

  const currentStep = selectedRequest?.coordinationStep ?? 1;

  return (
    <div className="space-y-6">
      {/* Safety Guardrail Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-xs text-orange-200">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
        <div>
          <p className="font-semibold">
            HUMAN-IN-THE-LOOP SAFETY BOUNDARY
          </p>
          <p className="mt-0.5 text-orange-200/85">
            ResQFlow AI never autonomously dispatches real vehicles, purchases
            supplies, contacts emergency services, or makes medical decisions.
            Steps 8 and 10 require explicit human operator confirmation.
          </p>
        </div>
      </div>

      {/* Request Selector + Run Assessment */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="coord-req-select"
              className="text-xs font-semibold text-slate-300"
            >
              Active Relief Request:
            </label>
            <select
              id="coord-req-select"
              value={selectedRequest?.id ?? ""}
              onChange={(e) => {
                setSelectedReqId(e.target.value);
                setCoordResult(null);
                setOverrideSupplierId("");
                setOverrideVehicleId("");
              }}
              className="rounded-lg border border-navy-600 bg-navy-950 px-3 py-2 text-xs text-white"
            >
              {state.requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} · {r.affectedLocation.name} ({r.quantity} {r.unit}{" "}
                  {r.requiredCategory}) — {r.status}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void handleRunAssessment()}
            disabled={runningPipeline || !selectedRequest}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <Bot className="h-4 w-4" />
            {runningPipeline
              ? "Running Steps 2–7..."
              : "Run AI Pre-Dispatch Assessment (Steps 2–7)"}
          </button>
        </div>
      </Card>

      {/* 10-Step Visual Progress Stepper */}
      <Card>
        <CardHeader
          title="10-Step Relief Coordination Workflow"
          subtitle={
            selectedRequest
              ? `Tracking ${selectedRequest.id} · Current Step ${currentStep} of 10 (${selectedRequest.status})`
              : "Select a request"
          }
        />
        <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-5">
          {WORKFLOW_STEPS.map((item) => {
            const completed =
              selectedRequest?.status === "Delivered"
                ? true
                : item.step < currentStep;
            const active =
              selectedRequest?.status !== "Delivered" &&
              item.step === currentStep;
            return (
              <div
                key={item.step}
                className={`rounded-lg border p-2.5 text-xs transition ${
                  completed
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                    : active
                      ? "border-cyan-400 bg-cyan-500/15 text-white shadow-glow"
                      : "border-navy-700 bg-navy-900/50 text-slate-400"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold">
                    STEP {item.step}
                  </span>
                  {completed && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                </div>
                <p className="mt-1 font-medium leading-snug">{item.label}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Detailed Stage Cards: Steps 2-7 Findings + Step 8 Human Approval + Steps 9-10 Delivery */}
      {selectedRequest && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Steps 2-7 Findings */}
          <div className="space-y-4 lg:col-span-2">
            <Card>
              <CardHeader
                title="Steps 2–7: Supply, Weather, Route & Vehicle Evaluation"
                subtitle="Combine deterministic checks and AI synthesis before human sign-off"
              />
              <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-navy-700 bg-navy-900/60 p-3.5">
                  <p className="font-semibold text-cyan-300">
                    2 &amp; 3. Inventory &amp; Supplier Match
                  </p>
                  <p className="mt-1 text-slate-200">
                    Total available for{" "}
                    <strong>{selectedRequest.requiredCategory}</strong>:{" "}
                    {inventoryMatch?.totalAvailableUnits ?? 0}{" "}
                    {selectedRequest.unit} (requested {selectedRequest.quantity}
                    ).
                  </p>
                  <p className="mt-1 text-slate-400">
                    Best warehouse:{" "}
                    {inventoryMatch?.bestCandidate?.item.warehouseName ??
                      "None in stock"}
                  </p>
                </div>

                <div className="rounded-lg border border-navy-700 bg-navy-900/60 p-3.5">
                  <p className="font-semibold text-cyan-300">
                    4. Weather Conditions ({selectedRequest.affectedLocation.name})
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge
                      variant={
                        weatherRisk.riskLevel === "High"
                          ? "danger"
                          : weatherRisk.riskLevel === "Low"
                            ? "success"
                            : "warning"
                      }
                    >
                      Risk: {weatherRisk.riskLevel}
                    </Badge>
                    {weatherSnap?.available && weatherSnap.current && (
                      <span className="text-slate-300">
                        {weatherSnap.current.temperatureC}°C ·{" "}
                        {weatherSnap.current.precipitationMm}mm
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {weatherRisk.reasons[0]}
                  </p>
                </div>

                <div className="rounded-lg border border-navy-700 bg-navy-900/60 p-3.5">
                  <p className="font-semibold text-cyan-300">
                    5. Reported Road Hazards
                  </p>
                  <p className="mt-1 font-medium text-white">
                    {routePreview?.corridorRisk ?? "Pending"}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {routePreview?.candidateGuidance}
                  </p>
                </div>

                <div className="rounded-lg border border-navy-700 bg-navy-900/60 p-3.5">
                  <p className="font-semibold text-cyan-300">
                    6 &amp; 7. Vehicle Match &amp; Briefing
                  </p>
                  <p className="mt-1 text-slate-200">
                    {coordResult
                      ? coordResult.recommendation
                      : "Click 'Run AI Pre-Dispatch Assessment' above to generate the full multi-agent recommendation."}
                  </p>
                  {coordResult?.details.aiNarrativeSummary && (
                    <p className="mt-2 whitespace-pre-line rounded border border-teal-500/30 bg-teal-500/10 p-2 text-[11px] text-slate-200">
                      {coordResult.details.aiNarrativeSummary}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Step 8-10: Human Approval & Delivery Completion */}
          <Card>
            <CardHeader
              title="Steps 8–10: Human Approval & Delivery"
              subtitle="Authorized coordinator sign-off gate"
              action={<ClipboardCheck className="h-4 w-4 text-teal-400" />}
            />
            <div className="space-y-4 p-4 text-xs">
              {selectedRequest.status === "Delivered" ? (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-emerald-200">
                  <p className="font-semibold">
                    Step 10 Complete — Request Delivered
                  </p>
                  <p className="mt-1 text-[11px]">
                    Approved by{" "}
                    {selectedRequest.approvedByOperator ?? "Demo Operator"} ·
                    Updated {formatDateTime(selectedRequest.updatedAt)}.
                  </p>
                </div>
              ) : selectedRequest.status === "In Transit" ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3.5">
                    <div className="flex items-center gap-2 font-semibold text-cyan-200">
                      <Truck className="h-4 w-4" />
                      Step 9: Simulated Delivery In Transit
                    </div>
                    <p className="mt-1 text-slate-300">
                      Approved by:{" "}
                      <strong>
                        {selectedRequest.approvedByOperator ?? operatorName}
                      </strong>
                    </p>
                    <p className="mt-0.5 text-slate-400">
                      Assigned Vehicle:{" "}
                      {state.vehicles.find(
                        (v) => v.id === selectedRequest.assignedVehicleId
                      )?.registrationCode ?? "None"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      markRequestDelivered(
                        selectedRequest.id,
                        sanitizeInput(operatorName, 60) || "Demo Ops Lead"
                      )
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 font-semibold text-navy-950 hover:bg-emerald-400"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Step 10: Confirm Delivery Received
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApprove} className="space-y-3">
                  <div>
                    <label className="block font-medium text-slate-300">
                      Authorizing Human Operator *
                    </label>
                    <input
                      type="text"
                      required
                      value={operatorName}
                      onChange={(e) => setOperatorName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-300">
                      Supplier Selection
                    </label>
                    <select
                      value={effectiveSupplierId}
                      onChange={(e) => setOverrideSupplierId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
                    >
                      <option value="">-- Select Supplier --</option>
                      {state.suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.availabilityStatus})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-300">
                      Vehicle Assignment (Simulated Fleet)
                    </label>
                    <select
                      value={effectiveVehicleId}
                      onChange={(e) => setOverrideVehicleId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
                    >
                      <option value="">-- Approve Without Vehicle --</option>
                      {availableVehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.registrationCode} · {v.type} (
                          {v.availableCapacityUnits} cap)
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={deductStockOnApprove}
                      onChange={(e) =>
                        setDeductStockOnApprove(e.target.checked)
                      }
                      className="accent-cyan-400"
                    />
                    Deduct {selectedRequest.quantity} {selectedRequest.unit} from
                    matched demo warehouse
                  </label>

                  <label className="flex items-start gap-2 rounded-lg border border-orange-500/35 bg-orange-500/10 p-2.5 text-[11px] text-orange-200">
                    <input
                      type="checkbox"
                      checked={humanSafetyChecked}
                      onChange={(e) => setHumanSafetyChecked(e.target.checked)}
                      className="mt-0.5 accent-orange-400"
                    />
                    <span>
                      I confirm this is a human-approved demonstration plan and
                      that real-world road safety must be verified independently.
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 font-semibold text-navy-950 hover:bg-cyan-400"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    Step 8: Approve &amp; Start Tracked Transit
                  </button>
                </form>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
