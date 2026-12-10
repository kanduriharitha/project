import { evaluateWeatherRisk } from "@/lib/services/weatherService";
import type {
  AgentResult,
  WeatherRulesConfig,
  WeatherSnapshot,
} from "@/types";

export interface WeatherAgentDetails {
  riskLevel: "High" | "Moderate" | "Low" | "Unknown";
  triggeredRules: string[];
  telemetryAvailable: boolean;
  source: string;
  fetchedAt: string;
}

export function runWeatherAgent(params: {
  snapshot: WeatherSnapshot | null;
  rules: WeatherRulesConfig;
  targetName: string;
}): AgentResult<WeatherAgentDetails> {
  const { snapshot, rules, targetName } = params;
  const executedAt = new Date().toISOString();
  const assessment = evaluateWeatherRisk(snapshot, rules);

  let status: AgentResult["status"] = "success";
  let recommendation = `Weather risk at ${targetName} is Low under configured thresholds.`;

  if (assessment.riskLevel === "High") {
    status = "warning";
    recommendation = `High weather risk detected for ${targetName}. Delay non-essential travel or require waterproof/high-clearance convoy clearance from human coordinator.`;
  } else if (assessment.riskLevel === "Moderate") {
    status = "warning";
    recommendation = `Moderate weather risk detected for ${targetName}. Monitor rainfall/wind updates closely and confirm road drainage before dispatch.`;
  } else if (assessment.riskLevel === "Unknown") {
    status = "warning";
    recommendation = `Weather telemetry unavailable for ${targetName}. Proceed with caution and verify local conditions manually before approval.`;
  }

  return {
    agent: "weather",
    agentDisplayName: "Weather Intelligence Agent",
    status,
    recommendation,
    reasoning: assessment.reasons,
    confidence: null,
    confidenceBasis:
      "Rule-based threshold evaluation over Open-Meteo telemetry (or unavailable fallback); no probabilistic confidence score invented.",
    requiresHumanApproval: true,
    executionMode: "rule-based-fallback",
    executedAt,
    inputsSummary: {
      targetName,
      telemetryAvailable: Boolean(snapshot?.available),
      highRainMmThreshold: rules.highRainMmThreshold,
      highWindKmhThreshold: rules.highWindKmhThreshold,
    },
    details: {
      riskLevel: assessment.riskLevel,
      triggeredRules: assessment.triggeredRules,
      telemetryAvailable: Boolean(snapshot?.available),
      source: snapshot?.source ?? "Not fetched",
      fetchedAt: snapshot?.fetchedAt ?? executedAt,
    },
  };
}
