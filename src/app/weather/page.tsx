"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CloudRain,
  RefreshCw,
  Sliders,
  Thermometer,
  Wind,
} from "lucide-react";
import {
  CartesianGrid,
  ComposedChart,
  Bar,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useResQFlow } from "@/context/ResQFlowContext";
import { MONITORED_LOCATIONS } from "@/lib/data/seedData";
import {
  evaluateWeatherRisk,
  interpretWmoWeatherCode,
} from "@/lib/services/weatherService";
import { formatDateTime, formatShortTime } from "@/lib/utils/format";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { GeoLocation, WeatherSnapshot } from "@/types";

export default function WeatherIntelligencePage() {
  const { state, updateWeatherRules } = useResQFlow();
  const [selectedLoc, setSelectedLoc] = useState<GeoLocation>(
    MONITORED_LOCATIONS[0]
  );
  const [snapshot, setSnapshot] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [rulesDraft, setRulesDraft] = useState(state.weatherRules);

  useEffect(() => {
    setRulesDraft(state.weatherRules);
  }, [state.weatherRules]);

  const loadWeather = useCallback(async (loc: GeoLocation) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/weather?lat=${loc.lat}&lng=${loc.lng}&name=${encodeURIComponent(loc.name)}&district=${encodeURIComponent(loc.district)}`
      );
      if (!res.ok) {
        setSnapshot({
          location: loc,
          fetchedAt: new Date().toISOString(),
          source: "Open-Meteo Forecast API (api.open-meteo.com)",
          available: false,
          errorMessage: `Weather endpoint returned HTTP ${res.status}. Live data unavailable.`,
          forecast: [],
        });
        return;
      }
      const data = (await res.json()) as WeatherSnapshot;
      setSnapshot(data);
    } catch {
      setSnapshot({
        location: loc,
        fetchedAt: new Date().toISOString(),
        source: "Open-Meteo Forecast API (api.open-meteo.com)",
        available: false,
        errorMessage:
          "Network error reaching weather service. No simulated live readings invented.",
        forecast: [],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(selectedLoc);
  }, [selectedLoc, loadWeather]);

  const risk = useMemo(
    () => evaluateWeatherRisk(snapshot, state.weatherRules),
    [snapshot, state.weatherRules]
  );

  const forecastChartData = useMemo(() => {
    if (!snapshot?.forecast) return [];
    return snapshot.forecast.map((pt) => ({
      time: formatShortTime(pt.time),
      temp: pt.temperatureC,
      rain: pt.precipitationMm,
      wind: pt.windSpeedKmh,
      condition: interpretWmoWeatherCode(pt.weatherCode),
    }));
  }, [snapshot]);

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      rulesDraft.moderateRainMmThreshold < 0 ||
      rulesDraft.highRainMmThreshold < rulesDraft.moderateRainMmThreshold ||
      rulesDraft.moderateWindKmhThreshold < 0 ||
      rulesDraft.highWindKmhThreshold < rulesDraft.moderateWindKmhThreshold
    ) {
      return;
    }
    updateWeatherRules(rulesDraft);
  };

  return (
    <div className="space-y-6">
      {/* Location Selector & Refresh */}
      <Card className="p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="weather-location-select"
              className="text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Monitored Location:
            </label>
            <select
              id="weather-location-select"
              value={selectedLoc.name}
              onChange={(e) => {
                const found = MONITORED_LOCATIONS.find(
                  (l) => l.name === e.target.value
                );
                if (found) setSelectedLoc(found);
              }}
              className="rounded-lg border border-navy-600 bg-navy-950 px-3 py-2 text-xs font-medium text-white focus:border-cyan-400 focus:outline-none"
            >
              {MONITORED_LOCATIONS.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.name} ({loc.district} District)
                </option>
              ))}
            </select>
            <span className="font-mono text-[11px] text-slate-400">
              {selectedLoc.lat.toFixed(4)}, {selectedLoc.lng.toFixed(4)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void loadWeather(selectedLoc)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Open-Meteo Telemetry
          </button>
        </div>
      </Card>

      {/* Unavailable Fallback State */}
      {!loading && snapshot && !snapshot.available && (
        <div
          role="alert"
          className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-orange-400" />
            <div>
              <h2 className="text-sm font-semibold text-orange-200">
                Live Weather Data Unavailable (Fallback State)
              </h2>
              <p className="mt-1 text-xs text-orange-200/90">
                {snapshot.errorMessage}
              </p>
              <p className="mt-2 text-[11px] text-slate-300">
                Source attempted: {snapshot.source} · Checked at{" "}
                {formatDateTime(snapshot.fetchedAt)}. ResQFlow AI never invents
                live weather readings when the API cannot be reached.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Current Readings + Risk Indicator */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Current Temperature</span>
            <Thermometer className="h-4 w-4 text-orange-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {loading
              ? "..."
              : snapshot?.available && snapshot.current
                ? `${snapshot.current.temperatureC.toFixed(1)} °C`
                : "Unavailable"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {snapshot?.current?.conditionLabel ?? "No live reading"}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Rainfall / Precip</span>
            <CloudRain className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {loading
              ? "..."
              : snapshot?.available && snapshot.current
                ? `${snapshot.current.precipitationMm.toFixed(1)} mm`
                : "Unavailable"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Threshold: ≥ {state.weatherRules.highRainMmThreshold} mm/h High
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Wind Speed (10m)</span>
            <Wind className="h-4 w-4 text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {loading
              ? "..."
              : snapshot?.available && snapshot.current
                ? `${snapshot.current.windSpeedKmh.toFixed(1)} km/h`
                : "Unavailable"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Threshold: ≥ {state.weatherRules.highWindKmhThreshold} km/h High
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Rule-Based Risk</span>
            <Badge
              variant={
                risk.riskLevel === "High"
                  ? "danger"
                  : risk.riskLevel === "Moderate" ||
                      risk.riskLevel === "Unknown"
                    ? "warning"
                    : "success"
              }
            >
              {risk.riskLevel}
            </Badge>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-200">
            {risk.reasons[0]}
          </p>
          {snapshot && (
            <p className="mt-2 text-[10px] text-slate-500">
              Source: {snapshot.source} · {formatDateTime(snapshot.fetchedAt)}
            </p>
          )}
        </Card>
      </div>

      {/* Forecast Chart + Configurable Rules */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={`12-Hour Forecast — ${selectedLoc.name}`}
            subtitle={
              snapshot?.available
                ? `Open-Meteo hourly precipitation (mm) and temperature (°C) · Updated ${formatDateTime(snapshot.fetchedAt)}`
                : "Forecast unavailable while offline/unreachable"
            }
          />
          <div className="p-4">
            {loading ? (
              <div className="flex h-64 items-center justify-center text-xs text-slate-400">
                Fetching Open-Meteo forecast...
              </div>
            ) : !snapshot?.available || forecastChartData.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-navy-700 text-xs text-slate-400">
                No forecast series to display because live API telemetry is
                unavailable.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={forecastChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#172b52" />
                    <XAxis
                      dataKey="time"
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                    />
                    <YAxis
                      yAxisId="left"
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0c1830",
                        borderColor: "#203969",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="rain"
                      name="Precipitation (mm)"
                      fill="#22d3ee"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="temp"
                      name="Temp (°C)"
                      stroke="#f97316"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Card>

        {/* Configurable Risk Thresholds */}
        <Card>
          <CardHeader
            title="Configurable Risk Rules"
            subtitle="Transparent thresholds for weather alerts"
            action={<Sliders className="h-4 w-4 text-cyan-400" />}
          />
          <form onSubmit={handleSaveRules} className="space-y-3.5 p-4 text-xs">
            <div>
              <label
                htmlFor="mod-rain"
                className="block font-medium text-slate-300"
              >
                Moderate Rainfall Threshold (mm/h)
              </label>
              <input
                id="mod-rain"
                type="number"
                min={0}
                step={0.5}
                value={rulesDraft.moderateRainMmThreshold}
                onChange={(e) =>
                  setRulesDraft((r) => ({
                    ...r,
                    moderateRainMmThreshold: Number(e.target.value),
                  }))
                }
                className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
              />
            </div>

            <div>
              <label
                htmlFor="high-rain"
                className="block font-medium text-slate-300"
              >
                High Rainfall Threshold (mm/h)
              </label>
              <input
                id="high-rain"
                type="number"
                min={rulesDraft.moderateRainMmThreshold}
                step={0.5}
                value={rulesDraft.highRainMmThreshold}
                onChange={(e) =>
                  setRulesDraft((r) => ({
                    ...r,
                    highRainMmThreshold: Number(e.target.value),
                  }))
                }
                className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
              />
            </div>

            <div>
              <label
                htmlFor="mod-wind"
                className="block font-medium text-slate-300"
              >
                Moderate Wind Threshold (km/h)
              </label>
              <input
                id="mod-wind"
                type="number"
                min={0}
                step={1}
                value={rulesDraft.moderateWindKmhThreshold}
                onChange={(e) =>
                  setRulesDraft((r) => ({
                    ...r,
                    moderateWindKmhThreshold: Number(e.target.value),
                  }))
                }
                className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
              />
            </div>

            <div>
              <label
                htmlFor="high-wind"
                className="block font-medium text-slate-300"
              >
                High Wind Threshold (km/h)
              </label>
              <input
                id="high-wind"
                type="number"
                min={rulesDraft.moderateWindKmhThreshold}
                step={1}
                value={rulesDraft.highWindKmhThreshold}
                onChange={(e) =>
                  setRulesDraft((r) => ({
                    ...r,
                    highWindKmhThreshold: Number(e.target.value),
                  }))
                }
                className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-cyan-500 px-3 py-2 font-semibold text-navy-950 hover:bg-cyan-400"
            >
              Apply Risk Rules
            </button>
          </form>
        </Card>
      </div>

      {/* Forecast Table */}
      {snapshot?.available && snapshot.forecast.length > 0 && (
        <Card>
          <CardHeader
            title="Hourly Forecast Breakdown"
            subtitle={`Source: ${snapshot.source}`}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-700 bg-navy-900/60 text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">Condition</th>
                  <th className="px-4 py-2.5">Temp (°C)</th>
                  <th className="px-4 py-2.5">Rainfall (mm)</th>
                  <th className="px-4 py-2.5">Wind (km/h)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/50">
                {snapshot.forecast.map((pt) => (
                  <tr key={pt.time} className="hover:bg-navy-800/40">
                    <td className="px-4 py-2.5 font-mono text-slate-300">
                      {formatDateTime(pt.time)}
                    </td>
                    <td className="px-4 py-2.5 text-white">
                      {interpretWmoWeatherCode(pt.weatherCode)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-200">
                      {pt.temperatureC.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-cyan-300">
                      {pt.precipitationMm.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-200">
                      {pt.windSpeedKmh.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
