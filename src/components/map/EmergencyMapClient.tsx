"use client";

import React, { useEffect } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import type {
  EmergencyIncident,
  InventoryItem,
  ReliefCentre,
  RoadHazard,
  Supplier,
  Vehicle,
} from "@/types";

export interface MapSelectedEntity {
  kind:
    | "Incident"
    | "Relief Centre"
    | "Warehouse"
    | "Supplier"
    | "Vehicle"
    | "Road Hazard";
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  details: Array<{ label: string; value: string }>;
  safetyNote?: string;
}

function createPinIcon(color: string, label: string, shape: "circle" | "square" = "circle") {
  const radius = shape === "square" ? "6px" : "9999px";
  return L.divIcon({
    className: "resqflow-map-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:${radius};background:${color};border:2px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.45);color:#050b16;font-weight:800;font-size:11px;">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

const ICONS = {
  incident: createPinIcon("#f97316", "!"),
  centre: createPinIcon("#22d3ee", "H", "square"),
  warehouse: createPinIcon("#2dd4bf", "W", "square"),
  supplier: createPinIcon("#38bdf8", "S"),
  vehicle: createPinIcon("#34d399", "V"),
  hazard: createPinIcon("#ef4444", "X"),
};

function FlyToFocus({
  focusCoords,
}: {
  focusCoords: { lat: number; lng: number } | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (focusCoords) {
      map.flyTo([focusCoords.lat, focusCoords.lng], 12, { duration: 0.7 });
    }
  }, [focusCoords, map]);
  return null;
}

export default function EmergencyMapClient({
  incidents,
  reliefCentres,
  warehouses,
  suppliers,
  vehicles,
  hazards,
  layers,
  focusCoords,
  onSelect,
}: {
  incidents: EmergencyIncident[];
  reliefCentres: ReliefCentre[];
  warehouses: InventoryItem[];
  suppliers: Supplier[];
  vehicles: Vehicle[];
  hazards: RoadHazard[];
  layers: {
    incidents: boolean;
    centres: boolean;
    warehouses: boolean;
    suppliers: boolean;
    vehicles: boolean;
    hazards: boolean;
  };
  focusCoords: { lat: number; lng: number } | null;
  onSelect: (entity: MapSelectedEntity) => void;
}) {
  // Deduplicate warehouses by warehouseName
  const uniqueWarehouses = Array.from(
    new Map(warehouses.map((w) => [w.warehouseName, w])).values()
  );

  return (
    <MapContainer
      center={[13.52, 79.28]}
      zoom={9}
      className="h-[520px] w-full rounded-xl z-0"
      scrollWheelZoom={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FlyToFocus focusCoords={focusCoords} />

      {layers.incidents &&
        incidents.map((inc) => (
          <Marker
            key={inc.id}
            position={[inc.location.lat, inc.location.lng]}
            icon={ICONS.incident}
            eventHandlers={{
              click: () =>
                onSelect({
                  kind: "Incident",
                  id: inc.id,
                  title: inc.title,
                  subtitle: `${inc.location.name}, ${inc.location.district} (DEMONSTRATION DATA)`,
                  lat: inc.location.lat,
                  lng: inc.location.lng,
                  details: [
                    { label: "Type", value: inc.type },
                    { label: "Severity", value: inc.severity },
                    { label: "Status", value: inc.status },
                    { label: "Affected People", value: String(inc.affectedPeople) },
                    { label: "Notes", value: inc.description },
                  ],
                }),
            }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-orange-300">{inc.title}</p>
                <p className="text-slate-300">
                  Severity: {inc.severity} · {inc.affectedPeople} affected
                </p>
                <p className="mt-1 text-[10px] text-orange-200">
                  DEMONSTRATION DATA
                </p>
              </div>
            </Popup>
          </Marker>
        ))}

      {layers.centres &&
        reliefCentres.map((rc) => (
          <Marker
            key={rc.id}
            position={[rc.location.lat, rc.location.lng]}
            icon={ICONS.centre}
            eventHandlers={{
              click: () =>
                onSelect({
                  kind: "Relief Centre",
                  id: rc.id,
                  title: rc.name,
                  subtitle: `${rc.location.name}, ${rc.location.district} (DEMONSTRATION DATA)`,
                  lat: rc.location.lat,
                  lng: rc.location.lng,
                  details: [
                    {
                      label: "Occupancy",
                      value: `${rc.currentOccupancy} / ${rc.capacityPeople}`,
                    },
                    { label: "Coordinator Role", value: rc.coordinatorRole },
                  ],
                }),
            }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-cyan-300">{rc.name}</p>
                <p>
                  Occupancy: {rc.currentOccupancy}/{rc.capacityPeople}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}

      {layers.warehouses &&
        uniqueWarehouses.map((wh) => (
          <Marker
            key={wh.warehouseName}
            position={[wh.warehouseLocation.lat, wh.warehouseLocation.lng]}
            icon={ICONS.warehouse}
            eventHandlers={{
              click: () => {
                const itemsAtWh = warehouses.filter(
                  (i) => i.warehouseName === wh.warehouseName
                );
                onSelect({
                  kind: "Warehouse",
                  id: wh.id,
                  title: wh.warehouseName,
                  subtitle: `${wh.warehouseLocation.name} (DEMONSTRATION DATA)`,
                  lat: wh.warehouseLocation.lat,
                  lng: wh.warehouseLocation.lng,
                  details: itemsAtWh.map((i) => ({
                    label: i.category,
                    value: `${i.name}: ${i.quantity} ${i.unit}`,
                  })),
                });
              },
            }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-teal-300">{wh.warehouseName}</p>
                <p>Demo supply staging warehouse</p>
              </div>
            </Popup>
          </Marker>
        ))}

      {layers.suppliers &&
        suppliers.map((sup) => (
          <Marker
            key={sup.id}
            position={[sup.location.lat, sup.location.lng]}
            icon={ICONS.supplier}
            eventHandlers={{
              click: () =>
                onSelect({
                  kind: "Supplier",
                  id: sup.id,
                  title: sup.name,
                  subtitle: `${sup.location.name} (Fictional Demo Contact)`,
                  lat: sup.location.lat,
                  lng: sup.location.lng,
                  details: [
                    { label: "Status", value: sup.availabilityStatus },
                    {
                      label: "Supplies",
                      value: sup.availableSupplies.join(", "),
                    },
                    { label: "Lead Time", value: `${sup.leadTimeHours} hours` },
                    { label: "Demo Contact", value: sup.contactPhone },
                  ],
                }),
            }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-sky-300">{sup.name}</p>
                <p>Status: {sup.availabilityStatus}</p>
              </div>
            </Popup>
          </Marker>
        ))}

      {layers.vehicles &&
        vehicles.map((veh) => (
          <Marker
            key={veh.id}
            position={[veh.currentLocation.lat, veh.currentLocation.lng]}
            icon={ICONS.vehicle}
            eventHandlers={{
              click: () =>
                onSelect({
                  kind: "Vehicle",
                  id: veh.id,
                  title: `${veh.registrationCode} · ${veh.type}`,
                  subtitle: `${veh.currentLocation.name} (Simulated Position — Not Live GPS)`,
                  lat: veh.currentLocation.lat,
                  lng: veh.currentLocation.lng,
                  details: [
                    { label: "Status", value: veh.status },
                    {
                      label: "Assigned Order",
                      value: veh.assignedRequestId ?? "Unassigned",
                    },
                    {
                      label: "Available Capacity",
                      value: `${veh.availableCapacityUnits} / ${veh.maxCapacityUnits} units`,
                    },
                    { label: "Team", value: veh.driverLabel },
                  ],
                  safetyNote:
                    "Simulated vehicle coordinates for demonstration only; not live GPS.",
                }),
            }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-emerald-300">
                  {veh.registrationCode}
                </p>
                <p>
                  {veh.type} · {veh.status}
                </p>
                <p className="text-[10px] text-slate-400">
                  Simulated position (not live GPS)
                </p>
              </div>
            </Popup>
          </Marker>
        ))}

      {layers.hazards &&
        hazards.map((haz) => {
          const midLat = (haz.fromLocation.lat + haz.toLocation.lat) / 2;
          const midLng = (haz.fromLocation.lng + haz.toLocation.lng) / 2;
          const lineColor =
            haz.severity === "High"
              ? "#ef4444"
              : haz.severity === "Moderate"
                ? "#f97316"
                : "#eab308";

          return (
            <React.Fragment key={haz.id}>
              <Polyline
                positions={[
                  [haz.fromLocation.lat, haz.fromLocation.lng],
                  [haz.toLocation.lat, haz.toLocation.lng],
                ]}
                pathOptions={{
                  color: lineColor,
                  weight: 5,
                  dashArray:
                    haz.status === "Unverified Report" ? "6, 8" : undefined,
                  opacity: 0.85,
                }}
              />
              <Marker
                position={[midLat, midLng]}
                icon={ICONS.hazard}
                eventHandlers={{
                  click: () =>
                    onSelect({
                      kind: "Road Hazard",
                      id: haz.id,
                      title: haz.roadName,
                      subtitle: `${haz.status} · ${haz.severity} Severity (DEMONSTRATION DATA)`,
                      lat: midLat,
                      lng: midLng,
                      details: [
                        {
                          label: "Corridor",
                          value: `${haz.fromLocation.name} → ${haz.toLocation.name}`,
                        },
                        { label: "Status", value: haz.status },
                        { label: "Report Note", value: haz.sourceNote },
                      ],
                      safetyNote:
                        "Never claim a road is safe based only on this map or an unverified report. Field verification is mandatory.",
                    }),
                }}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold text-rose-300">{haz.roadName}</p>
                    <p>
                      {haz.status} ({haz.severity})
                    </p>
                  </div>
                </Popup>
              </Marker>
            </React.Fragment>
          );
        })}
    </MapContainer>
  );
}
