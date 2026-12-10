import type {
  GeoLocation,
  WeatherForecastPoint,
  WeatherRulesConfig,
  WeatherSnapshot,
} from "@/types";

export function interpretWmoWeatherCode(code: number): string {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy / Overcast";
  if (code === 45 || code === 48) return "Fog / Mist";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow / Ice pellets";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 95 && code <= 99) return "Thunderstorm";
  return `WMO Code ${code}`;
}

export interface WeatherRiskAssessment {
  riskLevel: "High" | "Moderate" | "Low" | "Unknown";
  reasons: string[];
  triggeredRules: string[];
}

export function evaluateWeatherRisk(
  snapshot: WeatherSnapshot | null,
  rules: WeatherRulesConfig
): WeatherRiskAssessment {
  if (!snapshot || !snapshot.available || !snapshot.current) {
    return {
      riskLevel: "Unknown",
      reasons: [
        snapshot?.errorMessage ||
          "Live weather telemetry from Open-Meteo is unavailable. Do not assume clear weather.",
      ],
      triggeredRules: ["telemetry_unavailable"],
    };
  }

  const { precipitationMm, windSpeedKmh, weatherCode } = snapshot.current;
  const peakForecastRain = snapshot.forecast.reduce(
    (max, pt) => Math.max(max, pt.precipitationMm),
    precipitationMm
  );
  const peakForecastWind = snapshot.forecast.reduce(
    (max, pt) => Math.max(max, pt.windSpeedKmh),
    windSpeedKmh
  );

  const triggeredRules: string[] = [];
  const reasons: string[] = [];

  if (peakForecastRain >= rules.highRainMmThreshold) {
    triggeredRules.push("high_rainfall");
    reasons.push(
      `Rainfall (${peakForecastRain.toFixed(1)} mm/h peak) meets or exceeds high-risk threshold (${rules.highRainMmThreshold} mm/h).`
    );
  } else if (peakForecastRain >= rules.moderateRainMmThreshold) {
    triggeredRules.push("moderate_rainfall");
    reasons.push(
      `Rainfall (${peakForecastRain.toFixed(1)} mm/h peak) meets moderate-risk threshold (${rules.moderateRainMmThreshold} mm/h).`
    );
  }

  if (peakForecastWind >= rules.highWindKmhThreshold) {
    triggeredRules.push("high_wind");
    reasons.push(
      `Wind speed (${peakForecastWind.toFixed(1)} km/h peak) meets or exceeds high-risk threshold (${rules.highWindKmhThreshold} km/h).`
    );
  } else if (peakForecastWind >= rules.moderateWindKmhThreshold) {
    triggeredRules.push("moderate_wind");
    reasons.push(
      `Wind speed (${peakForecastWind.toFixed(1)} km/h peak) meets moderate-risk threshold (${rules.moderateWindKmhThreshold} km/h).`
    );
  }

  if (weatherCode >= 95) {
    triggeredRules.push("thunderstorm_code");
    reasons.push(`Active thunderstorm WMO code (${weatherCode}) reported.`);
  }

  if (
    triggeredRules.includes("high_rainfall") ||
    triggeredRules.includes("high_wind") ||
    triggeredRules.includes("thunderstorm_code")
  ) {
    return { riskLevel: "High", reasons, triggeredRules };
  }

  if (
    triggeredRules.includes("moderate_rainfall") ||
    triggeredRules.includes("moderate_wind")
  ) {
    return { riskLevel: "Moderate", reasons, triggeredRules };
  }

  return {
    riskLevel: "Low",
    reasons: [
      `Current and short-term forecast readings (peak rain ${peakForecastRain.toFixed(1)} mm/h, peak wind ${peakForecastWind.toFixed(1)} km/h) remain below configured thresholds.`,
    ],
    triggeredRules: ["within_thresholds"],
  };
}

interface OpenMeteoResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    precipitation?: number;
    rain?: number;
    wind_speed_10m?: number;
    weather_code?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
    wind_speed_10m?: number[];
    weather_code?: number[];
  };
}

export async function fetchOpenMeteoWeather(
  location: GeoLocation
): Promise<WeatherSnapshot> {
  const fetchedAt = new Date().toISOString();
  const source = "Open-Meteo Forecast API (api.open-meteo.com)";

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(location.lat));
  url.searchParams.set("longitude", String(location.lng));
  url.searchParams.set(
    "current",
    "temperature_2m,precipitation,rain,wind_speed_10m,weather_code"
  );
  url.searchParams.set(
    "hourly",
    "temperature_2m,precipitation,wind_speed_10m,weather_code"
  );
  url.searchParams.set("forecast_days", "2");
  url.searchParams.set("timezone", "Asia/Kolkata");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(url.toString(), {
      signal: controller.signal,
      cache: "no-store",
    });

    if (response.status === 429) {
      return {
        location,
        fetchedAt,
        source,
        available: false,
        errorMessage: "Open-Meteo API rate limit reached (HTTP 429). Please retry shortly.",
        forecast: [],
      };
    }

    if (!response.ok) {
      return {
        location,
        fetchedAt,
        source,
        available: false,
        errorMessage: `Open-Meteo returned HTTP ${response.status}. Live readings unavailable.`,
        forecast: [],
      };
    }

    const data = (await response.json()) as OpenMeteoResponse;
    if (!data.current || typeof data.current.temperature_2m !== "number") {
      return {
        location,
        fetchedAt,
        source,
        available: false,
        errorMessage: "Open-Meteo response was missing current weather fields.",
        forecast: [],
      };
    }

    const weatherCode = Number(data.current.weather_code ?? 0);
    const precipitationVal =
      typeof data.current.precipitation === "number"
        ? data.current.precipitation
        : Number(data.current.rain ?? 0);

    const forecast: WeatherForecastPoint[] = [];
    const times = data.hourly?.time ?? [];
    const temps = data.hourly?.temperature_2m ?? [];
    const precips = data.hourly?.precipitation ?? [];
    const winds = data.hourly?.wind_speed_10m ?? [];
    const codes = data.hourly?.weather_code ?? [];

    const nowMs = Date.now();
    for (let i = 0; i < times.length && forecast.length < 12; i += 1) {
      const tMs = Date.parse(times[i]);
      if (!Number.isNaN(tMs) && tMs >= nowMs - 3600_000) {
        forecast.push({
          time: times[i],
          temperatureC: Number(temps[i] ?? 0),
          precipitationMm: Number(precips[i] ?? 0),
          windSpeedKmh: Number(winds[i] ?? 0),
          weatherCode: Number(codes[i] ?? 0),
        });
      }
    }

    return {
      location,
      fetchedAt,
      source,
      available: true,
      current: {
        temperatureC: Number(data.current.temperature_2m),
        precipitationMm: precipitationVal,
        windSpeedKmh: Number(data.current.wind_speed_10m ?? 0),
        weatherCode,
        conditionLabel: interpretWmoWeatherCode(weatherCode),
      },
      forecast,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      location,
      fetchedAt,
      source,
      available: false,
      errorMessage: isAbort
        ? "Open-Meteo request timed out. Live weather data unavailable."
        : "Unable to reach Open-Meteo API (network offline or blocked). No simulated live readings invented.",
      forecast: [],
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
