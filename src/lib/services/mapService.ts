import { calculateDistanceKm, segmentProximityKm } from "@/lib/utils/geo";
import type { GeoLocation, RoadHazard } from "@/types";

export interface EvaluatedHazardMatch {
  hazard: RoadHazard;
  proximityKm: number;
  impactsCorridor: boolean;
}

export interface RouteEvaluationResult {
  origin: GeoLocation;
  destination: GeoLocation;
  directDistanceKm: number;
  matchingHazards: EvaluatedHazardMatch[];
  corridorRisk: "Blocked / High Risk" | "Restricted / Caution" | "Unverified Reports Present" | "No Reported Hazards (Unverified)";
  candidateGuidance: string;
  safetyDisclaimer: string;
}

const SAFETY_DISCLAIMER =
  "Map and hazard layers reflect demonstration/reported conditions only. Never assume a road is safe based solely on map status or unverified reports; field verification is required before dispatch.";

export function evaluateRouteHazards(
  origin: GeoLocation,
  destination: GeoLocation,
  hazards: RoadHazard[]
): RouteEvaluationResult {
  const directDistanceKm = calculateDistanceKm(origin, destination);

  const matchingHazards: EvaluatedHazardMatch[] = hazards
    .map((hazard) => {
      const midLat = (hazard.fromLocation.lat + hazard.toLocation.lat) / 2;
      const midLng = (hazard.fromLocation.lng + hazard.toLocation.lng) / 2;
      const midPoint = { lat: midLat, lng: midLng };

      const proximityToMid = segmentProximityKm(origin, destination, midPoint);
      const proximityToFrom = segmentProximityKm(
        origin,
        destination,
        hazard.fromLocation
      );
      const proximityToTo = segmentProximityKm(
        origin,
        destination,
        hazard.toLocation
      );
      const minProximity = Math.min(
        proximityToMid,
        proximityToFrom,
        proximityToTo
      );

      const destNearHazard =
        calculateDistanceKm(destination, hazard.toLocation) <= 12 ||
        calculateDistanceKm(destination, hazard.fromLocation) <= 12;

      const impactsCorridor = minProximity <= 12 || destNearHazard;

      return {
        hazard,
        proximityKm: minProximity,
        impactsCorridor,
      };
    })
    .filter((m) => m.impactsCorridor)
    .sort((a, b) => a.proximityKm - b.proximityKm);

  const hasHighOrBlocked = matchingHazards.some(
    (m) =>
      m.hazard.status === "Blocked" ||
      m.hazard.status === "Flooded" ||
      m.hazard.severity === "High"
  );
  const hasRestricted = matchingHazards.some(
    (m) =>
      m.hazard.status === "Single-Lane Restricted" ||
      m.hazard.severity === "Moderate"
  );
  const hasUnverified = matchingHazards.some(
    (m) => m.hazard.status === "Unverified Report"
  );

  let corridorRisk: RouteEvaluationResult["corridorRisk"] =
    "No Reported Hazards (Unverified)";
  let candidateGuidance =
    "No active demo hazards intersect this direct corridor. Field reconnaissance and local authority clearance are still required prior to travel.";

  if (hasHighOrBlocked) {
    corridorRisk = "Blocked / High Risk";
    const names = matchingHazards
      .filter((m) => m.hazard.severity === "High" || m.hazard.status === "Blocked" || m.hazard.status === "Flooded")
      .map((m) => m.hazard.roadName)
      .join("; ");
    candidateGuidance = `Reported severe hazard(s) along corridor (${names}). Propose alternate staging bypass and require human route clearance before dispatching heavy vehicles.`;
  } else if (hasRestricted) {
    corridorRisk = "Restricted / Caution";
    candidateGuidance =
      "Single-lane or moderate restrictions reported near corridor. Recommend smaller 4x4 utility vehicles or staggered convoy pending field confirmation.";
  } else if (hasUnverified) {
    corridorRisk = "Unverified Reports Present";
    candidateGuidance =
      "Unverified disruption reports exist near this corridor. Treat route status as uncertain until field teams confirm passage.";
  }

  return {
    origin,
    destination,
    directDistanceKm,
    matchingHazards,
    corridorRisk,
    candidateGuidance,
    safetyDisclaimer: SAFETY_DISCLAIMER,
  };
}
