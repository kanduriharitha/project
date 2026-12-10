"use client";

import React, { useMemo, useState } from "react";
import {
  Bot,
  CloudRain,
  Compass,
  PackageSearch,
  Play,
  ShieldAlert,
  Sparkles,
  Truck,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import {
  runCoordinatorAgent,
  type CoordinatorAgentDetails,
  type LlmSynthesisInput,
} from "@/lib/agents/coordinatorAgent";
import { runInventoryAgent } from "@/lib/agents/inventoryAgent";
import { runLogisticsAgent } from "@/lib/agents/logisticsAgent";
import { runRouteAgent } from "@/lib/agents/routeAgent";
import { runWeatherAgent } from "@/lib/agents/weatherAgent";
import { findNearestReliefCentre } from "@/lib/utils/geo";
import { formatDateTime } from "@/lib/utils/format";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type {
  AgentName,
  AgentResult,
  WeatherSnapshot,
} from "@/types";

const AGENT_META: Array<{
  key: AgentName;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "weather",
    title: "Weather Intelligence Agent",
    description:
      "Fetches live Open-Meteo telemetry and evaluates rainfall, wind speed, and storm codes against configurable thresholds.",
    icon: CloudRain,
  },
  {
    key: "inventory",
    title: "Inventory Agent",
    description:
      "Matches requested supply categories and quantities against regional warehouse stock and available suppliers.",
    icon: PackageSearch,
  },
  {
    key: "route",
    title: "Route Intelligence Agent",
    description:
      "Evaluates reported road closures, flooding, and unverified hazard reports along candidate supply corridors.",
    icon: Compass,
  },
  {
    key: "logistics",
    title: "Logistics Agent",
    description:
      "Matches idle relief vehicles to orders based on available payload capacity, vehicle type, and simulated proximity.",
    icon: Truck,
  },
  {
    key: "coordinator",
    title: "Relief Coordinator Agent",
    description:
      "Orchestrates all four domain agents in sequence, flags conflicts/gaps, synthesizes via Gemini (if configured), and requests human approval.",
    icon: Bot,
  },
];

