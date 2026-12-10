"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertOctagon,
  Filter,
  MapPin,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { MapSelectedEntity } from "@/components/map/EmergencyMapClient";

const EmergencyMapClient = dynamic(
  () => import("@/components/map/EmergencyMapClient"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-xl border border-navy-700 bg-navy-900 text-xs text-slate-400">
        Loading OpenStreetMap &amp; Leaflet layers...
      </div>
    ),
  }
);

export default function LiveEmergencyMapPage() {
  const { state } = useResQFlow();
  const [searchTerm, setSearchTerm] = useState("");
  const [selected, setSelected] = useState<MapSelectedEntity | null>(null);
  const [focusCoords, setFocusCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [layers, setLayers] = useState({
    incidents: true,
    centres: true,
    warehouses: true,
    suppliers: true,
    vehicles: true,
    hazards: true,
  });

  const q = searchTerm.trim().toLowerCase();

  const filteredData = useMemo(() => {
    if (!q) {
      return {
        incidents: state.incidents,
        centres: state.reliefCentres,
        warehouses: state.inventory,
        suppliers: state.suppliers,
        vehicles: state.vehicles,
        hazards: state.roadHazards,
      };
    }
    return {
      incidents: state.incidents.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.location.name.toLowerCase().includes(q)
      ),
      centres: state.reliefCentres.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.location.name.toLowerCase().includes(q)
      ),
      warehouses: state.inventory.filter(
        (w) =>
          w.warehouseName.toLowerCase().includes(q) ||
          w.warehouseLocation.name.toLowerCase().includes(q)
      ),
      suppliers: state.suppliers.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.location.name.toLowerCase().includes(q)
      ),
      vehicles: state.vehicles.filter(
        (v) =>
          v.registrationCode.toLowerCase().includes(q) ||
          v.currentLocation.name.toLowerCase().includes(q)
      ),
      hazards: state.roadHazards.filter(
        (h) =>
          h.roadName.toLowerCase().includes(q) ||
          h.fromLocation.name.toLowerCase().includes(q) ||
          h.toLocation.name.toLowerCase().includes(q)
      ),
    };
  }, [q, state]);

  const searchableLocations = useMemo(() => {
    const all: Array<{ label: string; lat: number; lng: number }> = [
      ...filteredData.incidents.map((i) => ({
        label: `Incident: ${i.location.name}`,
        lat: i.location.lat,
        lng: i.location.lng,
      })),
      ...filteredData.centres.map((c) => ({
        label: `Relief Centre: ${c.location.name}`,
        lat: c.location.lat,
        lng: c.location.lng,
      })),
      ...filteredData.suppliers.map((s) => ({
        label: `Supplier: ${s.name}`,
        lat: s.location.lat,
        lng: s.location.lng,
      })),
    ];
    return all.slice(0, 6);
  }, [filteredData]);

  const toggleLayer = (key: keyof typeof layers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-5">
      {/* Safety Warning Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-500/35 bg-orange-500/10 px-4 py-3 text-xs text-orange-200">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" />
          <div>
            <p className="font-semibold text-orange-200">
              DEMONSTRATION DATA &amp; ROUTE SAFETY NOTICE
            </p>
            <p className="mt-0.5 text-orange-200/85">
              All incidents, warehouses, vehicles (simulated positions), and road
              closures in Andhra Pradesh are sample demonstration markers. Never
              claim a road is safe based only on a map or an unverified report.
            </p>
          </div>
        </div>
        <Badge variant="warning">OpenStreetMap + Leaflet</Badge>
      </div>

      {/* Search & Layer Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Chittoor, Tirupati, Srikalahasti, vehicle, hazard..."
              aria-label="Filter map locations"
              className="w-full rounded-lg border border-navy-700 bg-navy-950 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
              <Filter className="h-3.5 w-3.5" /> Layers:
            </span>
            {(
              [
                ["incidents", "Incidents", "bg-orange-500"],
                ["centres", "Relief Centres", "bg-cyan-400"],
                ["warehouses", "Warehouses", "bg-teal-400"],
                ["suppliers", "Suppliers", "bg-sky-400"],
                ["vehicles", "Vehicles (Sim)", "bg-emerald-400"],
                ["hazards", "Road Hazards", "bg-rose-500"],
              ] as const
            ).map(([key, label, dot]) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleLayer(key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  layers[key]
                    ? "border-cyan-500/50 bg-navy-800 text-white"
                    : "border-navy-700 bg-navy-950 text-slate-500"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${dot}`} />
                {label}
              </button>
            ))}
          </div>
        </div>

        {q.length >= 2 && searchableLocations.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-navy-700/60 pt-3">
            <span className="text-[11px] text-slate-400">Quick focus:</span>
            {searchableLocations.map((loc) => (
              <button
                key={loc.label}
                type="button"
                onClick={() => setFocusCoords({ lat: loc.lat, lng: loc.lng })}
                className="inline-flex items-center gap-1 rounded-md border border-navy-700 bg-navy-900 px-2.5 py-1 text-[11px] text-cyan-300 hover:bg-navy-800"
              >
                <MapPin className="h-3 w-3" />
                {loc.label}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Map + Details Side Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 overflow-hidden rounded-xl border border-navy-700/80 shadow-panel">
          <EmergencyMapClient
            incidents={filteredData.incidents}
            reliefCentres={filteredData.centres}
            warehouses={filteredData.warehouses}
            suppliers={filteredData.suppliers}
            vehicles={filteredData.vehicles}
            hazards={filteredData.hazards}
            layers={layers}
            focusCoords={focusCoords}
            onSelect={setSelected}
          />
        </div>

        <div className="space-y-4">
          {/* Location Details Panel */}
          <Card>
            <CardHeader
              title="Location Details Panel"
              subtitle="Click any marker or hazard on the map"
            />
            <div className="p-4">
              {!selected ? (
                <div className="rounded-lg border border-dashed border-navy-700 bg-navy-900/60 p-5 text-center text-xs text-slate-400">
                  Select a marker on the Andhra Pradesh map to inspect live
                  demo details, capacity, or reported road hazard notes.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="cyan">{selected.kind}</Badge>
                    <span className="font-mono text-[11px] text-slate-400">
                      {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {selected.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {selected.subtitle}
                    </p>
                  </div>
                  <dl className="divide-y divide-navy-700/60 rounded-lg border border-navy-700/70 bg-navy-900/60">
                    {selected.details.map((d) => (
                      <div
                        key={d.label}
                        className="flex flex-col gap-0.5 px-3 py-2 text-xs"
                      >
                        <dt className="text-[11px] text-slate-400">
                          {d.label}
                        </dt>
                        <dd className="font-medium text-slate-200">
                          {d.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {selected.safetyNote && (
                    <div className="flex items-start gap-2 rounded-lg border border-orange-500/35 bg-orange-500/10 p-2.5 text-[11px] text-orange-200">
                      <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-400" />
                      <span>{selected.safetyNote}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </Card>

          {/* Map Legend */}
          <Card>
            <CardHeader title="Map Legend" subtitle="Marker icons & road lines" />
            <div className="grid grid-cols-2 gap-2.5 p-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-bold text-navy-950">
                  !
                </span>
                <span className="text-slate-300">Incident (Demo)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-cyan-400 text-[10px] font-bold text-navy-950">
                  H
                </span>
                <span className="text-slate-300">Relief Centre</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-teal-400 text-[10px] font-bold text-navy-950">
                  W
                </span>
                <span className="text-slate-300">Warehouse</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-400 text-[10px] font-bold text-navy-950">
                  S
                </span>
                <span className="text-slate-300">Supplier</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[10px] font-bold text-navy-950">
                  V
                </span>
                <span className="text-slate-300">Vehicle (Sim)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                  X
                </span>
                <span className="text-slate-300">Road Hazard</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
