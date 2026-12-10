import { calculateDistanceKm } from "@/lib/utils/geo";
import type {
  AgentResult,
  GeoLocation,
  ReliefRequest,
  Vehicle,
} from "@/types";

export interface LogisticsAgentDetails {
  recommendedVehicleId: string | null;
  recommendedVehicleCode: string | null;
  recommendedVehicleType: string | null;
  availableCapacityUnits: number | null;
  distanceToPickupKm: number | null;
  candidateCount: number;
  positionDisclaimer: string;
}

export function runLogisticsAgent(params: {
  request: ReliefRequest;
  pickupLocation: GeoLocation;
  vehicles: Vehicle[];
  preferHighClearanceOrLight?: boolean;
}): AgentResult<LogisticsAgentDetails> {
  const {
    request,
    pickupLocation,
    vehicles,
    preferHighClearanceOrLight = false,
  } = params;
  const executedAt = new Date().toISOString();

  const eligible = vehicles
    .filter(
      (v) =>
        v.status === "Available" &&
        v.assignedRequestId === null &&
        v.availableCapacityUnits >= request.quantity
    )
    .map((vehicle) => {
      const distanceToPickupKm = calculateDistanceKm(
        vehicle.currentLocation,
        pickupLocation
      );
      let fitPenalty = distanceToPickupKm;

      if (
        request.requiredCategory === "Essential medicines" &&
        vehicle.type === "Medical Cold-Chain Van"
      ) {
        fitPenalty -= 30;
      }
      if (
        request.requiredCategory === "Drinking water" &&
        vehicle.type === "Water Tanker"
      ) {
        fitPenalty -= 25;
      }
      if (preferHighClearanceOrLight && vehicle.type === "4x4 Utility Van") {
        fitPenalty -= 20;
      }

      return { vehicle, distanceToPickupKm, fitPenalty };
    })
    .sort((a, b) => a.fitPenalty - b.fitPenalty);

  // If none can fit full quantity in one trip, inspect partially capable available vehicles
  const partialCandidates =
    eligible.length === 0
      ? vehicles
          .filter((v) => v.status === "Available" && v.assignedRequestId === null)
          .map((vehicle) => ({
            vehicle,
            distanceToPickupKm: calculateDistanceKm(
              vehicle.currentLocation,
              pickupLocation
            ),
            fitPenalty: 0,
          }))
          .sort(
            (a, b) =>
              b.vehicle.availableCapacityUnits - a.vehicle.availableCapacityUnits
          )
      : [];

  const chosen = eligible[0] ?? partialCandidates[0] ?? null;

  let status: AgentResult["status"] = "success";
  let recommendation = "";
  const reasoning: string[] = [];

  if (!chosen) {
    status = "blocked";
    recommendation = `No idle vehicles currently available for ${request.id} (${request.quantity} ${request.unit}). Reassign fleet or await vehicle return.`;
    reasoning.push(
      `Checked ${vehicles.length} fleet vehicles; all are currently In Transit, Assigned, Delayed, or in Maintenance.`
    );
  } else if (eligible.length > 0) {
    status = "success";
    recommendation = `Assign ${chosen.vehicle.registrationCode} (${chosen.vehicle.type}, ${chosen.vehicle.availableCapacityUnits} units capacity, ~${chosen.distanceToPickupKm} km from pickup ${pickupLocation.name}).`;
    reasoning.push(
      `Vehicle meets full load requirement (${request.quantity} <= ${chosen.vehicle.availableCapacityUnits} units available capacity).`
    );
    reasoning.push(
      `Simulated current position: ${chosen.vehicle.currentLocation.name} (not live GPS).`
    );
    if (preferHighClearanceOrLight) {
      reasoning.push(
        "Route hazard/caution advisory factored into vehicle suitability ranking."
      );
    }
  } else {
    status = "warning";
    recommendation = `Partial capacity match: ${chosen.vehicle.registrationCode} (${chosen.vehicle.availableCapacityUnits} units) is the largest available vehicle for ${request.quantity} ${request.unit}; multi-trip or split dispatch needed.`;
    reasoning.push(
      `No single available vehicle holds ${request.quantity} units. Largest idle asset holds ${chosen.vehicle.availableCapacityUnits} units.`
    );
  }

  return {
    agent: "logistics",
    agentDisplayName: "Logistics Agent",
    status,
    recommendation,
    reasoning,
    confidence: chosen
      ? Math.min(
          1,
          Math.round(
            (chosen.vehicle.availableCapacityUnits /
              Math.max(1, request.quantity)) *
              100
          ) / 100
        )
      : 0,
    confidenceBasis: chosen
      ? `Capacity-to-load match ratio (${chosen.vehicle.availableCapacityUnits}/${request.quantity} units, capped at 1.0) using simulated fleet positions.`
      : "Zero available fleet units matched.",
    requiresHumanApproval: true,
    executionMode: "rule-based-fallback",
    executedAt,
    inputsSummary: {
      requestId: request.id,
      requiredUnits: request.quantity,
      pickupLocation: pickupLocation.name,
      fleetSize: vehicles.length,
    },
    details: {
      recommendedVehicleId: chosen?.vehicle.id ?? null,
      recommendedVehicleCode: chosen?.vehicle.registrationCode ?? null,
      recommendedVehicleType: chosen?.vehicle.type ?? null,
      availableCapacityUnits: chosen?.vehicle.availableCapacityUnits ?? null,
      distanceToPickupKm: chosen?.distanceToPickupKm ?? null,
      candidateCount: eligible.length,
      positionDisclaimer:
        "Vehicle locations are simulated demonstration coordinates, not live GPS telemetry.",
    },
  };
}
