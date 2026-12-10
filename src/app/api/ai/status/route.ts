import { NextResponse } from "next/server";

function isKeyConfigured(key: string | undefined): boolean {
  if (!key) return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed === "your_google_gemini_api_key_here") return false;
  return true;
}

export async function GET() {
  const configured = isKeyConfigured(process.env.GEMINI_API_KEY);
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

  return NextResponse.json({
    provider: "Google Gemini",
    configured,
    model,
    mode: configured ? "gemini-ai" : "rule-based-fallback",
    statusMessage: configured
      ? `Server-side Gemini API configured (model: ${model}).`
      : "GEMINI_API_KEY not configured. Running deterministic rule-based agent fallbacks.",
  });
}
