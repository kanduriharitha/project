import { evaluateRouteHazards } from "@/lib/services/mapService";
import type {
  AgentResult,
  GeoLocation,
  ReliefRequest,
  RoadHazard,
} from "@/types";

export interface RouteAgentDetails {
  originName: string;
  destinationName: string;
  directDistanceKm: number;
  corridorRisk: string;
  intersectingHazardIds: string[];
  safetyDisclaimer: string;
}

export function runRouteAgent(params: {
  origin: GeoLocation;
  request: ReliefRequest;
  roadHazards: RoadHazard[];
}): AgentResult<RouteAgentDetails> {
  const { origin, request, roadHazards } = params;
  const executedAt = new Date().toISOString();

  const evaluation = evaluateRouteHazards(
    origin,
    request.affectedLocation,
    roadHazards
  );

  let status: AgentResult["status"] = "success";
  if (evaluation.corridorRisk === "Blocked / High Risk") {
    status = "blocked";
  } else if (
    evaluation.corridorRisk === "Restricted / Caution" ||
    evaluation.corridorRisk === "Unverified Reports Present" ||
    request.hasRoadAccessConstraint
  ) {
    status = "warning";
  }

  const reasoning: string[] = [
    `Evaluated direct corridor from ${origin.name} to ${request.affectedLocation.name} (${evaluation.directDistanceKm} km).`,
  ];

  if (evaluation.matchingHazards.length > 0) {
    for (const match of evaluation.matchingHazards) {
      reasoning.push(
        `${match.hazard.roadName}: ${match.hazard.status} (${match.hazard.severity} severity, ~${match.proximityKm} km from corridor).`
      );
    }
  } else {
    reasoning.push(
      "No known demonstration road hazards intersect this direct line, though field verification remains mandatory."
    );
  }

  if (request.hasRoadAccessConstraint && request.accessConstraints) {
    reasoning.push(`Request field note: ${request.accessConstraints}`);
  }

  reasoning.push(evaluation.safetyDisclaimer);

  return {
    agent: "route",
    agentDisplayName: "Route Intelligence Agent",
    status,
    recommendation: evaluation.candidateGuidance,
    reasoning,
    confidence: null,
    confidenceBasis:
      "Deterministic corridor-hazard proximity analysis. Confidence omitted because road safety cannot be inferred from map geometry or unverified reports.",
    requiresHumanApproval: true,
    executionMode: "rule-based-fallback",
    executedAt,
    inputsSummary: {
      origin: origin.name,
      destination: request.affectedLocation.name,
      hazardsEvaluated: roadHazards.length,
    },
    details: {
      originName: origin.name,
      destinationName: request.affectedLocation.name,
      directDistanceKm: evaluation.directDistanceKm,
      corridorRisk: evaluation.corridorRisk,
      intersectingHazardIds: evaluation.matchingHazards.map((m) => m.hazard.id),
      safetyDisclaimer: evaluation.safetyDisclaimer,
    },
  };
}
