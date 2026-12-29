export type Language = 'ar' | 'en';

export type OperatingTier = 'tier1_demo' | 'tier2_research' | 'tier3_enterprise';

export type UserRole =
  | 'super_admin'
  | 'system_admin'
  | 'researcher'
  | 'energy_analyst'
  | 'data_entry'
  | 'provider_manager'
  | 'viewer';

export type ProviderType =
  | 'government'
  | 'private_generator'
  | 'private_company'
  | 'solar'
  | 'alternative';

export type CustomerCategory = 'residential' | 'commercial' | 'industrial' | 'agricultural' | 'government';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export type AlgorithmType = 'random_forest' | 'xgboost' | 'linear_regression';

export type ForecastHorizon = '24h' | '48h' | '7d' | '30d' | '3m' | '6m' | '12m';

export type ForecastTargetScope =
  | 'all'
  | 'province'
  | 'district'
  | 'neighborhood'
  | 'customer'
  | 'meter';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  organizationId?: string;
  active: boolean;
  preferredLanguage: Language;
  createdAt?: string;
  updatedAt?: string;
}

export interface Organization {
  id: string;
  nameAr: string;
  nameEn: string;
  providerType: ProviderType;
  province: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsumptionRecord {
  id: string;
  datasetId: string;
  customerId: string;
  meterId: string;
  providerId: string;
  providerType: ProviderType;
  province: string;
  district: string;
  neighborhood: string;
  measurementDate: string; // YYYY-MM-DD
  measurementTime: string; // HH:mm
  consumptionKwh: number;
  supplyHours: number;
  interruptionHours: number;
  customerCategory: CustomerCategory;
  tariff: number; // IQD per kWh
  temperature: number; // °C
  humidity: number; // %
  season: Season;
  weekday: string;
  isHoliday: boolean;
  // Optional variables
  householdPopulation?: number;
  commercialActivity?: string;
  generatorConsumption?: number;
  solarGeneration?: number;
  batteryStorage?: number;
  electricityAvailability?: number; // %
  providerSwitching?: boolean;
  satisfactionScore?: number; // 1–5 (optional survey field)
  ownerId?: string;
  createdAt?: string;
}

export interface DatasetMeta {
  id: string;
  name: string;
  tier: OperatingTier;
  sourceType: 'manual' | 'csv' | 'xlsx' | 'demo';
  recordCount: number;
  qualityScore: number;
  ownerId: string;
  organizationId?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ImportHistoryEntry {
  id: string;
  datasetId: string;
  fileName: string;
  sourceType: 'manual' | 'csv' | 'xlsx' | 'demo';
  totalRows: number;
  acceptedRows: number;
  flaggedRows: number;
  qualityScore: number;
  timestamp: string;
  actor: string;
}

export interface DataQualityIssue {
  id: string;
  recordId: string;
  field: string;
  type:
    | 'missing_value'
    | 'duplicate_record'
    | 'invalid_timestamp'
    | 'negative_consumption'
    | 'outlier'
    | 'irregular_interval'
    | 'unit_inconsistency';
  severity: 'warning' | 'error';
  messageAr: string;
  messageEn: string;
  rawValue: string;
}

export interface DataQualityReport {
  totalRecords: number;
  validRecords: number;
  qualityScore: number; // 0-100
  missingCount: number;
  duplicateCount: number;
  invalidTimestampCount: number;
  negativeCount: number;
  outlierCount: number;
  irregularIntervalCount: number;
  issues: DataQualityIssue[];
}

export interface ModelMetrics {
  mae: number;
  mse: number;
  rmse: number;
  mape: number; // zero-safe MAPE
  r2: number;
  zeroSkippedCount: number;
}

export interface FeatureImportanceItem {
  feature: string;
  labelAr: string;
  labelEn: string;
  importance: number; // normalized 0-1 or coefficient
}

export interface TrainedModel {
  id: string;
  datasetId: string;
  algorithm: AlgorithmType;
  modelVersion: string;
  tier: OperatingTier;
  hyperparameters: Record<string, number | string | boolean>;
  trainPeriod: string;
  valPeriod: string;
  testPeriod: string;
  trainCount: number;
  valCount: number;
  testCount: number;
  metrics: ModelMetrics;
  valMetrics: ModelMetrics;
  cvMeanRmse?: number;
  featureImportance: FeatureImportanceItem[];
  coefficients?: { feature: string; labelAr: string; labelEn: string; value: number }[];
  testPredictions: {
    timestamp: string;
    actual: number;
    predicted: number;
  }[];
  trainedAt: string;
  artifactRef: string;
  predictFn?: (features: number[]) => number;
  featureNames?: string[];
  residualStd?: number;
  notes?: string;
}

export interface ForecastPoint {
  step: number;
  label: string;
  predicted: number;
  lower: number;
  upper: number;
  historicalRef?: number;
}

export interface ForecastResult {
  id: string;
  modelId: string;
  algorithm: AlgorithmType;
  horizon: ForecastHorizon;
  scope: ForecastTargetScope;
  targetValue: string;
  points: ForecastPoint[];
  totalExpectedKwh: number;
  peakDemandKwh: number;
  minDemandKwh: number;
  avgDemandKwh: number;
  metrics: ModelMetrics;
  uncertaintyNoteAr: string;
  uncertaintyNoteEn: string;
  createdAt: string;
  insufficientDataWarning?: boolean;
}

export interface ResearchProject {
  id: string;
  title: string;
  objectives: string;
  questions: string;
  hypotheses: string;
  datasetId: string;
  selectedVariables: string[];
  selectedAlgorithms: AlgorithmType[];
  experimentIds: string[];
  literatureReview: string;
  conclusions: string;
  recommendations: string;
  limitations: string;
  references: AcademicReference[];
  language: Language;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicReference {
  id: string;
  authors: string;
  year: string;
  title: string;
  journal: string;
  doiOrUrl: string;
}

export interface AlertThresholds {
  highConsumptionKwh: number;
  dropPercentage: number;
  minQualityScore: number;
  minR2Score: number;
  maxUncertaintyPct: number;
}

export interface AlertEvent {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  messageAr: string;
  messageEn: string;
  resolved: boolean;
  ownerId: string;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  tier: OperatingTier;
  createdAt: string;
}

export interface PeriodicForecastJob {
  id: string;
  name: string;
  organizationId: string;
  cadence: 'hourly' | 'daily' | 'weekly' | 'monthly';
  horizon: ForecastHorizon;
  algorithm: AlgorithmType;
  province: string;
  active: boolean;
  lastRunAt: string;
}

export interface GovernorateInfo {
  code: string;
  nameAr: string;
  nameEn: string;
  lat: number;
  lon: number;
  svgX: number;
  svgY: number;
  districts: { nameAr: string; nameEn: string; neighborhoods: string[] }[];
}
