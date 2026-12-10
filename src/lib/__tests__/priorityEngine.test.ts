import { describe, expect, it } from "vitest";
import { rankReliefRequests } from "@/lib/services/priorityEngine";
import {
  DEFAULT_PRIORITY_WEIGHTS,
  SEED_INVENTORY,
  SEED_RELIEF_CENTRES,
  SEED_REQUESTS,
  SEED_ROAD_HAZARDS,
  SEED_SUPPLIERS,
} from "@/lib/data/seedData";

describe("Smart Relief Priority Engine", () => {
  it("ranks active requests and excludes Delivered/Cancelled by default", () => {
    const ranked = rankReliefRequests({
      requests: SEED_REQUESTS,
      inventory: SEED_INVENTORY,
      suppliers: SEED_SUPPLIERS,
      reliefCentres: SEED_RELIEF_CENTRES,
      roadHazards: SEED_ROAD_HAZARDS,
      weights: DEFAULT_PRIORITY_WEIGHTS,
    });

    expect(ranked.length).toBe(5);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[0].request.priority).toBe("Critical");
    expect(ranked.some((r) => r.request.status === "Delivered")).toBe(false);
  });

  it("produces 5 transparent weighted factor scores summing to totalScore", () => {
    const ranked = rankReliefRequests({
      requests: SEED_REQUESTS,
      inventory: SEED_INVENTORY,
      suppliers: SEED_SUPPLIERS,
      reliefCentres: SEED_RELIEF_CENTRES,
      roadHazards: SEED_ROAD_HAZARDS,
      weights: DEFAULT_PRIORITY_WEIGHTS,
    });

    const first = ranked[0];
    expect(first.factors).toHaveLength(5);
    const sum = first.factors.reduce(
      (acc, f) => acc + f.weightedContribution,
      0
    );
    expect(Math.abs(sum - first.totalScore)).toBeLessThan(0.5);
  });

  it("responds dynamically when urgency weight is zeroed and people weight dominates", () => {
    const ranked = rankReliefRequests({
      requests: SEED_REQUESTS,
      inventory: SEED_INVENTORY,
      suppliers: SEED_SUPPLIERS,
      reliefCentres: SEED_RELIEF_CENTRES,
      roadHazards: SEED_ROAD_HAZARDS,
      weights: {
        urgencyWeight: 0,
        peopleAffectedWeight: 100,
        supplyAvailabilityWeight: 0,
        distanceWeight: 0,
        accessConstraintWeight: 0,
      },
    });

    expect(ranked[0].request.peopleAffected).toBe(950);
    expect(ranked[0].totalScore).toBe(100);
  });
});
