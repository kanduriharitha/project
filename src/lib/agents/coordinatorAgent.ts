import { runInventoryAgent, type InventoryAgentDetails } from "@/lib/agents/inventoryAgent";
import { runLogisticsAgent, type LogisticsAgentDetails } from "@/lib/agents/logisticsAgent";
import { runRouteAgent, type RouteAgentDetails } from "@/lib/agents/routeAgent";
import { runWeatherAgent, type WeatherAgentDetails } from "@/lib/agents/weatherAgent";
import { findNearestReliefCentre } from "@/lib/utils/geo";
import type {
  AgentResult,
  ExecutionMode,
  GeoLocation,
  InventoryItem,
  ReliefCentre,
  ReliefRequest,
  RoadHazard,
  Supplier,
  Vehicle,
  WeatherRulesConfig,
  WeatherSnapshot,
} from "@/types";

export interface CoordinatorAgentDetails {
  requestId: string;
  missingInformation: string[];
  conflictsDetected: string[];
  recommendedSupplierId: string | null;
  recommendedVehicleId: string | null;
  recommendedWarehouseName: string | null;
  readyForHumanApproval: boolean;
  subAgentResults: {
    inventory: AgentResult<InventoryAgentDetails>;
    weather: AgentResult<WeatherAgentDetails>;
    route: AgentResult<RouteAgentDetails>;
    logistics: AgentResult<LogisticsAgentDetails>;
  };
  aiNarrativeSummary?: string;
  aiProviderLabel: string;
}

export interface LlmSynthesisInput {
  request: ReliefRequest;
  inventoryResult: AgentResult<InventoryAgentDetails>;
  weatherResult: AgentResult<WeatherAgentDetails>;
  routeResult: AgentResult<RouteAgentDetails>;
  logisticsResult: AgentResult<LogisticsAgentDetails>;
  missingInformation: string[];
  conflictsDetected: string[];
}

export interface LlmSynthesisOutput {
  usedGemini: boolean;
  providerLabel: string;
  summaryText: string;
}