export default function AiCommandCenterPage() {
  const { state, aiStatus, appendAgentLogs, pushToast } = useResQFlow();
  const activeRequests = useMemo(
    () =>
      state.requests.filter(
        (r) => r.status !== "Delivered" && r.status !== "Cancelled"
      ),
    [state.requests]
  );

  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    activeRequests[0]?.id ?? state.requests[0]?.id ?? ""
  );
  const [runningAll, setRunningAll] = useState(false);
  const [runningSingle, setRunningSingle] = useState<AgentName | null>(null);
  const [latestResults, setLatestResults] = useState<
    Partial<Record<AgentName, AgentResult>>
  >({});

  const selectedRequest =
    state.requests.find((r) => r.id === selectedRequestId) ??
    state.requests[0] ??
    null;

  const fetchLiveWeatherForRequest = async (): Promise<WeatherSnapshot | null> => {
    if (!selectedRequest) return null;
    try {
      const loc = selectedRequest.affectedLocation;
      const res = await fetch(
        `/api/weather?lat=${loc.lat}&lng=${loc.lng}&name=${encodeURIComponent(loc.name)}&district=${encodeURIComponent(loc.district)}`
      );
      if (!res.ok) return null;
      return (await res.json()) as WeatherSnapshot;
    } catch {
      return null;
    }
  };

  const logResults = (results: AgentResult[]) => {
    if (!selectedRequest) return;
    appendAgentLogs(
      results.map((r) => ({
        agent: r.agent,
        agentDisplayName: r.agentDisplayName,
        requestId: selectedRequest.id,
        status: r.status,
        recommendation: r.recommendation,
        executionMode: r.executionMode,
        executedAt: r.executedAt,
        inputsSummary: r.inputsSummary,
        outputSummary: r.reasoning.join(" "),
      }))
    );
  };

  const handleRunFullCoordination = async () => {
    if (!selectedRequest) return;
    setRunningAll(true);
    try {
      const weatherSnapshot = await fetchLiveWeatherForRequest();

      const coordinatorResult = await runCoordinatorAgent({
        request: selectedRequest,
        inventory: state.inventory,
        suppliers: state.suppliers,
        vehicles: state.vehicles,
        reliefCentres: state.reliefCentres,
        roadHazards: state.roadHazards,
        weatherSnapshot,
        weatherRules: state.weatherRules,
        llmSynthesizer: async (input: LlmSynthesisInput) => {
          try {
            const res = await fetch("/api/ai/analyze", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                requestSummary: `${input.request.id}: ${input.request.quantity} ${input.request.unit} of ${input.request.requiredCategory} for ${input.request.affectedLocation.name} (${input.request.peopleAffected} people, Priority: ${input.request.priority})`,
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
                providerLabel: "Rule-Based Fallback (API route error)",
                summaryText:
                  "Server AI synthesis endpoint returned an error; deterministic coordinator output remains valid.",
              };
            }
            const data = (await res.json()) as {
              usedGemini: boolean;
              providerLabel: string;
              summaryText: string;
            };
            return data;
          } catch {
            return {
              usedGemini: false,
              providerLabel: "Rule-Based Fallback (Network error)",
              summaryText:
                "Could not reach AI synthesis route; deterministic coordinator summary active.",
            };
          }
        },
      });

      const sub = coordinatorResult.details.subAgentResults;
      setLatestResults({
        inventory: sub.inventory,
        weather: sub.weather,
        route: sub.route,
        logistics: sub.logistics,
        coordinator: coordinatorResult,
      });

      logResults([
        sub.inventory,
        sub.weather,
        sub.route,
        sub.logistics,
        coordinatorResult,
      ]);

      pushToast({
        title: "Multi-Agent Coordination Complete",
        description: `Evaluated ${selectedRequest.id} across all 5 specialized agents.`,
        variant: "success",
      });
    } finally {
      setRunningAll(false);
    }
  };

  const handleRunSingleAgent = async (agentKey: AgentName) => {
    if (!selectedRequest) return;
    if (agentKey === "coordinator") {
      await handleRunFullCoordination();
      return;
    }

    setRunningSingle(agentKey);
    try {
      let result: AgentResult;
      const nearestHub = findNearestReliefCentre(
        selectedRequest.affectedLocation,
        state.reliefCentres
      );
      const origin =
        nearestHub.centre?.location ?? selectedRequest.affectedLocation;

      if (agentKey === "weather") {
        const snap = await fetchLiveWeatherForRequest();
        result = runWeatherAgent({
          snapshot: snap,
          rules: state.weatherRules,
          targetName: selectedRequest.affectedLocation.name,
        });
      } else if (agentKey === "inventory") {
        result = runInventoryAgent({
          request: selectedRequest,
          inventory: state.inventory,
          suppliers: state.suppliers,
        });
      } else if (agentKey === "route") {
        result = runRouteAgent({
          origin,
          request: selectedRequest,
          roadHazards: state.roadHazards,
        });
      } else {
        result = runLogisticsAgent({
          request: selectedRequest,
          pickupLocation: origin,
          vehicles: state.vehicles,
          preferHighClearanceOrLight: selectedRequest.hasRoadAccessConstraint,
        });
      }

      setLatestResults((prev) => ({ ...prev, [agentKey]: result }));
      logResults([result]);
      pushToast({
        title: `${result.agentDisplayName} executed`,
        description: result.recommendation.slice(0, 90),
        variant: "info",
      });
    } finally {
      setRunningSingle(null);
    }
  };

  const coordinatorResult = latestResults.coordinator as
    | AgentResult<CoordinatorAgentDetails>
    | undefined;

  return (
    <div className="space-y-6">
      {/* Control Header & AI Provider Status */}
      <Card className="p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={aiStatus.configured ? "teal" : "warning"}>
                <Sparkles className="h-3 w-3" />
                {aiStatus.configured
                  ? `Gemini API Connected (${aiStatus.model})`
                  : "Rule-Based Deterministic Fallback (No Gemini Key)"}
              </Badge>
              <Badge variant="neutral">Human Approval Mandatory</Badge>
            </div>
            <h2 className="mt-2 text-base font-semibold text-white">
              Multi-Agent Coordination Command Center
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {aiStatus.statusMessage} Domain agents run deterministic logic;
              optional Gemini synthesis runs securely server-side.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Select relief request to analyze"
              value={selectedRequest?.id ?? ""}
              onChange={(e) => setSelectedRequestId(e.target.value)}
              className="rounded-lg border border-navy-600 bg-navy-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {state.requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} · {r.affectedLocation.name} ({r.priority} · {r.status})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void handleRunFullCoordination()}
              disabled={runningAll || !selectedRequest}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {runningAll
                ? "Coordinating 5 Agents..."
                : "Run Coordinated Sequence"}
            </button>
          </div>
        </div>
      </Card>

      {/* Consolidated Coordinator Synthesis Banner if available */}
      {coordinatorResult && (
        <Card className="border-cyan-500/40 bg-navy-850">
          <CardHeader
            title="Consolidated Relief Coordinator Briefing"
            subtitle={`Provider: ${coordinatorResult.details.aiProviderLabel} · Executed ${formatDateTime(coordinatorResult.executedAt)}`}
            action={
              <Badge
                variant={
                  coordinatorResult.executionMode === "gemini-ai"
                    ? "teal"
                    : "neutral"
                }
              >
                {coordinatorResult.executionMode === "gemini-ai"
                  ? "Gemini AI Synthesis + Deterministic Checks"
                  : "Rule-Based Fallback"}
              </Badge>
            }
          />
          <div className="space-y-3 p-5 text-xs">
            <p className="font-medium text-white">
              {coordinatorResult.recommendation}
            </p>
            {coordinatorResult.details.aiNarrativeSummary && (
              <div className="whitespace-pre-line rounded-lg border border-teal-500/30 bg-teal-500/10 p-3.5 leading-relaxed text-slate-200">
                {coordinatorResult.details.aiNarrativeSummary}
              </div>
            )}
            {coordinatorResult.details.conflictsDetected.length > 0 && (
              <div className="rounded-lg border border-orange-500/35 bg-orange-500/10 p-3 text-orange-200">
                <strong>Conflicts Detected:</strong>{" "}
                {coordinatorResult.details.conflictsDetected.join(" | ")}
              </div>
            )}
            {coordinatorResult.details.missingInformation.length > 0 && (
              <div className="rounded-lg border border-navy-600 bg-navy-900/70 p-3 text-slate-300">
                <strong>Missing Information:</strong>{" "}
                {coordinatorResult.details.missingInformation.join(" | ")}
              </div>
            )}
            <div className="flex items-center gap-2 text-[11px] text-orange-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                Decision support only: authorized human operator approval in
                the Coordination Center is required prior to dispatch.
              </span>
            </div>
          </div>
        </Card>
      )}

      {/* Five Specialized Agents Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {AGENT_META.map((meta) => {
          const Icon = meta.icon;
          const result = latestResults[meta.key];
          const historyForAgent = state.agentLogs.filter(
            (l) => l.agent === meta.key
          );
          const isRunning = runningSingle === meta.key || runningAll;

          return (
            <Card key={meta.key} className="flex flex-col justify-between">
              <CardHeader
                title={meta.title}
                subtitle={meta.description}
                action={
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        !result
                          ? "neutral"
                          : result.status === "success"
                            ? "success"
                            : result.status === "warning"
                              ? "warning"
                              : "danger"
                      }
                    >
                      {result ? result.status.toUpperCase() : "IDLE"}
                    </Badge>
                    <button
                      type="button"
                      disabled={isRunning || !selectedRequest}
                      onClick={() => void handleRunSingleAgent(meta.key)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-50"
                    >
                      <Icon className="h-3 w-3" />
                      Execute
                    </button>
                  </div>
                }
              />

              <div className="space-y-3 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    Last execution:{" "}
                    {result
                      ? formatDateTime(result.executedAt)
                      : historyForAgent[0]
                        ? formatDateTime(historyForAgent[0].executedAt)
                        : "Not run yet"}
                  </span>
                  {result && (
                    <Badge
                      variant={
                        result.executionMode === "gemini-ai"
                          ? "teal"
                          : "neutral"
                      }
                    >
                      {result.executionMode === "gemini-ai"
                        ? "Gemini AI"
                        : "Rule-Based Module"}
                    </Badge>
                  )}
                </div>

                {result ? (
                  <>
                    <div className="rounded-lg border border-navy-700 bg-navy-900/70 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Input Snapshot
                      </p>
                      <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-slate-300">
                        {JSON.stringify(result.inputsSummary, null, 2)}
                      </pre>
                    </div>

                    <div className="rounded-lg border border-cyan-500/30 bg-navy-900/90 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                          Output Recommendation
                        </p>
                        {result.confidence !== null && (
                          <span className="font-mono text-[11px] text-teal-300">
                            Ratio/Metric: {result.confidence}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-medium text-white">
                        {result.recommendation}
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-slate-300">
                        {result.reasoning.map((line, idx) => (
                          <li key={idx}>{line}</li>
                        ))}
                      </ul>
                      {result.confidenceBasis && (
                        <p className="mt-2 text-[10px] text-slate-400">
                          Basis: {result.confidenceBasis}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-navy-700 bg-navy-900/40 p-4 text-center text-slate-400">
                    Click <strong>Execute</strong> or{" "}
                    <strong>Run Coordinated Sequence</strong> above to inspect
                    live inputs and outputs for this module.
                  </div>
                )}

                {/* Activity History */}
                <div className="border-t border-navy-700/60 pt-2.5">
                  <p className="text-[11px] font-semibold text-slate-400">
                    Activity History ({historyForAgent.length})
                  </p>
                  {historyForAgent.length === 0 ? (
                    <p className="mt-1 text-[11px] text-slate-500">
                      No historical runs logged in localStorage yet.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1.5">
                      {historyForAgent.slice(0, 3).map((entry) => (
                        <li
                          key={entry.id}
                          className="rounded border border-navy-700/60 bg-navy-950/60 px-2.5 py-1.5 text-[11px]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-200">
                              {entry.requestId}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {formatDateTime(entry.executedAt)}
                            </span>
                          </div>
                          <p className="truncate text-slate-400">
                            {entry.recommendation}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
