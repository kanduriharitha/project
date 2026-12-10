import { describe, expect, it } from "vitest";
import {
  findMatchingInventory,
  getAvailabilityLabel,
} from "@/lib/services/inventoryService";
import { SEED_INVENTORY, SEED_SUPPLIERS } from "@/lib/data/seedData";

describe("Inventory Matching Service", () => {
  it("finds single-warehouse match for available Drinking water", () => {
    const result = findMatchingInventory(
      "Drinking water",
      500,
      { name: "Srikalahasti", district: "Tirupati", lat: 13.7498, lng: 79.7036 },
      SEED_INVENTORY,
      SEED_SUPPLIERS
    );

    expect(result.fulfillableBySingleWarehouse).toBe(true);
    expect(result.bestCandidate).not.toBeNull();
    expect(result.bestCandidate?.item.warehouseName).toBe(
      "Tirupati Central Warehouse A"
    );
    expect(result.totalAvailableUnits).toBeGreaterThanOrEqual(1200);
  });

  it("identifies shortfall when requested quantity exceeds regional stock", () => {
    const result = findMatchingInventory(
      "Hygiene kits",
      250,
      { name: "Chittoor", district: "Chittoor", lat: 13.2172, lng: 79.1003 },
      SEED_INVENTORY,
      SEED_SUPPLIERS
    );

    expect(result.fulfillableBySingleWarehouse).toBe(false);
    expect(result.fulfillableCombined).toBe(false);
    expect(result.totalAvailableUnits).toBe(110);
    expect(result.bestCandidate?.shortfallUnits).toBe(140);
  });

  it("classifies In Stock, Low Stock, and Out of Stock accurately", () => {
    const lowItem = SEED_INVENTORY.find((i) => i.id === "INV-DEMO-03")!;
    expect(getAvailabilityLabel(lowItem)).toBe("Low Stock");
    expect(getAvailabilityLabel({ ...lowItem, quantity: 0 })).toBe(
      "Out of Stock"
    );
    expect(getAvailabilityLabel({ ...lowItem, quantity: 500 })).toBe(
      "In Stock"
    );
  });
});
