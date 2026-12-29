import type { ConsumptionRecord, DataQualityIssue, DataQualityReport } from '../types/index.ts';

function computeQuartiles(sorted: number[]): { q1: number; q3: number; iqr: number } {
  if (sorted.length < 4) return { q1: 0, q3: 100, iqr: 100 };
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  return { q1, q3, iqr: Math.max(1, q3 - q1) };
}

/**
 * Data Quality Engine: strictly inspects records without mutating original measurements.
 */
export function evaluateDataQuality(records: ConsumptionRecord[]): DataQualityReport {
  const issues: DataQualityIssue[] = [];
  if (records.length === 0) {
    return {
      totalRecords: 0,
      validRecords: 0,
      qualityScore: 0,
      missingCount: 0,
      duplicateCount: 0,
      invalidTimestampCount: 0,
      negativeCount: 0,
      outlierCount: 0,
      irregularIntervalCount: 0,
      issues: [],
    };
  }

  const seenKeys = new Set<string>();
  const consumptionVals = records
    .map((r) => r.consumptionKwh)
    .filter((v) => typeof v === 'number' && !Number.isNaN(v) && v >= 0)
    .sort((a, b) => a - b);
  const { q1, q3, iqr } = computeQuartiles(consumptionVals);
  const upperFence = q3 + 2.0 * iqr;
  const lowerFence = Math.max(0, q1 - 2.0 * iqr);

  const byMeter = new Map<string, number[]>();

  let missingCount = 0;
  let duplicateCount = 0;
  let invalidTimestampCount = 0;
  let negativeCount = 0;
  let outlierCount = 0;
  let irregularIntervalCount = 0;
  const flaggedRecordIds = new Set<string>();

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const timeRegex = /^\d{2}:\d{2}(:\d{2})?$/;

  for (const r of records) {
    // 1. Missing required fields
    const requiredText: [string, string | undefined][] = [
      ['customerId', r.customerId],
      ['meterId', r.meterId],
      ['providerId', r.providerId],
      ['province', r.province],
      ['measurementDate', r.measurementDate],
      ['measurementTime', r.measurementTime],
    ];
    for (const [field, val] of requiredText) {
      if (!val || String(val).trim() === '') {
        missingCount++;
        flaggedRecordIds.add(r.id);
        issues.push({
          id: `iss_miss_${r.id}_${field}`,
          recordId: r.id,
          field,
          type: 'missing_value',
          severity: 'error',
          messageAr: `قيمة مفقودة في الحقل المطلوب (${field}).`,
          messageEn: `Missing required value in field (${field}).`,
          rawValue: String(val ?? ''),
        });
      }
    }

    // 2. Duplicate detection (meter + date + time)
    const dupKey = `${r.meterId}|${r.measurementDate}|${r.measurementTime}`;
    if (seenKeys.has(dupKey)) {
      duplicateCount++;
      flaggedRecordIds.add(r.id);
      issues.push({
        id: `iss_dup_${r.id}`,
        recordId: r.id,
        field: 'meterId/timestamp',
        type: 'duplicate_record',
        severity: 'warning',
        messageAr: `سجل مكرر لنفس العداد والتوقيت (${dupKey}).`,
        messageEn: `Duplicate reading for the same meter and timestamp (${dupKey}).`,
        rawValue: dupKey,
      });
    } else {
      seenKeys.add(dupKey);
    }

    // 3. Invalid timestamp
    if (!dateRegex.test(r.measurementDate) || !timeRegex.test(r.measurementTime)) {
      invalidTimestampCount++;
      flaggedRecordIds.add(r.id);
      issues.push({
        id: `iss_ts_${r.id}`,
        recordId: r.id,
        field: 'measurementDate/Time',
        type: 'invalid_timestamp',
        severity: 'error',
        messageAr: `تنسيق تاريخ أو وقت غير صالح: ${r.measurementDate} ${r.measurementTime}`,
        messageEn: `Invalid date or time format: ${r.measurementDate} ${r.measurementTime}`,
        rawValue: `${r.measurementDate} ${r.measurementTime}`,
      });
    } else {
      const ts = Date.parse(`${r.measurementDate}T${r.measurementTime.slice(0, 5)}:00Z`);
      if (!Number.isNaN(ts)) {
        const list = byMeter.get(r.meterId) ?? [];
        list.push(ts);
        byMeter.set(r.meterId, list);
      }
    }

    // 4. Negative consumption
    if (typeof r.consumptionKwh !== 'number' || Number.isNaN(r.consumptionKwh) || r.consumptionKwh < 0) {
      negativeCount++;
      flaggedRecordIds.add(r.id);
      issues.push({
        id: `iss_neg_${r.id}`,
        recordId: r.id,
        field: 'consumptionKwh',
        type: 'negative_consumption',
        severity: 'error',
        messageAr: `قراءة استهلاك سالبة أو غير رقمية (${r.consumptionKwh} kWh).`,
        messageEn: `Negative or non-numeric consumption value (${r.consumptionKwh} kWh).`,
        rawValue: String(r.consumptionKwh),
      });
    } else if (consumptionVals.length >= 12 && (r.consumptionKwh > upperFence || r.consumptionKwh < lowerFence)) {
      // 5. IQR outlier check
      outlierCount++;
      flaggedRecordIds.add(r.id);
      issues.push({
        id: `iss_out_${r.id}`,
        recordId: r.id,
        field: 'consumptionKwh',
        type: 'outlier',
        severity: 'warning',
        messageAr: `قيمة شاذة إحصائياً (${r.consumptionKwh} kWh) خارج النطاق [${lowerFence.toFixed(1)}, ${upperFence.toFixed(1)}].`,
        messageEn: `Statistical outlier (${r.consumptionKwh} kWh) outside IQR fence [${lowerFence.toFixed(1)}, ${upperFence.toFixed(1)}].`,
        rawValue: String(r.consumptionKwh),
      });
    }

    // 6. Unit consistency (supply + interruption hours > 24.5)
    if (r.supplyHours < 0 || r.interruptionHours < 0 || r.supplyHours + r.interruptionHours > 24.5) {
      flaggedRecordIds.add(r.id);
      issues.push({
        id: `iss_unit_${r.id}`,
        recordId: r.id,
        field: 'supplyHours/interruptionHours',
        type: 'unit_inconsistency',
        severity: 'warning',
        messageAr: `عدم اتساق في ساعات التجهيز والانقطاع (المجموع ${(r.supplyHours + r.interruptionHours).toFixed(1)} ساعة).`,
        messageEn: `Inconsistent supply + interruption hours (total ${(r.supplyHours + r.interruptionHours).toFixed(1)}h).`,
        rawValue: `${r.supplyHours}+${r.interruptionHours}`,
      });
    }
  }

  // 7. Irregular intervals per meter (> 48h gap when meter typically records daily)
  for (const [meterId, timestamps] of byMeter.entries()) {
    if (timestamps.length < 3) continue;
    const sorted = [...timestamps].sort((a, b) => a - b);
    const diffs = [];
    for (let i = 1; i < sorted.length; i++) diffs.push(sorted[i] - sorted[i - 1]);
    const medianDiff = [...diffs].sort((a, b) => a - b)[Math.floor(diffs.length / 2)];
    if (medianDiff > 0) {
      const gapCount = diffs.filter((d) => d > medianDiff * 2.6).length;
      if (gapCount > 0) {
        irregularIntervalCount += gapCount;
        issues.push({
          id: `iss_int_${meterId}`,
          recordId: meterId,
          field: 'timestamp',
          type: 'irregular_interval',
          severity: 'warning',
          messageAr: `فواصل زمنية غير منتظمة للعداد ${meterId} (${gapCount} فجوات تتجاوز المعدل المعتاد).`,
          messageEn: `Irregular measurement intervals for meter ${meterId} (${gapCount} gap(s) exceed typical cadence).`,
          rawValue: `${gapCount} gaps`,
        });
      }
    }
  }

  const penalty =
    (missingCount * 4 +
      negativeCount * 5 +
      invalidTimestampCount * 4 +
      duplicateCount * 2 +
      outlierCount * 1.2 +
      irregularIntervalCount * 0.8) /
    Math.max(1, records.length / 20);

  const qualityScore = Number(Math.max(0, Math.min(100, 100 - penalty)).toFixed(1));

  return {
    totalRecords: records.length,
    validRecords: Math.max(0, records.length - flaggedRecordIds.size),
    qualityScore,
    missingCount,
    duplicateCount,
    invalidTimestampCount,
    negativeCount,
    outlierCount,
    irregularIntervalCount,
    issues: issues.slice(0, 150),
  };
}
