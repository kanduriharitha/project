import { describe, expect, it } from "vitest";
import { runLogisticsAgent } from "@/lib/agents/logisticsAgent";
import { SEED_REQUESTS, SEED_VEHICLES } from "@/lib/data/seedData";

describe("Logistics Agent Vehicle Assignment", () => {
  it("matches an available vehicle with sufficient capacity", () => {
    const req = SEED_REQUESTS[0]; // 500 canisters drinking water
    const result = runLogisticsAgent({
      request: req,
      pickupLocation: {
        name: "Tirupati",
        district: "Tirupati",
        lat: 13.631,
        lng: 79.425,
      },
      vehicles: SEED_VEHICLES,
    });

    expect(result.status).toBe("success");
    expect(result.requiresHumanApproval).toBe(true);
    expect(result.details.recommendedVehicleId).toBe("VEH-DEMO-01");
    expect(result.details.availableCapacityUnits).toBeGreaterThanOrEqual(500);
  });

  it("prefers Medical Cold-Chain Van for Essential medicines when available", () => {
    const medReq = SEED_REQUESTS[1]; // 120 packs Essential medicines
    const result = runLogisticsAgent({
      request: medReq,
      pickupLocation: {
        name: "Renigunta",
        district: "Tirupati",
        lat: 13.639,
        lng: 79.51,
      },
      vehicles: SEED_VEHICLES,
    });

    expect(result.status).toBe("success");
    expect(result.details.recommendedVehicleId).toBe("VEH-DEMO-03");
    expect(result.details.recommendedVehicleType).toBe("Medical Cold-Chain Van");
  });

  it("returns blocked when no vehicles are Available", () => {
    const busyFleet = SEED_VEHICLES.map((v) => ({
      ...v,
      status: "In Transit" as const,
    }));
    const result = runLogisticsAgent({
      request: SEED_REQUESTS[0],
      pickupLocation: {
        name: "Tirupati",
        district: "Tirupati",
        lat: 13.631,
        lng: 79.425,
      },
      vehicles: busyFleet,
    });

    expect(result.status).toBe("blocked");
    expect(result.details.recommendedVehicleId).toBeNull();
  });
});
