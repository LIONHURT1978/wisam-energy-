import type {
  AlertEvent,
  AlertThresholds,
  ConsumptionRecord,
  DataQualityReport,
  ProviderType,
  TrainedModel,
} from '../types/index.ts';

export interface ProviderSummary {
  providerType: ProviderType;
  recordCount: number;
  customerCount: number;
  marketSharePct: number;
  avgTariff: number;
  avgSupplyHours: number;
  avgInterruptionHours: number;
  avgConsumptionKwh: number;
  totalConsumptionKwh: number;
  availabilityPct: number;
  switchingRatePct: number;
  avgSatisfaction: number | null;
}

export function computePearsonCorrelation(x: number[], y: number[]): { r: number; n: number; strengthAr: string; strengthEn: string } {
  const n = Math.min(x.length, y.length);
  if (n < 3) {
    return { r: 0, n, strengthAr: 'بيانات غير كافية', strengthEn: 'Insufficient data' };
  }
  const meanX = x.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const meanY = y.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  const r = denom === 0 ? 0 : Number((num / denom).toFixed(3));
  const abs = Math.abs(r);
  const strengthAr =
    abs >= 0.7 ? 'ارتباط قوي' : abs >= 0.4 ? 'ارتباط متوسط' : abs >= 0.2 ? 'ارتباط ضعيف' : 'ارتباط معدوم تقريباً';
  const strengthEn =
    abs >= 0.7 ? 'Strong correlation' : abs >= 0.4 ? 'Moderate correlation' : abs >= 0.2 ? 'Weak correlation' : 'Negligible correlation';
  return { r, n, strengthAr, strengthEn };
}

export function analyzeProviders(records: ConsumptionRecord[]): ProviderSummary[] {
  const types: ProviderType[] = ['government', 'private_generator', 'private_company', 'solar', 'alternative'];
  const totalCustomersAll = new Set(records.map((r) => r.customerId)).size;
  const results: ProviderSummary[] = [];

  for (const pt of types) {
    const subset = records.filter((r) => r.providerType === pt);
    if (subset.length === 0) continue;
    const customerCount = new Set(subset.map((r) => r.customerId)).size;
    const totalConsumptionKwh = subset.reduce((s, r) => s + r.consumptionKwh, 0);
    const avgTariff = subset.reduce((s, r) => s + r.tariff, 0) / subset.length;
    const avgSupplyHours = subset.reduce((s, r) => s + r.supplyHours, 0) / subset.length;
    const avgInterruptionHours = subset.reduce((s, r) => s + r.interruptionHours, 0) / subset.length;
    const switchingCount = subset.filter((r) => r.providerSwitching).length;
    const satVals = subset.map((r) => r.satisfactionScore).filter((v): v is number => typeof v === 'number');

    results.push({
      providerType: pt,
      recordCount: subset.length,
      customerCount,
      marketSharePct: totalCustomersAll > 0 ? Number(((customerCount / totalCustomersAll) * 100).toFixed(1)) : 0,
      avgTariff: Number(avgTariff.toFixed(1)),
      avgSupplyHours: Number(avgSupplyHours.toFixed(1)),
      avgInterruptionHours: Number(avgInterruptionHours.toFixed(1)),
      avgConsumptionKwh: Number((totalConsumptionKwh / subset.length).toFixed(2)),
      totalConsumptionKwh: Number(totalConsumptionKwh.toFixed(1)),
      availabilityPct: Number(((avgSupplyHours / 24) * 100).toFixed(1)),
      switchingRatePct: Number(((switchingCount / subset.length) * 100).toFixed(1)),
      avgSatisfaction: satVals.length > 0 ? Number((satVals.reduce((a, b) => a + b, 0) / satVals.length).toFixed(2)) : null,
    });
  }

  return results.sort((a, b) => b.totalConsumptionKwh - a.totalConsumptionKwh);
}

