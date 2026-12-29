import type { User } from "firebase/auth";
import type { ConsumptionRecord } from "../types/index.ts";

type ApiRecord = {
  id: string;
  owner_uid: string;
  dataset_id: string;
  customer_id: string;
  meter_id: string;
  provider_id: string;
  province: string;
  district: string;
  neighborhood: string;
  measurement_at: string;
  consumption_kwh: number;
  supply_hours: number;
  interruption_hours: number;
  tariff_iqd: number;
  temperature_c: number | null;
  humidity_pct: number | null;
  customer_category: string;
  provider_type: string;
  is_demo: boolean;
};

function baseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (!configured) throw new Error("WISAM ENERGY AI API URL is not configured (VITE_API_BASE_URL).");
  return configured.startsWith("http") ? configured.replace(/\/$/, "") : `https://${configured.replace(/\/$/, "")}`;
}

async function request<T>(user: User, path: string, init: RequestInit = {}): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof body.detail === "string" ? body.detail : `API request failed (${response.status})`;
    throw new Error(detail);
  }
  return body as T;
}

export function toApiRecord(record: ConsumptionRecord) {
  const local = new Date(`${record.measurementDate}T${record.measurementTime}:00+03:00`);
  return {
    id: record.id,
    dataset_id: record.datasetId,
    customer_id: record.customerId,
    meter_id: record.meterId,
    provider_id: record.providerId,
    province: record.province,
    district: record.district,
    neighborhood: record.neighborhood,
    measurement_at: local.toISOString(),
    consumption_kwh: record.consumptionKwh,
    supply_hours: record.supplyHours,
    interruption_hours: record.interruptionHours,
    tariff_iqd: record.tariff,
    temperature_c: record.temperature,
    humidity_pct: record.humidity,
    customer_category: record.customerCategory,
    provider_type: record.providerType,
    is_demo: false,
  };
}

export function fromApiRecord(row: ApiRecord): ConsumptionRecord {
  const date = new Date(row.measurement_at);
  const iraq = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const measurementDate = iraq.toISOString().slice(0, 10);
  const measurementTime = iraq.toISOString().slice(11, 16);
  const month = iraq.getUTCMonth() + 1;
  const season = month >= 6 && month <= 8 ? "summer" : month >= 9 && month <= 11 ? "autumn" : month >= 3 && month <= 5 ? "spring" : "winter";
  return {
    id: row.id,
    datasetId: row.dataset_id,
    customerId: row.customer_id ?? "",
    meterId: row.meter_id ?? "",
    providerId: row.provider_id ?? "",
    providerType: row.provider_type as ConsumptionRecord["providerType"],
    province: row.province,
    district: row.district ?? "",
    neighborhood: row.neighborhood ?? "",
    measurementDate,
    measurementTime,
    consumptionKwh: Number(row.consumption_kwh),
    supplyHours: Number(row.supply_hours ?? 0),
    interruptionHours: Number(row.interruption_hours ?? 0),
    customerCategory: row.customer_category as ConsumptionRecord["customerCategory"],
    tariff: Number(row.tariff_iqd ?? 0),
    temperature: Number(row.temperature_c ?? 0),
    humidity: Number(row.humidity_pct ?? 0),
    season,
    weekday: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][iraq.getUTCDay()],
    isHoliday: false,
    ownerId: row.owner_uid,
    createdAt: new Date().toISOString(),
  };
}

export function fetchEnergyRecords(user: User, datasetId: string) {
  return request<ApiRecord[]>(user, `/api/v1/records?dataset_id=${encodeURIComponent(datasetId)}&limit=20000`)
    .then((rows) => rows.map(fromApiRecord));
}

export function createEnergyRecord(user: User, record: ConsumptionRecord) {
  return request(user, "/api/v1/records", { method: "POST", body: JSON.stringify(toApiRecord(record)) });
}

export function updateEnergyRecord(user: User, id: string, patch: Partial<ConsumptionRecord>) {
  const map: Record<string, string> = {
    customerId: "customer_id", meterId: "meter_id", providerId: "provider_id",
    province: "province", district: "district", neighborhood: "neighborhood",
    consumptionKwh: "consumption_kwh", supplyHours: "supply_hours",
    interruptionHours: "interruption_hours", tariff: "tariff_iqd",
    temperature: "temperature_c", humidity: "humidity_pct",
    customerCategory: "customer_category", providerType: "provider_type",
  };
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) if (map[key]) payload[map[key]] = value;
  return request(user, `/api/v1/records/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function deleteEnergyRecord(user: User, id: string) {
  return request(user, `/api/v1/records/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function bulkCreateEnergyRecords(user: User, records: ConsumptionRecord[]) {
  return request<{ inserted: number }>(user, "/api/v1/records/bulk", {
    method: "POST",
    body: JSON.stringify(records.map(toApiRecord)),
  });
}

export function queueEnergyTraining(user: User, datasetId: string, params: {
  algorithm: string; test_ratio: number; n_estimators?: number; max_depth?: number; learning_rate?: number;
}) {
  return request<{ id: string; status: string; algorithm: string }>(user, "/api/v1/training", {
    method: "POST", body: JSON.stringify({ dataset_id: datasetId, ...params }),
  });
}

export function getEnergyTraining(user: User, id: string) {
  return request<{ id: string; status: string; algorithm: string; result?: Record<string, unknown>; error?: string; artifact_uri?: string }>(user, `/api/v1/training/${encodeURIComponent(id)}`);
}


export function requestEnergyForecast(user: User, input: {
  training_run_id: string; horizon_hours: number; scope: string; target_value: string;
}) {
  return request<{ id: string; horizon_hours: number; points: { timestamp: string; predicted_kwh: number; lower_kwh: number; upper_kwh: number }[] }>(
    user, "/api/v1/forecasts", { method: "POST", body: JSON.stringify(input) }
  );
}


export function listEnergyTraining(user: User) {
  return request<Array<{ id: string; dataset_id: string; status: string; algorithm: string; result?: Record<string, unknown>; error?: string; artifact_uri?: string; created_at: string }>>(user, "/api/v1/training");
}
