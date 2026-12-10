import { findMatchingInventory } from "@/lib/services/inventoryService";
import { evaluateRouteHazards } from "@/lib/services/mapService";
import { findNearestReliefCentre } from "@/lib/utils/geo";
import type {
  InventoryItem,
  PriorityFactorScore,
  PriorityWeights,
  RankedReliefRequest,
  ReliefCentre,
  ReliefRequest,
  RequestPriority,
  RoadHazard,
  Supplier,
} from "@/types";

const URGENCY_SCORES: Record<RequestPriority, number> = {
  Critical: 100,
  High: 75,
  Medium: 45,
  Low: 20,
};

export function normalizeWeights(weights: PriorityWeights): {
  urgency: number;
  people: number;
  supply: number;
  distance: number;
  access: number;
} {
  const sum =
    weights.urgencyWeight +
    weights.peopleAffectedWeight +
    weights.supplyAvailabilityWeight +
    weights.distanceWeight +
    weights.accessConstraintWeight;

  if (sum <= 0) {
    return {
      urgency: 0.3,
      people: 0.25,
      supply: 0.15,
      distance: 0.15,
      access: 0.15,
    };
  }

  return {
    urgency: weights.urgencyWeight / sum,
    people: weights.peopleAffectedWeight / sum,
    supply: weights.supplyAvailabilityWeight / sum,
    distance: weights.distanceWeight / sum,
    access: weights.accessConstraintWeight / sum,
  };
}

/**
 * SMART RELIEF PRIORITY ENGINE
 * Transparently scores and ranks active relief requests using configurable weights.
 * Intended strictly as decision-support; never replaces human operator judgement.
 */
