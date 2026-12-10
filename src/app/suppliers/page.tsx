"use client";

import React, { useMemo, useState } from "react";
import {
  Edit3,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import { MONITORED_LOCATIONS, SUPPLY_CATEGORIES } from "@/lib/data/seedData";
import { sanitizeInput } from "@/lib/utils/format";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Supplier, SupplierAvailability, SupplyCategory } from "@/types";

interface SupplierFormState {
  name: string;
  locationName: string;
  availableSupplies: SupplyCategory[];
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  availabilityStatus: SupplierAvailability;
  leadTimeHours: string;
}

export default function SuppliersPage() {
  const { state, addSupplier, updateSupplier, deleteSupplier } = useResQFlow();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState<SupplierFormState>({
    name: "",
    locationName: "Tirupati",
    availableSupplies: ["Drinking water"],
    contactName: "Demo Dispatch Desk",
    contactPhone: "+91-000-555-0199",
    contactEmail: "demo-desk@resqflow.example",
    availabilityStatus: "Available",
    leadTimeHours: "3",
  });

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.suppliers.filter((s) => {
      if (statusFilter !== "All" && s.availabilityStatus !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          s.name.toLowerCase().includes(q) ||
          s.location.name.toLowerCase().includes(q) ||
          s.availableSupplies.some((sup) => sup.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [search, state.suppliers, statusFilter]);

  const openAdd = () => {
    setEditingId(null);
    setFormError(null);
    setForm({
      name: "",
      locationName: "Tirupati",
      availableSupplies: ["Drinking water"],
      contactName: "Demo Dispatch Desk",
      contactPhone: "+91-000-555-0199",
      contactEmail: "demo-desk@resqflow.example",
      availabilityStatus: "Available",
      leadTimeHours: "3",
    });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditingId(s.id);
    setFormError(null);
    setForm({
      name: s.name,
      locationName: s.location.name,
      availableSupplies: [...s.availableSupplies],
      contactName: s.contactName,
      contactPhone: s.contactPhone,
      contactEmail: s.contactEmail,
      availabilityStatus: s.availabilityStatus,
      leadTimeHours: String(s.leadTimeHours),
    });
    setModalOpen(true);
  };

  const toggleSupplyCategory = (cat: SupplyCategory) => {
    setForm((f) => {
      const exists = f.availableSupplies.includes(cat);
      return {
        ...f,
        availableSupplies: exists
          ? f.availableSupplies.filter((c) => c !== cat)
          : [...f.availableSupplies, cat],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeInput(form.name, 120);
    const cleanContact = sanitizeInput(form.contactName, 80);
    const cleanPhone = sanitizeInput(form.contactPhone, 40);
    const cleanEmail = sanitizeInput(form.contactEmail, 100);
    const leadHours = Number(form.leadTimeHours);

    if (cleanName.length < 2) {
      setFormError("Supplier name must be at least 2 characters.");
      return;
    }
    if (form.availableSupplies.length === 0) {
      setFormError("Select at least one available supply category.");
      return;
    }
    if (!cleanContact || !cleanPhone || !cleanEmail.includes("@")) {
      setFormError("Provide valid fictional demo contact details.");
      return;
    }
    if (Number.isNaN(leadHours) || leadHours < 1 || leadHours > 168) {
      setFormError("Lead time must be between 1 and 168 hours.");
      return;
    }

    const loc =
      MONITORED_LOCATIONS.find((l) => l.name === form.locationName) ??
      MONITORED_LOCATIONS[0];

    const payload = {
      name: cleanName,
      location: loc,
      availableSupplies: form.availableSupplies,
      contactName: cleanContact,
      contactPhone: cleanPhone,
      contactEmail: cleanEmail,
      availabilityStatus: form.availabilityStatus,
      leadTimeHours: Math.round(leadHours),
    };

    if (editingId) {
      updateSupplier(editingId, payload);
    } else {
      addSupplier(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge variant="neutral">
            Fictional Sample Contacts Only (Demo Data)
          </Badge>
          <p className="mt-1 text-xs text-slate-400">
            Regional suppliers supporting flood and disruption relief across
            Chittoor, Tirupati, and Annamayya districts.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier name, city, or supply category..."
              aria-label="Search suppliers"
              className="w-full rounded-lg border border-navy-700 bg-navy-950 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by availability status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="All">All Availability Statuses</option>
            <option value="Available">Available</option>
            <option value="Limited">Limited</option>
            <option value="Unavailable">Unavailable</option>
          </select>
        </div>
      </Card>

      {/* Supplier Cards Grid */}
      {filteredSuppliers.length === 0 ? (
        <EmptyState
          title="No suppliers match filters"
          description="Try clearing search criteria or add a new demonstration supplier."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredSuppliers.map((sup) => (
            <Card key={sup.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] text-slate-400">
                      {sup.id}
                    </span>
                    <h3 className="text-sm font-semibold text-white">
                      {sup.name}
                    </h3>
                  </div>
                  <Badge
                    variant={
                      sup.availabilityStatus === "Available"
                        ? "success"
                        : sup.availabilityStatus === "Limited"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {sup.availabilityStatus}
                  </Badge>
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    {sup.location.name}, {sup.location.district}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">
                    Lead: {sup.leadTimeHours}h
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sup.availableSupplies.map((cat) => (
                    <Badge key={cat} variant="cyan">
                      {cat}
                    </Badge>
                  ))}
                </div>

                <div className="mt-4 space-y-1 rounded-lg border border-navy-700/70 bg-navy-900/60 p-3 text-xs text-slate-300">
                  <p className="font-medium text-white">
                    {sup.contactName}{" "}
                    <span className="text-[10px] text-slate-400">
                      (Sample)
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Phone className="h-3 w-3 text-teal-400" />
                    {sup.contactPhone}
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Mail className="h-3 w-3 text-teal-400" />
                    {sup.contactEmail}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-navy-700/60 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(sup)}
                  className="inline-flex items-center gap-1 rounded-lg border border-navy-600 px-3 py-1.5 text-xs text-slate-200 hover:bg-navy-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteSupplier(sup.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? "Edit Supplier" : "Add Supplier"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
            <div className="flex items-center justify-between border-b border-navy-700 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                {editingId ? "Edit Supplier Record" : "Add Demo Supplier"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded p-1 text-slate-400 hover:bg-navy-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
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
                  Supplier Organization Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g., Tirupati Relief Logistics Co. (Demo)"
                  className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">
                    Location *
                  </label>
                  <select
                    value={form.locationName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, locationName: e.target.value }))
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

                <div>
                  <label className="block font-medium text-slate-300">
                    Status *
                  </label>
                  <select
                    value={form.availabilityStatus}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        availabilityStatus: e.target
                          .value as SupplierAvailability,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    <option value="Available">Available</option>
                    <option value="Limited">Limited</option>
                    <option value="Unavailable">Unavailable</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-300">
                    Lead Time (hrs) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    required
                    value={form.leadTimeHours}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, leadTimeHours: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <span className="block font-medium text-slate-300">
                  Available Supply Categories *
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SUPPLY_CATEGORIES.map((cat) => {
                    const active = form.availableSupplies.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleSupplyCategory(cat)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                          active
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : "border-navy-700 bg-navy-950 text-slate-400"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">
                    Demo Contact Desk *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.contactName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, contactName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Sample Phone *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.contactPhone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, contactPhone: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Sample Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.contactEmail}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, contactEmail: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-navy-600 px-4 py-2 text-slate-300 hover:bg-navy-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-navy-950 hover:bg-cyan-400"
                >
                  {editingId ? "Save Changes" : "Create Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
