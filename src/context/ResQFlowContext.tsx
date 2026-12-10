"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createInitialSeedState } from "@/lib/data/seedData";
import type {
  AgentActivityLog,
  InventoryItem,
  NotificationItem,
  PriorityWeights,
  ReliefRequest,
  RequestStatus,
  ResQFlowStoreState,
  Supplier,
  ToastMessage,
  Vehicle,
  VehicleStatus,
  WeatherRulesConfig,
} from "@/types";

const STORAGE_KEY = "resqflow_ai_demo_store_v1";

interface AiProviderStatus {
  configured: boolean;
  model: string;
  mode: "gemini-ai" | "rule-based-fallback";
  statusMessage: string;
}

interface ResQFlowContextValue {
  state: ResQFlowStoreState;
  isHydrated: boolean;
  toasts: ToastMessage[];
  aiStatus: AiProviderStatus;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;
  // Inventory CRUD
  addInventoryItem: (
    item: Omit<InventoryItem, "id" | "lastUpdated" | "isDemoData">
  ) => void;
  updateInventoryItem: (
    id: string,
    patch: Partial<Omit<InventoryItem, "id" | "isDemoData">>
  ) => void;
  deleteInventoryItem: (id: string) => void;
  // Supplier CRUD
  addSupplier: (supplier: Omit<Supplier, "id" | "isDemoData">) => void;
  updateSupplier: (
    id: string,
    patch: Partial<Omit<Supplier, "id" | "isDemoData">>
  ) => void;
  deleteSupplier: (id: string) => void;
  // Vehicle CRUD & Tracking
  registerVehicle: (
    vehicle: Omit<
      Vehicle,
      "id" | "isSimulatedPosition" | "history" | "isDemoData"
    >
  ) => void;
  assignVehicleToRequest: (vehicleId: string, requestId: string) => void;
  updateVehicleStatus: (
    vehicleId: string,
    status: VehicleStatus,
    locationPatch?: { name: string; lat: number; lng: number }
  ) => void;
  simulateVehicleStep: (vehicleId: string) => void;
  // Relief Requests & Coordination Workflow
  createReliefRequest: (
    req: Omit<
      ReliefRequest,
      "id" | "createdAt" | "updatedAt" | "coordinationStep" | "isDemoData"
    >
  ) => ReliefRequest;
  updateRequestStatus: (id: string, status: RequestStatus) => void;
  updateCoordinationStep: (id: string, step: number) => void;
  approveCoordinationPlan: (params: {
    requestId: string;
    supplierId: string | null;
    vehicleId: string | null;
    operatorName: string;
    deductInventoryId?: string | null;
  }) => void;
  markRequestDelivered: (requestId: string, operatorName: string) => void;
  // Rules, Priority, Logs, Notifications
  updateWeatherRules: (rules: WeatherRulesConfig) => void;
  updatePriorityWeights: (weights: PriorityWeights) => void;
  appendAgentLogs: (logs: Omit<AgentActivityLog, "id">[]) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const ResQFlowContext = createContext<ResQFlowContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function ResQFlowProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<ResQFlowStoreState>(() =>
    createInitialSeedState()
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [aiStatus, setAiStatus] = useState<AiProviderStatus>({
    configured: false,
    model: "gemini-2.5-flash",
    mode: "rule-based-fallback",
    statusMessage: "Checking server AI provider status...",
  });

  // Load persisted localStorage demo state on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ResQFlowStoreState>;
        const seed = createInitialSeedState();
        setState({
          incidents: Array.isArray(parsed.incidents)
            ? parsed.incidents
            : seed.incidents,
          reliefCentres: Array.isArray(parsed.reliefCentres)
            ? parsed.reliefCentres
            : seed.reliefCentres,
          suppliers: Array.isArray(parsed.suppliers)
            ? parsed.suppliers
            : seed.suppliers,
          inventory: Array.isArray(parsed.inventory)
            ? parsed.inventory
            : seed.inventory,
          vehicles: Array.isArray(parsed.vehicles)
            ? parsed.vehicles
            : seed.vehicles,
          roadHazards: Array.isArray(parsed.roadHazards)
            ? parsed.roadHazards
            : seed.roadHazards,
          requests: Array.isArray(parsed.requests)
            ? parsed.requests
            : seed.requests,
          agentLogs: Array.isArray(parsed.agentLogs)
            ? parsed.agentLogs
            : seed.agentLogs,
          weatherRules: parsed.weatherRules ?? seed.weatherRules,
          priorityWeights: parsed.priorityWeights ?? seed.priorityWeights,
          notifications: Array.isArray(parsed.notifications)
            ? parsed.notifications
            : seed.notifications,
        });
      }
    } catch {
      // Fallback safely to seed state if localStorage is malformed
      setState(createInitialSeedState());
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Persist changes to browser localStorage
  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [state, isHydrated]);

  // Fetch server AI provider status
  useEffect(() => {
    let active = true;
    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAiStatus({
          configured: Boolean(data.configured),
          model: String(data.model || "gemini-2.5-flash"),
          mode: data.configured ? "gemini-ai" : "rule-based-fallback",
          statusMessage: String(
            data.statusMessage || "Rule-based fallback active."
          ),
        });
      })
      .catch(() => {
        if (!active) return;
        setAiStatus({
          configured: false,
          model: "gemini-2.5-flash",
          mode: "rule-based-fallback",
          statusMessage:
            "Unable to query AI status; rule-based fallbacks active.",
        });
      });
    return () => {
      active = false;
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = makeId("TST");
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
    pushToast({
      title: "Demo data reset",
      description: "Restored initial Andhra Pradesh demonstration dataset.",
      variant: "info",
    });
  }, [pushToast]);

  const addInventoryItem = useCallback(
    (item: Omit<InventoryItem, "id" | "lastUpdated" | "isDemoData">) => {
      const newItem: InventoryItem = {
        ...item,
        id: makeId("INV"),
        lastUpdated: new Date().toISOString(),
        isDemoData: true,
      };
      setState((prev) => ({
        ...prev,
        inventory: [newItem, ...prev.inventory],
      }));
      pushToast({
        title: "Supply record added",
        description: `${newItem.name} (${newItem.quantity} ${newItem.unit})`,
        variant: "success",
      });
    },
    [pushToast]
  );

  const updateInventoryItem = useCallback(
    (id: string, patch: Partial<Omit<InventoryItem, "id" | "isDemoData">>) => {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) =>
          item.id === id
            ? { ...item, ...patch, lastUpdated: new Date().toISOString() }
            : item
        ),
      }));
      pushToast({
        title: "Inventory updated",
        variant: "success",
      });
    },
    [pushToast]
  );

  const deleteInventoryItem = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((item) => item.id !== id),
      }));
      pushToast({
        title: "Supply record removed",
        variant: "info",
      });
    },
    [pushToast]
  );

  const addSupplier = useCallback(
    (supplier: Omit<Supplier, "id" | "isDemoData">) => {
      const newSupplier: Supplier = {
        ...supplier,
        id: makeId("SUP"),
        isDemoData: true,
      };
      setState((prev) => ({
        ...prev,
        suppliers: [newSupplier, ...prev.suppliers],
      }));
      pushToast({
        title: "Supplier added",
        description: newSupplier.name,
        variant: "success",
      });
    },
    [pushToast]
  );

  const updateSupplier = useCallback(
    (id: string, patch: Partial<Omit<Supplier, "id" | "isDemoData">>) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      }));
      pushToast({
        title: "Supplier updated",
        variant: "success",
      });
    },
    [pushToast]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== id),
      }));
      pushToast({
        title: "Supplier deleted",
        variant: "info",
      });
    },
    [pushToast]
  );

  const registerVehicle = useCallback(
    (
      vehicle: Omit<
        Vehicle,
        "id" | "isSimulatedPosition" | "history" | "isDemoData"
      >
    ) => {
      const newVehicle: Vehicle = {
        ...vehicle,
        id: makeId("VEH"),
        isSimulatedPosition: true,
        history: [],
        isDemoData: true,
      };
      setState((prev) => ({
        ...prev,
        vehicles: [newVehicle, ...prev.vehicles],
      }));
      pushToast({
        title: "Vehicle registered",
        description: `${newVehicle.registrationCode} (${newVehicle.type})`,
        variant: "success",
      });
    },
    [pushToast]
  );

  const assignVehicleToRequest = useCallback(
    (vehicleId: string, requestId: string) => {
      setState((prev) => {
        const req = prev.requests.find((r) => r.id === requestId);
        if (!req) return prev;
        return {
          ...prev,
          vehicles: prev.vehicles.map((v) =>
            v.id === vehicleId
              ? {
                  ...v,
                  assignedRequestId: requestId,
                  status: "Assigned",
                  availableCapacityUnits: Math.max(
                    0,
                    v.maxCapacityUnits - req.quantity
                  ),
                }
              : v
          ),
          requests: prev.requests.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  assignedVehicleId: vehicleId,
                  status: r.status === "Pending" ? "Assigned" : r.status,
                  coordinationStep: Math.max(r.coordinationStep, 8),
                  updatedAt: new Date().toISOString(),
                }
              : r
          ),
        };
      });
      pushToast({
        title: "Vehicle assigned",
        description: "Assignment saved to local demo fleet state.",
        variant: "success",
      });
    },
    [pushToast]
  );

  const updateVehicleStatus = useCallback(
    (
      vehicleId: string,
      status: VehicleStatus,
      locationPatch?: { name: string; lat: number; lng: number }
    ) => {
      setState((prev) => ({
        ...prev,
        vehicles: prev.vehicles.map((v) => {
          if (v.id !== vehicleId) return v;
          const nextLoc = locationPatch
            ? { ...v.currentLocation, ...locationPatch }
            : v.currentLocation;
          const resetAssignment = status === "Available";
          return {
            ...v,
            status,
            currentLocation: nextLoc,
            assignedRequestId: resetAssignment ? null : v.assignedRequestId,
            availableCapacityUnits: resetAssignment
              ? v.maxCapacityUnits
              : v.availableCapacityUnits,
          };
        }),
      }));
      pushToast({
        title: "Vehicle status updated",
        description: `Status set to ${status}`,
        variant: "info",
      });
    },
    [pushToast]
  );

  const simulateVehicleStep = useCallback(
    (vehicleId: string) => {
      setState((prev) => {
        const vehicle = prev.vehicles.find((v) => v.id === vehicleId);
        if (!vehicle) return prev;
        const assignedReq = vehicle.assignedRequestId
          ? prev.requests.find((r) => r.id === vehicle.assignedRequestId)
          : null;

        let nextLat = vehicle.currentLocation.lat + 0.015;
        let nextLng = vehicle.currentLocation.lng + 0.015;
        let nextName = `${vehicle.currentLocation.name} (Sim Step)`;

        if (assignedReq) {
          nextLat =
            vehicle.currentLocation.lat +
            (assignedReq.affectedLocation.lat - vehicle.currentLocation.lat) *
              0.45;
          nextLng =
            vehicle.currentLocation.lng +
            (assignedReq.affectedLocation.lng - vehicle.currentLocation.lng) *
              0.45;
          nextName = `En route toward ${assignedReq.affectedLocation.name} (Sim)`;
        }

        return {
          ...prev,
          vehicles: prev.vehicles.map((v) =>
            v.id === vehicleId
              ? {
                  ...v,
                  status:
                    v.status === "Assigned" || v.status === "Available"
                      ? "In Transit"
                      : v.status,
                  currentLocation: {
                    ...v.currentLocation,
                    name: nextName,
                    lat: Number(nextLat.toFixed(4)),
                    lng: Number(nextLng.toFixed(4)),
                  },
                }
              : v
          ),
        };
      });
      pushToast({
        title: "Simulated position updated",
        description: "Demo coordinates advanced (not live GPS).",
        variant: "info",
      });
    },
    [pushToast]
  );

  const createReliefRequest = useCallback(
    (
      req: Omit<
        ReliefRequest,
        "id" | "createdAt" | "updatedAt" | "coordinationStep" | "isDemoData"
      >
    ) => {
      const now = new Date().toISOString();
      const created: ReliefRequest = {
        ...req,
        id: makeId("REQ"),
        createdAt: now,
        updatedAt: now,
        coordinationStep: 1,
        isDemoData: true,
      };
      const notif: NotificationItem = {
        id: makeId("NTF"),
        title: `New ${created.priority} Request: ${created.id}`,
        description: `${created.quantity} ${created.unit} of ${created.requiredCategory} for ${created.affectedLocation.name}.`,
        severity: created.priority === "Critical" ? "critical" : "warning",
        timestamp: now,
        read: false,
        href: "/coordination",
      };
      setState((prev) => ({
        ...prev,
        requests: [created, ...prev.requests],
        notifications: [notif, ...prev.notifications],
      }));
      pushToast({
        title: "Relief request created",
        description: `${created.id} queued for coordination.`,
        variant: "success",
      });
      return created;
    },
    [pushToast]
  );

  const updateRequestStatus = useCallback(
    (id: string, status: RequestStatus) => {
      setState((prev) => ({
        ...prev,
        requests: prev.requests.map((r) => {
          if (r.id !== id) return r;
          let step = r.coordinationStep;
          if (status === "Approved") step = Math.max(step, 8);
          if (status === "Assigned" || status === "In Transit")
            step = Math.max(step, 9);
          if (status === "Delivered") step = 10;
          return {
            ...r,
            status,
            coordinationStep: step,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      pushToast({
        title: `Request ${id} updated`,
        description: `Status changed to ${status}`,
        variant: "info",
      });
    },
    [pushToast]
  );

  const updateCoordinationStep = useCallback((id: string, step: number) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === id
          ? {
              ...r,
              coordinationStep: Math.max(1, Math.min(10, step)),
              updatedAt: new Date().toISOString(),
            }
          : r
      ),
    }));
  }, []);

  const approveCoordinationPlan = useCallback(
    (params: {
      requestId: string;
      supplierId: string | null;
      vehicleId: string | null;
      operatorName: string;
      deductInventoryId?: string | null;
    }) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const req = prev.requests.find((r) => r.id === params.requestId);
        if (!req) return prev;

        const nextInventory = params.deductInventoryId
          ? prev.inventory.map((item) =>
              item.id === params.deductInventoryId
                ? {
                    ...item,
                    quantity: Math.max(0, item.quantity - req.quantity),
                    lastUpdated: now,
                  }
                : item
            )
          : prev.inventory;

        const nextVehicles = params.vehicleId
          ? prev.vehicles.map((v) =>
              v.id === params.vehicleId
                ? {
                    ...v,
                    status: "In Transit" as VehicleStatus,
                    assignedRequestId: req.id,
                    availableCapacityUnits: Math.max(
                      0,
                      v.maxCapacityUnits - req.quantity
                    ),
                    history: [
                      {
                        id: makeId("HIST"),
                        requestId: req.id,
                        destination: req.affectedLocation.name,
                        deliveredAt: now,
                        status: "Dispatched" as const,
                        notes: `Approved by ${params.operatorName} (Demo dispatch).`,
                      },
                      ...v.history,
                    ],
                  }
                : v
            )
          : prev.vehicles;

        const nextRequests = prev.requests.map((r) =>
          r.id === req.id
            ? {
                ...r,
                status: (params.vehicleId ? "In Transit" : "Approved") as RequestStatus,
                assignedSupplierId: params.supplierId ?? r.assignedSupplierId,
                assignedVehicleId: params.vehicleId ?? r.assignedVehicleId,
                approvedByOperator: params.operatorName,
                approvedAt: now,
                coordinationStep: params.vehicleId ? 9 : 8,
                updatedAt: now,
              }
            : r
        );

        const notif: NotificationItem = {
          id: makeId("NTF"),
          title: `Human Approval Recorded: ${req.id}`,
          description: `${params.operatorName} approved coordination plan${params.vehicleId ? " and initiated simulated transit." : "."}`,
          severity: "info",
          timestamp: now,
          read: false,
          href: "/coordination",
        };

        return {
          ...prev,
          inventory: nextInventory,
          vehicles: nextVehicles,
          requests: nextRequests,
          notifications: [notif, ...prev.notifications],
        };
      });
      pushToast({
        title: "Human approval confirmed",
        description: `Coordination plan for ${params.requestId} approved.`,
        variant: "success",
      });
    },
    [pushToast]
  );

  const markRequestDelivered = useCallback(
    (requestId: string, operatorName: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const req = prev.requests.find((r) => r.id === requestId);
        if (!req) return prev;

        const nextVehicles = prev.vehicles.map((v) => {
          if (v.id !== req.assignedVehicleId && v.assignedRequestId !== req.id) {
            return v;
          }
          return {
            ...v,
            status: "Available" as VehicleStatus,
            assignedRequestId: null,
            availableCapacityUnits: v.maxCapacityUnits,
            currentLocation: { ...req.affectedLocation },
            history: [
              {
                id: makeId("HIST"),
                requestId: req.id,
                destination: req.affectedLocation.name,
                deliveredAt: now,
                status: "Delivered" as const,
                notes: `Delivery confirmed by ${operatorName} (Demo).`,
              },
              ...v.history,
            ],
          };
        });

        const nextRequests = prev.requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "Delivered" as RequestStatus,
                coordinationStep: 10,
                updatedAt: now,
              }
            : r
        );

        return {
          ...prev,
          vehicles: nextVehicles,
          requests: nextRequests,
        };
      });
      pushToast({
        title: "Delivery confirmed",
        description: `${requestId} marked Delivered and assigned vehicle released.`,
        variant: "success",
      });
    },
    [pushToast]
  );

  const updateWeatherRules = useCallback(
    (rules: WeatherRulesConfig) => {
      setState((prev) => ({ ...prev, weatherRules: rules }));
      pushToast({
        title: "Weather risk rules saved",
        variant: "success",
      });
    },
    [pushToast]
  );

  const updatePriorityWeights = useCallback(
    (weights: PriorityWeights) => {
      setState((prev) => ({ ...prev, priorityWeights: weights }));
    },
    []
  );

  const appendAgentLogs = useCallback(
    (logs: Omit<AgentActivityLog, "id">[]) => {
      const stamped = logs.map((l) => ({ ...l, id: makeId("LOG") }));
      setState((prev) => ({
        ...prev,
        agentLogs: [...stamped, ...prev.agentLogs].slice(0, 60),
      }));
    },
    []
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const value = useMemo<ResQFlowContextValue>(
    () => ({
      state,
      isHydrated,
      toasts,
      aiStatus,
      pushToast,
      dismissToast,
      resetDemoData,
      addInventoryItem,
      updateInventoryItem,
      deleteInventoryItem,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      registerVehicle,
      assignVehicleToRequest,
      updateVehicleStatus,
      simulateVehicleStep,
      createReliefRequest,
      updateRequestStatus,
      updateCoordinationStep,
      approveCoordinationPlan,
      markRequestDelivered,
      updateWeatherRules,
      updatePriorityWeights,
      appendAgentLogs,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      state,
      isHydrated,
      toasts,
      aiStatus,
      pushToast,
      dismissToast,
      resetDemoData,
      addInventoryItem,
      updateInventoryItem,
      deleteInventoryItem,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      registerVehicle,
      assignVehicleToRequest,
      updateVehicleStatus,
      simulateVehicleStep,
      createReliefRequest,
      updateRequestStatus,
      updateCoordinationStep,
      approveCoordinationPlan,
      markRequestDelivered,
      updateWeatherRules,
      updatePriorityWeights,
      appendAgentLogs,
      markNotificationRead,
      markAllNotificationsRead,
    ]
  );

  return (
    <ResQFlowContext.Provider value={value}>
      {children}
    </ResQFlowContext.Provider>
  );
}

export function useResQFlow(): ResQFlowContextValue {
  const ctx = useContext(ResQFlowContext);
  if (!ctx) {
    throw new Error("useResQFlow must be used within a ResQFlowProvider");
  }
  return ctx;
}
