import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  ConsumptionRecord,
  CustomerCategory,
  ForecastResult,
  ProviderType,
  Season,
  TrainedModel,
} from '../types/index.ts';

export const TEMPLATE_COLUMNS = [
  { key: 'customer_id', unit: 'text', example: 'CUST-BG-101', descAr: 'معرف المشترك', descEn: 'Customer ID' },
  { key: 'meter_id', unit: 'text', example: 'MTR-BG-1001', descAr: 'رقم العداد', descEn: 'Meter ID' },
  { key: 'provider_id', unit: 'text', example: 'GOV-BG-01', descAr: 'معرف مزود الطاقة', descEn: 'Provider ID' },
  { key: 'provider_type', unit: 'government|private_generator|private_company|solar|alternative', example: 'government', descAr: 'نوع المزود', descEn: 'Provider Type' },
  { key: 'province', unit: 'text', example: 'بغداد', descAr: 'المحافظة', descEn: 'Province' },
  { key: 'district', unit: 'text', example: 'الرصافة', descAr: 'القضاء', descEn: 'District' },
  { key: 'neighborhood', unit: 'text', example: 'الكرادة', descAr: 'الحي / المحلة', descEn: 'Neighborhood' },
  { key: 'measurement_date', unit: 'YYYY-MM-DD', example: '2025-07-01', descAr: 'تاريخ القياس', descEn: 'Measurement Date' },
  { key: 'measurement_time', unit: 'HH:mm', example: '14:00', descAr: 'وقت القياس', descEn: 'Measurement Time' },
  { key: 'consumption_kwh', unit: 'kWh', example: '34.5', descAr: 'الاستهلاك بالكيلوواط ساعة', descEn: 'Consumption (kWh)' },
  { key: 'supply_hours', unit: 'hours (0-24)', example: '14', descAr: 'ساعات التجهيز', descEn: 'Supply Hours' },
  { key: 'interruption_hours', unit: 'hours (0-24)', example: '10', descAr: 'ساعات الانقطاع', descEn: 'Interruption Hours' },
  { key: 'customer_category', unit: 'residential|commercial|industrial|agricultural|government', example: 'residential', descAr: 'فئة المشترك', descEn: 'Customer Category' },
  { key: 'tariff', unit: 'IQD/kWh', example: '35', descAr: 'التعرفة', descEn: 'Tariff' },
  { key: 'temperature', unit: '°C', example: '38.2', descAr: 'درجة الحرارة', descEn: 'Temperature' },
  { key: 'humidity', unit: '%', example: '29', descAr: 'الرطوبة', descEn: 'Humidity' },
  { key: 'season', unit: 'winter|spring|summer|autumn', example: 'summer', descAr: 'الموسم', descEn: 'Season' },
  { key: 'weekday', unit: 'Sunday..Saturday', example: 'Tuesday', descAr: 'يوم الأسبوع', descEn: 'Weekday' },
  { key: 'is_holiday', unit: 'true|false', example: 'false', descAr: 'عطلة رسمية', descEn: 'Holiday Status' },
  { key: 'household_population', unit: 'count (optional)', example: '6', descAr: 'عدد أفراد الأسرة', descEn: 'Household Size' },
  { key: 'generator_consumption', unit: 'kWh (optional)', example: '8.5', descAr: 'استهلاك المولدة', descEn: 'Generator kWh' },
  { key: 'solar_generation', unit: 'kWh (optional)', example: '11.2', descAr: 'التوليد الشمسي', descEn: 'Solar kWh' },
];

function safeProviderType(raw: string): ProviderType {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'private_generator' || v.includes('مولد')) return 'private_generator';
  if (v === 'private_company' || v.includes('شركة')) return 'private_company';
  if (v === 'solar' || v.includes('شمس')) return 'solar';
  if (v === 'alternative' || v.includes('بديل')) return 'alternative';
  return 'government';
}

function safeCategory(raw: string): CustomerCategory {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'commercial' || v.includes('تجار')) return 'commercial';
  if (v === 'industrial' || v.includes('صناع')) return 'industrial';
  if (v === 'agricultural' || v.includes('زراع')) return 'agricultural';
  if (v === 'government' || v.includes('حكوم')) return 'government';
  return 'residential';
}