export function rankReliefRequests(params: {
  requests: ReliefRequest[];
  inventory: InventoryItem[];
  suppliers: Supplier[];
  reliefCentres: ReliefCentre[];
  roadHazards: RoadHazard[];
  weights: PriorityWeights;
  includeCompletedOrCancelled?: boolean;
}): RankedReliefRequest[] {
  const {
    requests,
    inventory,
    suppliers,
    reliefCentres,
    roadHazards,
    weights,
    includeCompletedOrCancelled = false,
  } = params;

  const filtered = includeCompletedOrCancelled
    ? requests
    : requests.filter(
        (r) => r.status !== "Delivered" && r.status !== "Cancelled"
      );

  if (filtered.length === 0) return [];

  const norm = normalizeWeights(weights);
  const maxPeople = Math.max(
    100,
    ...filtered.map((r) => Math.max(0, r.peopleAffected))
  );

  const scored = filtered.map((request) => {
    // 1. Urgency factor (0-100)
    const urgencyRaw = URGENCY_SCORES[request.priority];

    // 2. People affected factor (0-100 relative to cohort max, floor 10)
    const peopleNormalized = Math.min(
      100,
      Math.round((Math.max(0, request.peopleAffected) / maxPeople) * 100)
    );

    // 3. Availability of required supplies (higher readiness = higher actionable priority, while shortfall warns operator)
    const invMatch = findMatchingInventory(
      request.requiredCategory,
      request.quantity,
      request.affectedLocation,
      inventory,
      suppliers
    );
    let supplyScore = 20;
    let supplyLabel = `0 ${request.unit} in stock (Procurement needed)`;
    if (invMatch.fulfillableBySingleWarehouse) {
      supplyScore = 100;
      supplyLabel = `${invMatch.totalAvailableUnits} ${request.unit} available (Single warehouse can fulfill)`;
    } else if (invMatch.fulfillableCombined) {
      supplyScore = 75;
      supplyLabel = `${invMatch.totalAvailableUnits} ${request.unit} available (Split warehouse dispatch)`;
    } else if (invMatch.totalAvailableUnits > 0) {
      const ratio = Math.min(
        1,
        invMatch.totalAvailableUnits / Math.max(1, request.quantity)
      );
      supplyScore = Math.round(30 + ratio * 40);
      supplyLabel = `Partial stock: ${invMatch.totalAvailableUnits}/${request.quantity} ${request.unit}`;
    }

    // 4. Distance to nearest suitable relief centre (closer hub enables faster response)
    const nearest = findNearestReliefCentre(
      request.affectedLocation,
      reliefCentres
    );
    const distanceKm = nearest.distanceKm;
    const distanceScore = Math.max(
      15,
      Math.round(100 - Math.min(85, distanceKm * 1.1))
    );
    const nearestName = nearest.centre?.name ?? "No relief centre configured";

    // 5. Access constraints factor (reported constraints + hazard proximity increase urgency for early routing)
    const originForRoute =
      nearest.centre?.location ?? request.affectedLocation;
    const hazardEval = evaluateRouteHazards(
      originForRoute,
      request.affectedLocation,
      roadHazards
    );
    let accessScore = 20;
    let accessLabel = "No major constraints reported";
    if (
      request.hasRoadAccessConstraint &&
      hazardEval.corridorRisk === "Blocked / High Risk"
    ) {
      accessScore = 100;
      accessLabel = `Severe access hazard (${hazardEval.matchingHazards.length} hazard(s) on corridor)`;
    } else if (
      request.hasRoadAccessConstraint ||
      hazardEval.corridorRisk === "Restricted / Caution"
    ) {
      accessScore = 70;
      accessLabel = "Reported road restriction / caution";
    } else if (hazardEval.corridorRisk === "Unverified Reports Present") {
      accessScore = 45;
      accessLabel = "Unverified hazard report near corridor";
    }

    const factors: PriorityFactorScore[] = [
      {
        factor: "Reported Urgency",
        rawLabel: request.priority,
        normalizedScore: urgencyRaw,
        weight: norm.urgency,
        weightedContribution: Math.round(urgencyRaw * norm.urgency * 10) / 10,
        explanation: `Operator priority level '${request.priority}' maps to ${urgencyRaw}/100.`,
      },
      {
        factor: "People Affected",
        rawLabel: `${request.peopleAffected} people`,
        normalizedScore: peopleNormalized,
        weight: norm.people,
        weightedContribution:
          Math.round(peopleNormalized * norm.people * 10) / 10,
        explanation: `${request.peopleAffected} people affected (scaled against ${maxPeople} peak cohort).`,
      },
      {
        factor: "Supply Availability",
        rawLabel: supplyLabel,
        normalizedScore: supplyScore,
        weight: norm.supply,
        weightedContribution:
          Math.round(supplyScore * norm.supply * 10) / 10,
        explanation: `Evaluates immediate dispatch readiness for ${request.quantity} ${request.unit} of ${request.requiredCategory}.`,
      },
      {
        factor: "Hub Proximity",
        rawLabel: `${distanceKm} km to ${nearestName}`,
        normalizedScore: distanceScore,
        weight: norm.distance,
        weightedContribution:
          Math.round(distanceScore * norm.distance * 10) / 10,
        explanation: `Closer staging distance (${distanceKm} km) supports faster turnaround.`,
      },
      {
        factor: "Access Constraints",
        rawLabel: accessLabel,
        normalizedScore: accessScore,
        weight: norm.access,
        weightedContribution:
          Math.round(accessScore * norm.access * 10) / 10,
        explanation: `Higher score flags corridors needing early route planning due to road hazards.`,
      },
    ];

    const totalScore = Math.round(
      factors.reduce((acc, f) => acc + f.weightedContribution, 0) * 10
    ) / 10;

    const topDrivers = [...factors]
      .sort((a, b) => b.weightedContribution - a.weightedContribution)
      .slice(0, 2)
      .map((f) => `${f.factor} (${f.weightedContribution} pts)`)
      .join(" and ");

    return {
      request,
      totalScore,
      rank: 0,
      factors,
      nearestReliefCentreName: nearestName,
      nearestDistanceKm: distanceKm,
      availableMatchingUnits: invMatch.totalAvailableUnits,
      summaryExplanation: `Score ${totalScore}/100 driven primarily by ${topDrivers}. Decision support only — human review required.`,
    };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);
  return scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}
