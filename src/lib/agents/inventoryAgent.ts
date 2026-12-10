import {
  findMatchingInventory,
  findSuitableSuppliers,
} from "@/lib/services/inventoryService";
import type {
  AgentResult,
  InventoryItem,
  ReliefRequest,
  Supplier,
} from "@/types";

export interface InventoryAgentDetails {
  totalAvailableUnits: number;
  requestedUnits: number;
  fulfillableBySingleWarehouse: boolean;
  fulfillableCombined: boolean;
  recommendedItemId: string | null;
  recommendedWarehouseName: string | null;
  recommendedSupplierId: string | null;
  recommendedSupplierName: string | null;
  warehouseLat: number | null;
  warehouseLng: number | null;
  distanceKm: number | null;
  alternateSupplierCount: number;
}

export function runInventoryAgent(params: {
  request: ReliefRequest;
  inventory: InventoryItem[];
  suppliers: Supplier[];
}): AgentResult<InventoryAgentDetails> {
  const { request, inventory, suppliers } = params;
  const executedAt = new Date().toISOString();

  const match = findMatchingInventory(
    request.requiredCategory,
    request.quantity,
    request.affectedLocation,
    inventory,
    suppliers
  );
  const alternateSuppliers = findSuitableSuppliers(
    request.requiredCategory,
    request.affectedLocation,
    suppliers
  );

  const best = match.bestCandidate;
  const coverageRatio =
    request.quantity > 0
      ? Math.min(1, Math.round((match.totalAvailableUnits / request.quantity) * 100) / 100)
      : 1;

  let status: AgentResult["status"] = "success";
  let recommendation = "";
  const reasoning: string[] = [];

  if (!best || match.totalAvailableUnits === 0) {
    status = "blocked";
    recommendation = `No warehouse stock available for ${request.requiredCategory} (${request.quantity} ${request.unit} needed). Emergency supplier procurement required.`;
    reasoning.push(
      `0 ${request.unit} found in local warehouses for category '${request.requiredCategory}'.`
    );
    if (alternateSuppliers.length > 0) {
      reasoning.push(
        `Identified ${alternateSuppliers.length} potential supplier(s), nearest is ${alternateSuppliers[0].supplier.name} (${alternateSuppliers[0].distanceKm} km away, lead time ${alternateSuppliers[0].supplier.leadTimeHours}h).`
      );
    }
  } else if (match.fulfillableBySingleWarehouse) {
    status = "success";
    recommendation = `Suitable stock identified at ${best.item.warehouseName} (${best.item.quantity} ${best.item.unit} available, ${best.distanceToTargetKm} km from target).`;
    reasoning.push(
      `Single warehouse '${best.item.warehouseName}' holds ${best.item.quantity} ${best.item.unit}, covering full request of ${request.quantity} ${request.unit}.`
    );
    if (best.supplier) {
      reasoning.push(
        `Linked supplier: ${best.supplier.name} (${best.supplier.availabilityStatus}).`
      );
    }
    if (best.item.quantity - request.quantity <= best.item.lowStockThreshold) {
      reasoning.push(
        `Note: Fulfilling this request will bring ${best.item.warehouseName} near or below its low-stock threshold (${best.item.lowStockThreshold} ${best.item.unit}).`
      );
    }
  } else if (match.fulfillableCombined) {
    status = "warning";
    recommendation = `Split fulfillment required: ${match.totalAvailableUnits} ${request.unit} available across ${match.candidates.length} warehouses; primary hub ${best.item.warehouseName} has ${best.item.quantity} ${best.item.unit}.`;
    reasoning.push(
      `No single warehouse holds all ${request.quantity} ${request.unit}, but combined regional inventory (${match.totalAvailableUnits} ${request.unit}) meets demand.`
    );
  } else {
    status = "warning";
    recommendation = `Partial stock only: ${match.totalAvailableUnits} of ${request.quantity} ${request.unit} available. Shortfall of ${request.quantity - match.totalAvailableUnits} ${request.unit} needs supplier replenishment.`;
    reasoning.push(
      `Best candidate ${best.item.warehouseName} holds ${best.item.quantity} ${best.item.unit}.`
    );
    if (alternateSuppliers.length > 0) {
      reasoning.push(
        `Recommend contacting ${alternateSuppliers[0].supplier.name} for shortfall replenishment.`
      );
    }
  }

  return {
    agent: "inventory",
    agentDisplayName: "Inventory Agent",
    status,
    recommendation,
    reasoning,
    confidence: coverageRatio,
    confidenceBasis: `Calculated directly as available-to-requested stock coverage ratio (${match.totalAvailableUnits}/${request.quantity} ${request.unit}, capped at 1.0).`,
    requiresHumanApproval: true,
    executionMode: "rule-based-fallback",
    executedAt,
    inputsSummary: {
      requestId: request.id,
      category: request.requiredCategory,
      requestedQuantity: request.quantity,
      warehouseRecordsChecked: inventory.length,
    },
    details: {
      totalAvailableUnits: match.totalAvailableUnits,
      requestedUnits: request.quantity,
      fulfillableBySingleWarehouse: match.fulfillableBySingleWarehouse,
      fulfillableCombined: match.fulfillableCombined,
      recommendedItemId: best?.item.id ?? null,
      recommendedWarehouseName: best?.item.warehouseName ?? null,
      recommendedSupplierId:
        best?.supplier?.id ?? alternateSuppliers[0]?.supplier.id ?? null,
      recommendedSupplierName:
        best?.supplier?.name ?? alternateSuppliers[0]?.supplier.name ?? null,
      warehouseLat: best?.item.warehouseLocation.lat ?? null,
      warehouseLng: best?.item.warehouseLocation.lng ?? null,
      distanceKm: best?.distanceToTargetKm ?? null,
      alternateSupplierCount: alternateSuppliers.length,
    },
  };
}