function safeSeason(raw: string): Season {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'winter' || v.includes('شتاء')) return 'winter';
  if (v === 'spring' || v.includes('ربيع')) return 'spring';
  if (v === 'autumn' || v === 'fall' || v.includes('خريف')) return 'autumn';
  return 'summer';
}

function mapRowToRecord(row: Record<string, unknown>, datasetId: string, index: number): ConsumptionRecord {
  const get = (...keys: string[]): string => {
    for (const k of keys) {
      if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
        return String(row[k]).trim();
      }
    }
    return '';
  };

  const num = (val: string, fallback = 0): number => {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const optNum = (val: string): number | undefined => {
    if (!val) return undefined;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : undefined;
  };

  const supplyHours = num(get('supply_hours', 'supplyHours', 'ساعات_التجهيز'), 12);
  const interruptionRaw = get('interruption_hours', 'interruptionHours', 'ساعات_الانقطاع');
  const interruptionHours = interruptionRaw ? num(interruptionRaw, 0) : Math.max(0, 24 - supplyHours);

  return {
    id: `imp_${Date.now()}_${index}`,
    datasetId,
    customerId: get('customer_id', 'customerId', 'معرف_المشترك') || `CUST-${index + 1}`,
    meterId: get('meter_id', 'meterId', 'رقم_العداد') || `MTR-${index + 1}`,
    providerId: get('provider_id', 'providerId', 'معرف_المزود') || 'GOV-01',
    providerType: safeProviderType(get('provider_type', 'providerType', 'نوع_المزود')),
    province: get('province', 'المحافظة') || 'بغداد',
    district: get('district', 'القضاء') || 'المركز',
    neighborhood: get('neighborhood', 'الحي') || 'عام',
    measurementDate: get('measurement_date', 'measurementDate', 'التاريخ') || new Date().toISOString().slice(0, 10),
    measurementTime: get('measurement_time', 'measurementTime', 'الوقت') || '12:00',
    consumptionKwh: num(get('consumption_kwh', 'consumptionKwh', 'الاستهلاك'), 0),
    supplyHours,
    interruptionHours,
    customerCategory: safeCategory(get('customer_category', 'customerCategory', 'الفئة')),
    tariff: num(get('tariff', 'التعرفة'), 35),
    temperature: num(get('temperature', 'الحرارة'), 30),
    humidity: num(get('humidity', 'الرطوبة'), 35),
    season: safeSeason(get('season', 'الموسم')),
    weekday: get('weekday', 'اليوم') || 'Sunday',
    isHoliday: ['true', '1', 'yes', 'نعم'].includes(get('is_holiday', 'isHoliday', 'عطلة').toLowerCase()),
    householdPopulation: optNum(get('household_population', 'householdPopulation')),
    commercialActivity: get('commercial_activity', 'commercialActivity') || undefined,
    generatorConsumption: optNum(get('generator_consumption', 'generatorConsumption')),
    solarGeneration: optNum(get('solar_generation', 'solarGeneration')),
    batteryStorage: optNum(get('battery_storage', 'batteryStorage')),
    electricityAvailability: optNum(get('electricity_availability', 'electricityAvailability')),
    providerSwitching: ['true', '1', 'yes', 'نعم'].includes(get('provider_switching', 'providerSwitching').toLowerCase()),
    createdAt: new Date().toISOString(),
  };
}

export async function parseImportFile(
  file: File,
  datasetId: string
): Promise<{ records: ConsumptionRecord[]; sourceType: 'csv' | 'xlsx' }> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'csv') {
    return new Promise((resolve, reject) => {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const rows = results.data.map((r, i) => mapRowToRecord(r, datasetId, i));
          resolve({ records: rows, sourceType: 'csv' });
        },
        error: (err) => reject(err),
      });
    });
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
    const records = jsonRows.map((r, i) => mapRowToRecord(r, datasetId, i));
    return { records, sourceType: 'xlsx' };
  }

  throw new Error('Unsupported file format. Please upload .csv or .xlsx.');
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCsvTemplate() {
  const headers = TEMPLATE_COLUMNS.map((c) => c.key);
  const exampleRow = TEMPLATE_COLUMNS.map((c) => c.example);
  const csv = '\uFEFF' + Papa.unparse([headers, exampleRow]);
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'wisam_energy_import_template.csv');
}

