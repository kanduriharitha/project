import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

interface AnalyzeRequestBody {
  requestSummary: string;
  inventoryRecommendation: string;
  weatherRecommendation: string;
  routeRecommendation: string;
  logisticsRecommendation: string;
  missingInformation: string[];
  conflictsDetected: string[];
}

function isKeyConfigured(key: string | undefined): boolean {
  if (!key) return false;
  const trimmed = key.trim();
  return Boolean(trimmed) && trimmed !== "your_google_gemini_api_key_here";
}

function buildDeterministicSummary(body: AnalyzeRequestBody): string {
  const lines: string[] = [
    `[Rule-Based Coordination Synthesis] ${body.requestSummary}`,
    `• Supply Plan: ${body.inventoryRecommendation}`,
    `• Weather Check: ${body.weatherRecommendation}`,
    `• Route Guidance: ${body.routeRecommendation}`,
    `• Vehicle Match: ${body.logisticsRecommendation}`,
  ];
  if (body.conflictsDetected.length > 0) {
    lines.push(`• Conflicts Flagged: ${body.conflictsDetected.join("; ")}`);
  }
  if (body.missingInformation.length > 0) {
    lines.push(`• Missing Telemetry/Info: ${body.missingInformation.join("; ")}`);
  }
  lines.push(
    "• Safety Gate: Human operator approval is mandatory prior to any dispatch or procurement."
  );
  return lines.join("\n");
}

export async function POST(request: NextRequest) {
  let body: AnalyzeRequestBody;
  try {
    body = (await request.json()) as AnalyzeRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (!body || typeof body.requestSummary !== "string" || !body.requestSummary.trim()) {
    return NextResponse.json(
      { error: "requestSummary is required." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

  if (!isKeyConfigured(apiKey)) {
    return NextResponse.json({
      usedGemini: false,
      model,
      providerLabel: "Rule-Based Fallback (GEMINI_API_KEY not configured)",
      summaryText: buildDeterministicSummary(body),
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey!.trim() });
    const prompt = [
      "You are the Relief Coordinator AI assistant inside ResQFlow AI (a hackathon emergency logistics decision-support prototype).",
      "Strictly obey these safety constraints:",
      "1. Never claim a road is safe based only on map data or unverified reports.",
      "2. Never instruct autonomous dispatch, autonomous purchasing, or medical diagnosis.",
      "3. Explicitly state that authorized human operator approval is required.",
      "4. Base your synthesis strictly on the structured agent findings below; do not invent facts, stocks, or weather numbers.",
      "",
      `Request: ${body.requestSummary}`,
      `Inventory Agent: ${body.inventoryRecommendation}`,
      `Weather Agent: ${body.weatherRecommendation}`,
      `Route Agent: ${body.routeRecommendation}`,
      `Logistics Agent: ${body.logisticsRecommendation}`,
      `Missing Info: ${body.missingInformation.length ? body.missingInformation.join("; ") : "None"}`,
      `Conflicts: ${body.conflictsDetected.length ? body.conflictsDetected.join("; ") : "None"}`,
      "",
      "Provide a concise 4-bullet operational briefing for the human relief coordinator.",
    ].join("\n");

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
    });

    const text = response.text?.trim();
    if (!text) {
      return NextResponse.json({
        usedGemini: false,
        model,
        providerLabel: "Rule-Based Fallback (Empty Gemini response)",
        summaryText: buildDeterministicSummary(body),
      });
    }

    return NextResponse.json({
      usedGemini: true,
      model,
      providerLabel: `Google Gemini (${model})`,
      summaryText: text,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown Gemini API error";
    const isRateLimit = message.includes("429") || message.toLowerCase().includes("quota");
    return NextResponse.json({
      usedGemini: false,
      model,
      providerLabel: isRateLimit
        ? "Rule-Based Fallback (Gemini rate limit reached)"
        : "Rule-Based Fallback (Gemini API unavailable)",
      errorDetail: message,
      summaryText: buildDeterministicSummary(body),
    });
  }
}