export function evaluateSystemAlerts(params: {
  records: ConsumptionRecord[];
  quality: DataQualityReport;
  models: TrainedModel[];
  thresholds: AlertThresholds;
  ownerId: string;
}): AlertEvent[] {
  const alerts: AlertEvent[] = [];
  const now = new Date().toISOString();

  // 1. High consumption spikes
  const highRows = params.records.filter((r) => r.consumptionKwh >= params.thresholds.highConsumptionKwh);
  if (highRows.length > 0) {
    const peak = highRows.reduce((m, r) => (r.consumptionKwh > m.consumptionKwh ? r : m), highRows[0]);
    alerts.push({
      id: `alt_high_${peak.id}`,
      severity: 'warning',
      category: 'peak_demand',
      messageAr: `تم رصد ${highRows.length} قراءة مرتفعة تتجاوز الحد (${params.thresholds.highConsumptionKwh} kWh). الذروة: ${peak.consumptionKwh} kWh في ${peak.province}.`,
      messageEn: `Detected ${highRows.length} readings above threshold (${params.thresholds.highConsumptionKwh} kWh). Peak: ${peak.consumptionKwh} kWh in ${peak.province}.`,
      resolved: false,
      ownerId: params.ownerId,
      createdAt: now,
    });
  }

  // 2. Data quality threshold
  if (params.records.length > 0 && params.quality.qualityScore < params.thresholds.minQualityScore) {
    alerts.push({
      id: 'alt_quality_score',
      severity: 'critical',
      category: 'data_quality',
      messageAr: `درجة جودة البيانات (${params.quality.qualityScore}%) أقل من الحد المقبول (${params.thresholds.minQualityScore}%).`,
      messageEn: `Data quality score (${params.quality.qualityScore}%) is below minimum threshold (${params.thresholds.minQualityScore}%).`,
      resolved: false,
      ownerId: params.ownerId,
      createdAt: now,
    });
  }

  // 3. Missing / negative records
  if (params.quality.missingCount + params.quality.negativeCount > 0) {
    alerts.push({
      id: 'alt_missing_neg',
      severity: 'critical',
      category: 'missing_measurements',
      messageAr: `توجد ${params.quality.missingCount} قيم مفقودة و${params.quality.negativeCount} قراءات سالبة تحتاج مراجعة دون تعديل صامت.`,
      messageEn: `Found ${params.quality.missingCount} missing values and ${params.quality.negativeCount} negative readings requiring review.`,
      resolved: false,
      ownerId: params.ownerId,
      createdAt: now,
    });
  }

  // 4. Unexpected drop detection across sorted daily average
  if (params.records.length >= 16) {
    const byDate = new Map<string, number[]>();
    for (const r of params.records) {
      const list = byDate.get(r.measurementDate) ?? [];
      list.push(r.consumptionKwh);
      byDate.set(r.measurementDate, list);
    }
    const days = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    if (days.length >= 3) {
      const lastAvg = days[days.length - 1][1].reduce((a, b) => a + b, 0) / days[days.length - 1][1].length;
      const prevAvg = days[days.length - 2][1].reduce((a, b) => a + b, 0) / days[days.length - 2][1].length;
      if (prevAvg > 0 && ((prevAvg - lastAvg) / prevAvg) * 100 >= params.thresholds.dropPercentage) {
        const dropPct = (((prevAvg - lastAvg) / prevAvg) * 100).toFixed(1);
        alerts.push({
          id: `alt_drop_${days[days.length - 1][0]}`,
          severity: 'info',
          category: 'consumption_drop',
          messageAr: `انخفاض مفاجئ في متوسط الاستهلاك بنسبة ${dropPct}% يوم ${days[days.length - 1][0]}.`,
          messageEn: `Unexpected average consumption drop of ${dropPct}% on ${days[days.length - 1][0]}.`,
          resolved: false,
          ownerId: params.ownerId,
          createdAt: now,
        });
      }
    }
  }

  // 5. Model performance deterioration
  for (const m of params.models) {
    if (m.metrics.r2 < params.thresholds.minR2Score) {
      alerts.push({
        id: `alt_model_${m.id}`,
        severity: 'warning',
        category: 'model_drift',
        messageAr: `أداء النموذج ${m.algorithm} (${m.modelVersion}) سجل معامل R²=${m.metrics.r2} أقل من العتبة (${params.thresholds.minR2Score}).`,
        messageEn: `Model ${m.algorithm} (${m.modelVersion}) achieved R²=${m.metrics.r2}, below threshold (${params.thresholds.minR2Score}).`,
        resolved: false,
        ownerId: params.ownerId,
        createdAt: now,
      });
    }
  }

  return alerts;
}