export function downloadXlsxTemplate() {
  const wb = XLSX.utils.book_new();
  const templateSheet = XLSX.utils.json_to_sheet([
    Object.fromEntries(TEMPLATE_COLUMNS.map((c) => [c.key, c.example])),
  ]);
  const docSheet = XLSX.utils.json_to_sheet(
    TEMPLATE_COLUMNS.map((c) => ({
      Column: c.key,
      Unit: c.unit,
      ArabicDescription: c.descAr,
      EnglishDescription: c.descEn,
      Example: c.example,
    }))
  );
  XLSX.utils.book_append_sheet(wb, templateSheet, 'Data_Template');
  XLSX.utils.book_append_sheet(wb, docSheet, 'Column_Documentation');
  const arr = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerDownload(
    new Blob([arr], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'wisam_energy_import_template.xlsx'
  );
}

export function exportRecordsToCsv(records: ConsumptionRecord[], filename = 'wisam_energy_data.csv') {
  const flat = records.map((r) => ({
    customer_id: r.customerId,
    meter_id: r.meterId,
    provider_id: r.providerId,
    provider_type: r.providerType,
    province: r.province,
    district: r.district,
    neighborhood: r.neighborhood,
    measurement_date: r.measurementDate,
    measurement_time: r.measurementTime,
    consumption_kwh: r.consumptionKwh,
    supply_hours: r.supplyHours,
    interruption_hours: r.interruptionHours,
    customer_category: r.customerCategory,
    tariff: r.tariff,
    temperature: r.temperature,
    humidity: r.humidity,
    season: r.season,
    weekday: r.weekday,
    is_holiday: r.isHoliday,
    generator_consumption: r.generatorConsumption ?? '',
    solar_generation: r.solarGeneration ?? '',
  }));
  const csv = '\uFEFF' + Papa.unparse(flat);
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
}

export function exportFullReportToXlsx(params: {
  datasetName: string;
  tierLabel: string;
  records: ConsumptionRecord[];
  models: TrainedModel[];
  forecast: ForecastResult | null;
}) {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    { Metric: 'Platform', Value: 'WISAM ENERGY AI' },
    { Metric: 'Dataset', Value: params.datasetName },
    { Metric: 'Operating Tier', Value: params.tierLabel },
    { Metric: 'Total Records', Value: params.records.length },
    {
      Metric: 'Total Consumption (kWh)',
      Value: Number(params.records.reduce((s, r) => s + r.consumptionKwh, 0).toFixed(2)),
    },
    { Metric: 'Trained Models', Value: params.models.length },
    { Metric: 'Report Generated At', Value: new Date().toISOString() },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Executive_Summary');

  const dataRows = params.records.slice(0, 5000).map((r) => ({
    Date: r.measurementDate,
    Time: r.measurementTime,
    Province: r.province,
    District: r.district,
    Provider: r.providerType,
    Customer: r.customerId,
    Meter: r.meterId,
    Consumption_kWh: r.consumptionKwh,
    Supply_Hours: r.supplyHours,
    Interruption_Hours: r.interruptionHours,
    Tariff_IQD: r.tariff,
    Temp_C: r.temperature,
    Humidity_Pct: r.humidity,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataRows), 'Consumption_Data');

  if (params.models.length > 0) {
    const modelRows = params.models.map((m) => ({
      Algorithm: m.algorithm,
      Version: m.modelVersion,
      MAE: m.metrics.mae,
      MSE: m.metrics.mse,
      RMSE: m.metrics.rmse,
      MAPE_Pct: m.metrics.mape,
      R2: m.metrics.r2,
      Train_Period: m.trainPeriod,
      Test_Period: m.testPeriod,
      Trained_At: m.trainedAt,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(modelRows), 'Model_Comparison');
  }

  if (params.forecast) {
    const fRows = params.forecast.points.map((p) => ({
      Step: p.step,
      Label: p.label,
      Predicted_kWh: p.predicted,
      Lower_95: p.lower,
      Upper_95: p.upper,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fRows), 'Forecast');
  }

  const arr = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerDownload(
    new Blob([arr], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `wisam_energy_report_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