export async function runCoordinatorAgent(params: {
  request: ReliefRequest;
  inventory: InventoryItem[];
  suppliers: Supplier[];
  vehicles: Vehicle[];
  reliefCentres: ReliefCentre[];
  roadHazards: RoadHazard[];
  weatherSnapshot: WeatherSnapshot | null;
  weatherRules: WeatherRulesConfig;
  llmSynthesizer?: (input: LlmSynthesisInput) => Promise<LlmSynthesisOutput>;
}): Promise<AgentResult<CoordinatorAgentDetails>> {
  const {
    request,
    inventory,
    suppliers,
    vehicles,
    reliefCentres,
    roadHazards,
    weatherSnapshot,
    weatherRules,
    llmSynthesizer,
  } = params;

  const executedAt = new Date().toISOString();

  // Step 1: Inventory Agent
  const inventoryResult = runInventoryAgent({ request, inventory, suppliers });

  // Determine origin hub for route & vehicle pickup
  const nearestHub = findNearestReliefCentre(
    request.affectedLocation,
    reliefCentres
  );
  const pickupOrigin: GeoLocation =
    inventoryResult.details.warehouseLat !== null &&
    inventoryResult.details.warehouseLng !== null &&
    inventoryResult.details.recommendedWarehouseName
      ? {
          name: inventoryResult.details.recommendedWarehouseName,
          district: request.affectedLocation.district,
          lat: inventoryResult.details.warehouseLat,
          lng: inventoryResult.details.warehouseLng,
        }
      : nearestHub.centre?.location ?? request.affectedLocation;

  // Step 2: Weather Intelligence Agent
  const weatherResult = runWeatherAgent({
    snapshot: weatherSnapshot,
    rules: weatherRules,
    targetName: request.affectedLocation.name,
  });

  // Step 3: Route Intelligence Agent
  const routeResult = runRouteAgent({
    origin: pickupOrigin,
    request,
    roadHazards,
  });

  // Step 4: Logistics Agent
  const preferLightOr4x4 =
    routeResult.status !== "success" || weatherResult.details.riskLevel === "High";
  const logisticsResult = runLogisticsAgent({
    request,
    pickupLocation: pickupOrigin,
    vehicles,
    preferHighClearanceOrLight: preferLightOr4x4,
  });

  // Step 5: Detect missing information & conflicting recommendations
  const missingInformation: string[] = [];
  if (!weatherResult.details.telemetryAvailable) {
    missingInformation.push(
      "Live Open-Meteo weather readings unavailable; local weather conditions unconfirmed."
    );
  }
  if (inventoryResult.details.totalAvailableUnits < request.quantity) {
    missingInformation.push(
      `Inventory shortfall of ${Math.max(0, request.quantity - inventoryResult.details.totalAvailableUnits)} ${request.unit} for ${request.requiredCategory}.`
    );
  }
  if (!logisticsResult.details.recommendedVehicleId) {
    missingInformation.push(
      "No available idle vehicle found in fleet data."
    );
  }
  if (routeResult.details.corridorRisk === "Unverified Reports Present") {
    missingInformation.push(
      "Unverified road disruption report exists near corridor; field confirmation missing."
    );
  }

  const conflictsDetected: string[] = [];
  if (
    inventoryResult.status === "success" &&
    routeResult.status === "blocked"
  ) {
    conflictsDetected.push(
      "Supply stock is ready for dispatch, but Route Intelligence flagged a Blocked/Flooded hazard on the primary corridor."
    );
  }
  if (
    logisticsResult.status === "success" &&
    weatherResult.details.riskLevel === "High"
  ) {
    conflictsDetected.push(
      "Vehicle capacity is available, but Weather Intelligence indicates High meteorological risk; convoy delay or high-clearance review advised."
    );
  }
  if (
    inventoryResult.details.recommendedItemId &&
    !logisticsResult.details.recommendedVehicleId
  ) {
    conflictsDetected.push(
      "Supplies are stocked in warehouse, but no available vehicle is ready to transport them."
    );
  }

  // Overall status & deterministic recommendation
  const hasBlocked =
    inventoryResult.status === "blocked" ||
    routeResult.status === "blocked" ||
    logisticsResult.status === "blocked";
  const hasWarning =
    inventoryResult.status === "warning" ||
    weatherResult.status === "warning" ||
    routeResult.status === "warning" ||
    logisticsResult.status === "warning";

  const overallStatus: AgentResult["status"] = hasBlocked
    ? "blocked"
    : hasWarning
      ? "warning"
      : "success";

  const readyForHumanApproval =
    Boolean(inventoryResult.details.recommendedSupplierId) &&
    Boolean(logisticsResult.details.recommendedVehicleId);

  const deterministicRecommendation = readyForHumanApproval
    ? `Coordinate ${request.id} (${request.priority}): Source ${request.requiredCategory} via ${inventoryResult.details.recommendedWarehouseName ?? inventoryResult.details.recommendedSupplierName} and propose vehicle ${logisticsResult.details.recommendedVehicleCode}. ${conflictsDetected.length > 0 ? "Resolve flagged route/weather conflicts before dispatch." : "Submit plan for mandatory human operator approval."}`
    : `Hold automated dispatch recommendation for ${request.id}: resolve missing stock or vehicle capacity gaps before operator sign-off.`;

  const reasoning: string[] = [
    `Inventory: ${inventoryResult.recommendation}`,
    `Weather: ${weatherResult.recommendation}`,
    `Route: ${routeResult.recommendation}`,
    `Logistics: ${logisticsResult.recommendation}`,
  ];

  if (conflictsDetected.length > 0) {
    reasoning.push(`Conflicts detected: ${conflictsDetected.join(" | ")}`);
  }
  if (missingInformation.length > 0) {
    reasoning.push(`Missing info: ${missingInformation.join(" | ")}`);
  }

  let executionMode: ExecutionMode = "rule-based-fallback";
  let aiProviderLabel = "Deterministic Rule-Based Coordinator (No LLM)";
  let aiNarrativeSummary: string | undefined;

  if (llmSynthesizer) {
    const synthesis = await llmSynthesizer({
      request,
      inventoryResult,
      weatherResult,
      routeResult,
      logisticsResult,
      missingInformation,
      conflictsDetected,
    });
    if (synthesis.usedGemini) {
      executionMode = "gemini-ai";
    }
    aiProviderLabel = synthesis.providerLabel;
    aiNarrativeSummary = synthesis.summaryText;
  }

  return {
    agent: "coordinator",
    agentDisplayName: "Relief Coordinator Agent",
    status: overallStatus,
    recommendation: deterministicRecommendation,
    reasoning,
    confidence: null,
    confidenceBasis:
      "Multi-agent coordination combines deterministic checks across inventory, weather, route hazards, and logistics; human approval is always required.",
    requiresHumanApproval: true,
    executionMode,
    executedAt,
    inputsSummary: {
      requestId: request.id,
      priority: request.priority,
      peopleAffected: request.peopleAffected,
      conflictsCount: conflictsDetected.length,
      missingInfoCount: missingInformation.length,
    },
    details: {
      requestId: request.id,
      missingInformation,
      conflictsDetected,
      recommendedSupplierId: inventoryResult.details.recommendedSupplierId,
      recommendedVehicleId: logisticsResult.details.recommendedVehicleId,
      recommendedWarehouseName:
        inventoryResult.details.recommendedWarehouseName,
      readyForHumanApproval,
      subAgentResults: {
        inventory: inventoryResult,
        weather: weatherResult,
        route: routeResult,
        logistics: logisticsResult,
      },
      aiNarrativeSummary,
      aiProviderLabel,
    },
  };
}
