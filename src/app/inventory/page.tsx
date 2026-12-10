"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Edit3,
  PackagePlus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useResQFlow } from "@/context/ResQFlowContext";
import { MONITORED_LOCATIONS, SUPPLY_CATEGORIES } from "@/lib/data/seedData";
import { getAvailabilityLabel } from "@/lib/services/inventoryService";
import { formatDateTime, sanitizeInput } from "@/lib/utils/format";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { InventoryItem, SupplyCategory } from "@/types";

interface InventoryFormState {
  name: string;
  category: SupplyCategory;
  quantity: string;
  unit: string;
  lowStockThreshold: string;
  supplierId: string;
  warehouseName: string;
  locationName: string;
}

export default function SupplyInventoryPage() {
  const {
    state,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
  } = useResQFlow();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [availabilityFilter, setAvailabilityFilter] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState<InventoryFormState>({
    name: "",
    category: "Drinking water",
    quantity: "100",
    unit: "units",
    lowStockThreshold: "50",
    supplierId: state.suppliers[0]?.id ?? "",
    warehouseName: "Tirupati Central Warehouse A",
    locationName: "Tirupati",
  });

  const supplierMap = useMemo(
    () => new Map(state.suppliers.map((s) => [s.id, s])),
    [state.suppliers]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.inventory.filter((item) => {
      if (categoryFilter !== "All" && item.category !== categoryFilter) {
        return false;
      }
      const availability = getAvailabilityLabel(item);
      if (availabilityFilter !== "All" && availability !== availabilityFilter) {
        return false;
      }
      if (q) {
        const supName = supplierMap.get(item.supplierId)?.name ?? "";
        const matches =
          item.name.toLowerCase().includes(q) ||
          item.warehouseName.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          supName.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    availabilityFilter,
    categoryFilter,
    search,
    state.inventory,
    supplierMap,
  ]);

  const lowStockCount = useMemo(
    () =>
      state.inventory.filter((i) => i.quantity <= i.lowStockThreshold).length,
    [state.inventory]
  );

  const openAddModal = () => {
    setEditingId(null);
    setFormError(null);
    setForm({
      name: "",
      category: "Drinking water",
      quantity: "250",
      unit: "units",
      lowStockThreshold: "100",
      supplierId: state.suppliers[0]?.id ?? "",
      warehouseName: "Tirupati Central Warehouse A",
      locationName: "Tirupati",
    });
    setModalOpen(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingId(item.id);
    setFormError(null);
    setForm({
      name: item.name,
      category: item.category,
      quantity: String(item.quantity),
      unit: item.unit,
      lowStockThreshold: String(item.lowStockThreshold),
      supplierId: item.supplierId,
      warehouseName: item.warehouseName,
      locationName: item.warehouseLocation.name,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeInput(form.name, 120);
    const cleanUnit = sanitizeInput(form.unit, 40);
    const cleanWarehouse = sanitizeInput(form.warehouseName, 120);
    const qty = Number(form.quantity);
    const threshold = Number(form.lowStockThreshold);

    if (cleanName.length < 2) {
      setFormError("Supply name must be at least 2 characters.");
      return;
    }
    if (Number.isNaN(qty) || qty < 0 || !Number.isFinite(qty)) {
      setFormError("Quantity must be a valid non-negative number.");
      return;
    }
    if (
      Number.isNaN(threshold) ||
      threshold < 0 ||
      !Number.isFinite(threshold)
    ) {
      setFormError("Low-stock threshold must be a valid non-negative number.");
      return;
    }
    if (!cleanUnit) {
      setFormError("Unit of measure is required.");
      return;
    }
    if (!cleanWarehouse) {
      setFormError("Warehouse name is required.");
      return;
    }
    if (!form.supplierId) {
      setFormError("Please select a supplier.");
      return;
    }

    const loc =
      MONITORED_LOCATIONS.find((l) => l.name === form.locationName) ??
      MONITORED_LOCATIONS[0];

    const payload = {
      name: cleanName,
      category: form.category,
      quantity: Math.round(qty),
      unit: cleanUnit,
      lowStockThreshold: Math.round(threshold),
      supplierId: form.supplierId,
      warehouseName: cleanWarehouse,
      warehouseLocation: loc,
    };

    if (editingId) {
      updateInventoryItem(editingId, payload);
    } else {
      addInventoryItem(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="cyan">6 Relief Categories</Badge>
            {lowStockCount > 0 && (
              <Badge variant="warning">
                <AlertTriangle className="h-3 w-3" />
                {lowStockCount} Low / Out-of-Stock Item(s)
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Manage demonstration warehouse stock across Andhra Pradesh staging
            depots. Changes persist locally in your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400"
        >
          <PackagePlus className="h-4 w-4" />
          Add Supply Item
        </button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item, warehouse, supplier..."
              aria-label="Search inventory"
              className="w-full rounded-lg border border-navy-700 bg-navy-950 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by supply category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="All">All Categories (6)</option>
            {SUPPLY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by stock availability"
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            className="rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="All">All Availability States</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
        </div>
      </Card>

      {/* Inventory Table */}
      <Card>
        <CardHeader
          title={`Supply Inventory (${filteredItems.length})`}
          subtitle="DEMONSTRATION DATA — low-stock items highlighted for replenishment"
        />

        {filteredItems.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching supply items"
              description="Adjust your search or category filters, or add a new supply record."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-700 bg-navy-900/70 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Warehouse</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/50">
                {filteredItems.map((item) => {
                  const statusLabel = getAvailabilityLabel(item);
                  const low = statusLabel !== "In Stock";
                  const supplier = supplierMap.get(item.supplierId);
                  return (
                    <tr
                      key={item.id}
                      className={
                        low
                          ? "bg-orange-500/5 hover:bg-orange-500/10"
                          : "hover:bg-navy-800/40"
                      }
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{item.name}</p>
                        <p className="font-mono text-[10px] text-slate-400">
                          {item.id}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="cyan">{item.category}</Badge>
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">
                        {item.quantity.toLocaleString()} {item.unit}
                        <span className="block text-[10px] font-normal text-slate-400">
                          Min threshold: {item.lowStockThreshold}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            statusLabel === "Out of Stock"
                              ? "danger"
                              : statusLabel === "Low Stock"
                                ? "warning"
                                : "success"
                          }
                        >
                          {statusLabel}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {item.warehouseName}
                        <span className="block text-[10px] text-slate-500">
                          {item.warehouseLocation.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {supplier?.name ?? "Unlinked"}
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {formatDateTime(item.lastUpdated)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.name}`}
                            className="rounded-md border border-navy-700 p-1.5 text-slate-300 hover:bg-navy-700 hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteInventoryItem(item.id)}
                            aria-label={`Delete ${item.name}`}
                            className="rounded-md border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? "Edit Supply Item" : "Add Supply Item"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-navy-700 bg-navy-850 shadow-panel">
            <div className="flex items-center justify-between border-b border-navy-700 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">
                {editingId ? "Edit Supply Item" : "Add New Supply Item"}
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
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g., 20L Drinking Water Canisters"
                  className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        category: e.target.value as SupplyCategory,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    {SUPPLY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-300">
                    Supplier *
                  </label>
                  <select
                    value={form.supplierId}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, supplierId: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  >
                    {state.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.quantity}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, quantity: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Unit *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.unit}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, unit: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Low-Stock Alert *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.lowStockThreshold}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        lowStockThreshold: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">
                    Warehouse Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.warehouseName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, warehouseName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">
                    Warehouse City *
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
                  {editingId ? "Save Changes" : "Create Supply"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
