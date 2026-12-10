import { describe, expect, it } from "vitest";
import { runCoordinatorAgent } from "@/lib/agents/coordinatorAgent";
import {
  DEFAULT_WEATHER_RULES,
  SEED_INVENTORY,
  SEED_RELIEF_CENTRES,
  SEED_REQUESTS,
  SEED_ROAD_HAZARDS,
  SEED_SUPPLIERS,
  SEED_VEHICLES,
} from "@/lib/data/seedData";

describe("Relief Coordinator Agent", () => {
  it("runs all sub-agents in sequence, detects conflicts & missing weather, and requires human approval", async () => {
    const result = await runCoordinatorAgent({
      request: SEED_REQUESTS[0], // Srikalahasti water request (flooded NH-71 corridor)
      inventory: SEED_INVENTORY,
      suppliers: SEED_SUPPLIERS,
      vehicles: SEED_VEHICLES,
      reliefCentres: SEED_RELIEF_CENTRES,
      roadHazards: SEED_ROAD_HAZARDS,
      weatherSnapshot: null, // unavailable weather
      weatherRules: DEFAULT_WEATHER_RULES,
    });

    expect(result.agent).toBe("coordinator");
    expect(result.requiresHumanApproval).toBe(true);
    expect(result.executionMode).toBe("rule-based-fallback");
    expect(result.details.subAgentResults.inventory.status).toBe("success");
    expect(result.details.subAgentResults.route.status).toBe("blocked");
    expect(result.details.conflictsDetected.length).toBeGreaterThanOrEqual(1);
    expect(result.details.missingInformation.length).toBeGreaterThanOrEqual(1);
  });

  it("uses optional LLM synthesizer cleanly when Gemini succeeds", async () => {
    const result = await runCoordinatorAgent({
      request: SEED_REQUESTS[1],
      inventory: SEED_INVENTORY,
      suppliers: SEED_SUPPLIERS,
      vehicles: SEED_VEHICLES,
      reliefCentres: SEED_RELIEF_CENTRES,
      roadHazards: SEED_ROAD_HAZARDS,
      weatherSnapshot: {
        location: SEED_REQUESTS[1].affectedLocation,
        fetchedAt: "2026-12-10T07:00:00Z",
        source: "Open-Meteo Forecast API",
        available: true,
        current: {
          temperatureC: 27.4,
          precipitationMm: 1.2,
          windSpeedKmh: 12,
          weatherCode: 3,
          conditionLabel: "Partly cloudy / Overcast",
        },
        forecast: [],
      },
      weatherRules: DEFAULT_WEATHER_RULES,
      llmSynthesizer: async () => ({
        usedGemini: true,
        providerLabel: "Google Gemini (gemini-2.5-flash)",
        summaryText: "Synthesized briefing awaiting human coordinator sign-off.",
      }),
    });

    expect(result.executionMode).toBe("gemini-ai");
    expect(result.details.aiProviderLabel).toContain("Google Gemini");
    expect(result.details.aiNarrativeSummary).toContain("human coordinator");
  });
});
