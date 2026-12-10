import { calculateDistanceKm } from "@/lib/utils/geo";
import type {
  GeoLocation,
  InventoryItem,
  Supplier,
  SupplyCategory,
} from "@/types";

export function isLowStock(item: InventoryItem): boolean {
  return item.quantity > 0 && item.quantity <= item.lowStockThreshold;
}

export function isOutOfStock(item: InventoryItem): boolean {
  return item.quantity <= 0;
}

export function getAvailabilityLabel(
  item: InventoryItem
): "In Stock" | "Low Stock" | "Out of Stock" {
  if (item.quantity <= 0) return "Out of Stock";
  if (item.quantity <= item.lowStockThreshold) return "Low Stock";
  return "In Stock";
}

export interface InventoryMatchCandidate {
  item: InventoryItem;
  supplier: Supplier | null;
  distanceToTargetKm: number;
  canFulfillFullRequest: boolean;
  shortfallUnits: number;
}

export function findMatchingInventory(
  category: SupplyCategory,
  requiredQuantity: number,
  targetLocation: GeoLocation,
  inventory: InventoryItem[],
  suppliers: Supplier[]
): {
  totalAvailableUnits: number;
  candidates: InventoryMatchCandidate[];
  bestCandidate: InventoryMatchCandidate | null;
  fulfillableBySingleWarehouse: boolean;
  fulfillableCombined: boolean;
} {
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));

  const matching = inventory
    .filter((item) => item.category === category && item.quantity > 0)
    .map((item) => {
      const supplier = supplierMap.get(item.supplierId) ?? null;
      const distanceToTargetKm = calculateDistanceKm(
        item.warehouseLocation,
        targetLocation
      );
      const canFulfillFullRequest = item.quantity >= requiredQuantity;
      const shortfallUnits = Math.max(0, requiredQuantity - item.quantity);
      return {
        item,
        supplier,
        distanceToTargetKm,
        canFulfillFullRequest,
        shortfallUnits,
      };
    })
    .sort((a, b) => {
      if (a.canFulfillFullRequest !== b.canFulfillFullRequest) {
        return a.canFulfillFullRequest ? -1 : 1;
      }
      if (a.item.quantity !== b.item.quantity && !a.canFulfillFullRequest) {
        return b.item.quantity - a.item.quantity;
      }
      return a.distanceToTargetKm - b.distanceToTargetKm;
    });

  const totalAvailableUnits = matching.reduce(
    (sum, c) => sum + c.item.quantity,
    0
  );

  return {
    totalAvailableUnits,
    candidates: matching,
    bestCandidate: matching[0] ?? null,
    fulfillableBySingleWarehouse: matching.some((c) => c.canFulfillFullRequest),
    fulfillableCombined: totalAvailableUnits >= requiredQuantity,
  };
}

export function findSuitableSuppliers(
  category: SupplyCategory,
  targetLocation: GeoLocation,
  suppliers: Supplier[]
): Array<{ supplier: Supplier; distanceKm: number }> {
  return suppliers
    .filter(
      (s) =>
        s.availableSupplies.includes(category) &&
        s.availabilityStatus !== "Unavailable"
    )
    .map((supplier) => ({
      supplier,
      distanceKm: calculateDistanceKm(supplier.location, targetLocation),
    }))
    .sort((a, b) => {
      if (a.supplier.availabilityStatus !== b.supplier.availabilityStatus) {
        return a.supplier.availabilityStatus === "Available" ? -1 : 1;
      }
      return a.distanceKm - b.distanceKm;
    });
}
