"use client";

import React, { useState } from "react";
import {
  History,
  Navigation,
  Plus,
  Truck,
  X,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import { MONITORED_LOCATIONS } from "@/lib/data/seedData";
import { formatDateTime, sanitizeInput } from "@/lib/utils/format";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { Vehicle, VehicleStatus } from "@/types";

const VEHICLE_TYPES: Vehicle["type"][] = [
  "Heavy Relief Truck",
  "4x4 Utility Van",
  "Medical Cold-Chain Van",
  "Water Tanker",
  "Rescue Boat Carrier",
];

const VEHICLE_STATUSES: VehicleStatus[] = [
  "Available",
  "Assigned",
  "In Transit",
  "Delayed",
  "Maintenance",
];

export default function VehiclesPage() {
  const {
    state,
    registerVehicle,
    assignVehicleToRequest,
    updateVehicleStatus,
    simulateVehicleStep,
  } = useResQFlow();

  const [registerOpen, setRegisterOpen] = useState(false);
  const [assignModalVehicle, setAssignModalVehicle] = useState<Vehicle | null>(
    null
  );
  const [selectedRequestId, setSelectedRequestId] = useState<string>("");
  const [historyVehicle, setHistoryVehicle] = useState<Vehicle | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [regForm, setRegForm] = useState({
    registrationCode: "",
    type: "Heavy Relief Truck" as Vehicle["type"],
    locationName: "Tirupati",
    maxCapacityUnits: "600",
    driverLabel: "Operator Team Foxtrot (Demo)",
  });

  const assignableRequests = state.requests.filter(
    (r) =>
      r.status === "Pending" ||
      r.status === "Approved" ||
      r.status === "Assigned"
  );

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = sanitizeInput(regForm.registrationCode, 40);
    const cleanDriver = sanitizeInput(regForm.driverLabel, 80);
    const cap = Number(regForm.maxCapacityUnits);

    if (cleanCode.length < 3) {
      setFormError("Vehicle registration code must be at least 3 characters.");
      return;
    }
    if (Number.isNaN(cap) || cap < 10 || cap > 50000) {
      setFormError("Max capacity must be between 10 and 50,000 units.");
      return;
    }
    if (!cleanDriver) {
      setFormError("Operator team label is required.");
      return;
    }

    const loc =
      MONITORED_LOCATIONS.find((l) => l.name === regForm.locationName) ??
      MONITORED_LOCATIONS[0];

    registerVehicle({
      registrationCode: cleanCode.includes("(Sim)")
        ? cleanCode
        : `${cleanCode} (Sim)`,
      type: regForm.type,
      currentLocation: loc,
      assignedRequestId: null,
      status: "Available",
      maxCapacityUnits: Math.round(cap),
      availableCapacityUnits: Math.round(cap),
      driverLabel: cleanDriver,
    });
    setRegisterOpen(false);
    setFormError(null);
    setRegForm({
      registrationCode: "",
      type: "Heavy Relief Truck",
      locationName: "Tirupati",
      maxCapacityUnits: "600",
      driverLabel: "Operator Team Foxtrot (Demo)",
    });
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalVehicle || !selectedRequestId) return;
    assignVehicleToRequest(assignModalVehicle.id, selectedRequestId);
    setAssignModalVehicle(null);
    setSelectedRequestId("");
  };

  return (
    <div className="space-y-6">
      {/* Disclaimer + Register Button */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge variant="warning">
            Simulated Vehicle Positions — Not Live GPS
          </Badge>
          <p className="mt-1 text-xs text-slate-400">
            Track simulated fleet positions, assign vehicles to approved orders,
            and inspect delivery history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setRegisterOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" />
          Register Demo Vehicle
        </button>
      </div>

      {/* Fleet Table */}
      <Card>
        <CardHeader
          title={`Relief Fleet (${state.vehicles.length} vehicles)`}
          subtitle="DEMONSTRATION DATA — coordinates represent simulated positions only"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 bg-navy-900/70 text-slate-400">
              <tr>
                <th className="px-4 py-3">Vehicle ID / Code</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Simulated Location</th>
                <th className="px-4 py-3">Assigned Order</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Available Capacity</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-700/50">
              {state.vehicles.map((veh) => (
                <tr key={veh.id} className="hover:bg-navy-800/40">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">
                      {veh.registrationCode}
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
                      {veh.id} · {veh.driverLabel}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-200">{veh.type}</td>
                  <td className="px-4 py-3">
                    <p className="text-white">{veh.currentLocation.name}</p>
                    <p className="font-mono text-[10px] text-cyan-400">
                      Sim: {veh.currentLocation.lat.toFixed(3)},{" "}
                      {veh.currentLocation.lng.toFixed(3)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {veh.assignedRequestId ? (
                      <Badge variant="cyan">{veh.assignedRequestId}</Badge>
                    ) : (
                      <span className="text-slate-500">Unassigned</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Update status for ${veh.registrationCode}`}
                      value={veh.status}
                      onChange={(e) =>
                        updateVehicleStatus(
                          veh.id,
                          e.target.value as VehicleStatus
                        )
                      }
                      className="rounded-md border border-navy-700 bg-navy-950 px-2 py-1 text-xs text-white"
                    >
                      {VEHICLE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-medium text-white">
                    {veh.availableCapacityUnits} / {veh.maxCapacityUnits} units
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => simulateVehicleStep(veh.id)}
                        title="Advance simulated sample position"
                        className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/20"
                      >
                        <Navigation className="h-3 w-3" />
                        Track Sim
                      </button>
                      <button
                        type="button"
                        disabled={
                          veh.status === "Maintenance" ||
                          assignableRequests.length === 0
                        }
                        onClick={() => {
                          setAssignModalVehicle(veh);
                          setSelectedRequestId(assignableRequests[0]?.id ?? "");
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-navy-600 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-navy-700 disabled:opacity-40"
                      >
                        <Truck className="h-3 w-3" />
                        Assign
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryVehicle(veh)}
                        className="inline-flex items-center gap-1 rounded-md border border-navy-600 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-navy-700"
                      >
                        <History className="h-3 w-3" />
                        History ({veh.history.length})
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Register Vehicle Modal */}
      {registerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Register Demo Vehicle"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
            <div className="flex items-center justify-between border-b border-navy-700 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                Register Demo Relief Vehicle
              </h3>
              <button
                type="button"
                onClick={() => setRegisterOpen(false)}
                aria-label="Close modal"
                className="rounded p-1 text-slate-400 hover:bg-navy-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRegister} className="space-y-3.5 p-5 text-xs">
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-rose-200"
                >
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-medium text-slate-300">
                  Vehicle Code / ID *
                </label>
                <input
                  type="text"
                  required
                  value={regForm.registrationCode}
                  onChange={(e) =>
                    setRegForm((f) => ({
                      ...f,
                      registrationCode: e.target.value,
                    }))
                  }
                  placeholder="e.g., AP-03-RQ-622"
                  className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">
                    Vehicle Type *
                  </label>
                  <select
                    value={regForm.type}
                    onChange={(e) =>
                      setRegForm((f) => ({
                        ...f,
                        type: e.target.value as Vehicle["type"],
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    {VEHICLE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-300">
                    Starting Hub (Sim) *
                  </label>
                  <select
                    value={regForm.locationName}
                    onChange={(e) =>
                      setRegForm((f) => ({
                        ...f,
                        locationName: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    {MONITORED_LOCATIONS.map((loc) => (
                      <option key={loc.name} value={loc.name}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">
                    Max Capacity (units) *
                  </label>
                  <input
                    type="number"
                    min={10}
                    required
                    value={regForm.maxCapacityUnits}
                    onChange={(e) =>
                      setRegForm((f) => ({
                        ...f,
                        maxCapacityUnits: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Operator Team Label *
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.driverLabel}
                    onChange={(e) =>
                      setRegForm((f) => ({ ...f, driverLabel: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRegisterOpen(false)}
                  className="rounded-lg border border-navy-600 px-4 py-2 text-slate-300 hover:bg-navy-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-navy-950 hover:bg-cyan-400"
                >
                  Register Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Vehicle Modal */}
      {assignModalVehicle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Assign Vehicle to Request"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
            <div className="flex items-center justify-between border-b border-navy-700 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                Assign {assignModalVehicle.registrationCode}
              </h3>
              <button
                type="button"
                onClick={() => setAssignModalVehicle(null)}
                aria-label="Close modal"
                className="rounded p-1 text-slate-400 hover:bg-navy-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleAssignSubmit}
              className="space-y-4 p-5 text-xs"
            >
              <p className="text-slate-300">
                Available capacity:{" "}
                <strong className="text-white">
                  {assignModalVehicle.availableCapacityUnits} units
                </strong>
              </p>
              <div>
                <label className="block font-medium text-slate-300">
                  Select Relief Request *
                </label>
                <select
                  value={selectedRequestId}
                  onChange={(e) => setSelectedRequestId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                >
                  {assignableRequests.map((req) => (
                    <option key={req.id} value={req.id}>
                      {req.id} · {req.affectedLocation.name} ({req.quantity}{" "}
                      {req.unit} {req.requiredCategory})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModalVehicle(null)}
                  className="rounded-lg border border-navy-600 px-4 py-2 text-slate-300 hover:bg-navy-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-navy-950 hover:bg-cyan-400"
                >
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delivery History Modal */}
      {historyVehicle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vehicle Delivery History"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
            <div className="flex items-center justify-between border-b border-navy-700 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                Delivery History · {historyVehicle.registrationCode}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryVehicle(null)}
                aria-label="Close modal"
                className="rounded p-1 text-slate-400 hover:bg-navy-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 space-y-2.5 overflow-y-auto p-5 text-xs">
              {historyVehicle.history.length === 0 ? (
                <p className="py-6 text-center text-slate-400">
                  No completed or dispatched deliveries recorded yet for this
                  vehicle.
                </p>
              ) : (
                historyVehicle.history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg border border-navy-700 bg-navy-900/60 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        {h.requestId} → {h.destination}
                      </span>
                      <Badge
                        variant={h.status === "Delivered" ? "success" : "cyan"}
                      >
                        {h.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-slate-300">{h.notes}</p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      {formatDateTime(h.deliveredAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
