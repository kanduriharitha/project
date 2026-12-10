import { describe, expect, it } from "vitest";
import { evaluateRouteHazards } from "@/lib/services/mapService";
import { SEED_ROAD_HAZARDS } from "@/lib/data/seedData";

describe("Route Hazard Evaluation", () => {
  it("flags Blocked / High Risk when corridor intersects flooded causeway", () => {
    const evaluation = evaluateRouteHazards(
      { name: "Renigunta", district: "Tirupati", lat: 13.6355, lng: 79.5082 },
      { name: "Srikalahasti", district: "Tirupati", lat: 13.7498, lng: 79.7036 },
      SEED_ROAD_HAZARDS
    );

    expect(evaluation.corridorRisk).toBe("Blocked / High Risk");
    expect(evaluation.matchingHazards.length).toBeGreaterThanOrEqual(1);
    expect(evaluation.safetyDisclaimer).toContain("Never assume a road is safe");
  });

  it("never claims a road is verified safe even with zero reported hazards", () => {
    const evaluation = evaluateRouteHazards(
      { name: "Tirupati", district: "Tirupati", lat: 13.6288, lng: 79.4192 },
      { name: "Tirupati Hub", district: "Tirupati", lat: 13.631, lng: 79.425 },
      []
    );

    expect(evaluation.corridorRisk).toBe("No Reported Hazards (Unverified)");
    expect(evaluation.candidateGuidance.toLowerCase()).toContain(
      "field reconnaissance"
    );
  });
});
