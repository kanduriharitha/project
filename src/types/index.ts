export type SupplyCategory =
  | "Drinking water"
  | "Food packets"
  | "First-aid kits"
  | "Essential medicines"
  | "Blankets"
  | "Hygiene kits";

export type RequestPriority = "Critical" | "High" | "Medium" | "Low";

export type RequestStatus =
  | "Pending"
  | "Approved"
  | "Assigned"
  | "In Transit"
  | "Delivered"
  | "Cancelled";

export type VehicleStatus =
  | "Available"
  | "Assigned"
  | "In Transit"
  | "Delayed"
  | "Maintenance";

export type SupplierAvailability = "Available" | "Limited" | "Unavailable";

export type HazardSeverity = "High" | "Moderate" | "Advisory";

export interface GeoLocation {
  name: string;
  district: string;
  lat: number;
  lng: number;
}

export interface EmergencyIncident {
  id: string;
  title: string;
  type: "Flood" | "Cyclone Disruption" | "Landslide" | "Supply Bottleneck";
  severity: "Critical" | "High" | "Moderate";
  location: GeoLocation;
  affectedPeople: number;
  reportedAt: string;
  status: "Active" | "Monitoring" | "Contained";
  description: string;
  isDemoData: true;
}

export interface ReliefCentre {
  id: string;
  name: string;
  location: GeoLocation;
  capacityPeople: number;
  currentOccupancy: number;
  coordinatorRole: string;
  isDemoData: true;
}

export interface Supplier {
  id: string;
  name: string;
  location: GeoLocation;
  availableSupplies: SupplyCategory[];
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  availabilityStatus: SupplierAvailability;
  leadTimeHours: number;
  isDemoData: true;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: SupplyCategory;
  quantity: number;
  unit: string;
  lowStockThreshold: number;
  supplierId: string;
  warehouseName: string;
  warehouseLocation: GeoLocation;
  lastUpdated: string;
  isDemoData: true;
}

export interface DeliveryHistoryEntry {
  id: string;
  requestId: string;
  destination: string;
  deliveredAt: string;
  status: "Delivered" | "Cancelled" | "Dispatched";
  notes: string;
}

export interface Vehicle {
  id: string;
  registrationCode: string;
  type: "Heavy Relief Truck" | "4x4 Utility Van" | "Medical Cold-Chain Van" | "Water Tanker" | "Rescue Boat Carrier";
  currentLocation: GeoLocation;
  isSimulatedPosition: true;
  assignedRequestId: string | null;
  status: VehicleStatus;
  maxCapacityUnits: number;
  availableCapacityUnits: number;
  driverLabel: string;
  history: DeliveryHistoryEntry[];
  isDemoData: true;
}

export interface RoadHazard {
  id: string;
  roadName: string;
  fromLocation: GeoLocation;
  toLocation: GeoLocation;
  status: "Blocked" | "Flooded" | "Single-Lane Restricted" | "Unverified Report";
  severity: HazardSeverity;
  reportedAt: string;
  sourceNote: string;
  isDemoData: true;
}

export interface ReliefRequest {
  id: string;
  affectedLocation: GeoLocation;
  requiredCategory: SupplyCategory;
  quantity: number;
  unit: string;
  priority: RequestPriority;
  status: RequestStatus;
  peopleAffected: number;
  accessConstraints: string;
  hasRoadAccessConstraint: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
  assignedSupplierId?: string;
  assignedVehicleId?: string;
  approvedByOperator?: string;
  approvedAt?: string;
  coordinationStep: number; // 1 to 10
  isDemoData: true;
}

export interface WeatherRulesConfig {
  highRainMmThreshold: number;
  moderateRainMmThreshold: number;
  highWindKmhThreshold: number;
  moderateWindKmhThreshold: number;
}

export interface WeatherForecastPoint {
  time: string;
  temperatureC: number;
  precipitationMm: number;
  windSpeedKmh: number;
  weatherCode: number;
}

export interface WeatherSnapshot {
  location: GeoLocation;
  fetchedAt: string;
  source: string;
  available: boolean;
  errorMessage?: string;
  current?: {
    temperatureC: number;
    precipitationMm: number;
    windSpeedKmh: number;
    weatherCode: number;
    conditionLabel: string;
  };
  forecast: WeatherForecastPoint[];
}

export type AgentName =
  | "weather"
  | "inventory"
  | "route"
  | "logistics"
  | "coordinator";

export type ExecutionMode = "gemini-ai" | "rule-based-fallback";

export interface AgentResult<TDetails = unknown> {
  agent: AgentName;
  agentDisplayName: string;
  status: "success" | "warning" | "blocked" | "error";
  recommendation: string;
  reasoning: string[];
  confidence: number | null; // null if cannot be meaningfully justified
  confidenceBasis?: string;
  requiresHumanApproval: boolean;
  executionMode: ExecutionMode;
  executedAt: string;
  inputsSummary: Record<string, unknown>;
  details: TDetails;
}

export interface AgentActivityLog {
  id: string;
  agent: AgentName;
  agentDisplayName: string;
  requestId: string;
  status: AgentResult["status"];
  recommendation: string;
  executionMode: ExecutionMode;
  executedAt: string;
  inputsSummary: Record<string, unknown>;
  outputSummary: string;
}

export interface PriorityWeights {
  urgencyWeight: number;
  peopleAffectedWeight: number;
  supplyAvailabilityWeight: number;
  distanceWeight: number;
  accessConstraintWeight: number;
}

export interface PriorityFactorScore {
  factor: string;
  rawLabel: string;
  normalizedScore: number; // 0-100
  weight: number; // percentage or decimal summing to 1
  weightedContribution: number;
  explanation: string;
}

export interface RankedReliefRequest {
  request: ReliefRequest;
  totalScore: number; // 0-100
  rank: number;
  factors: PriorityFactorScore[];
  nearestReliefCentreName: string;
  nearestDistanceKm: number;
  availableMatchingUnits: number;
  summaryExplanation: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "info" | "warning" | "error";
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  severity: "critical" | "warning" | "info";
  timestamp: string;
  read: boolean;
  href?: string;
}

export interface ResQFlowStoreState {
  incidents: EmergencyIncident[];
  reliefCentres: ReliefCentre[];
  suppliers: Supplier[];
  inventory: InventoryItem[];
  vehicles: Vehicle[];
  roadHazards: RoadHazard[];
  requests: ReliefRequest[];
  agentLogs: AgentActivityLog[];
  weatherRules: WeatherRulesConfig;
  priorityWeights: PriorityWeights;
  notifications: NotificationItem[];
}
