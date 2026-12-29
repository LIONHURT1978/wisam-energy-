import type { ConsumptionRecord, DatasetMeta, ProviderType, CustomerCategory, Season } from '../types/index.ts';

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getSeasonFromMonth(month: number): Season {
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 9) return 'summer';
  return 'autumn';
}

const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DEMO_LOCATIONS: {
  province: string;
  district: string;
  neighborhood: string;
  baseTemp: number;
  baseDemand: number;
  providerType: ProviderType;
  providerId: string;
  tariff: number;
  supplyHours: number;
  customerCategory: CustomerCategory;
  customerId: string;
  meterId: string;
  satisfaction: number;
}[] = [
  {
    province: 'بغداد',
    district: 'الرصافة',
    neighborhood: 'الكرادة',
    baseTemp: 34,
    baseDemand: 28,
    providerType: 'government',
    providerId: 'GOV-BG-01',
    tariff: 35,
    supplyHours: 14,
    customerCategory: 'residential',
    customerId: 'CUST-BG-101',
    meterId: 'MTR-BG-1001',
    satisfaction: 3.1,
  },
  {
    province: 'بغداد',
    district: 'الكرخ',
    neighborhood: 'المنصور',
    baseTemp: 34,
    baseDemand: 36,
    providerType: 'private_generator',
    providerId: 'GEN-BG-04',
    tariff: 215,
    supplyHours: 11,
    customerCategory: 'commercial',
    customerId: 'CUST-BG-102',
    meterId: 'MTR-BG-1002',
    satisfaction: 3.6,
  },
  {
    province: 'البصرة',
    district: 'مركز البصرة',
    neighborhood: 'العشار',
    baseTemp: 39,
    baseDemand: 48,
    providerType: 'government',
    providerId: 'GOV-BA-01',
    tariff: 35,
    supplyHours: 15,
    customerCategory: 'commercial',
    customerId: 'CUST-BA-201',
    meterId: 'MTR-BA-2001',
    satisfaction: 2.9,
  },
  {
    province: 'البصرة',
    district: 'الزبير',
    neighborhood: 'أم قصر',
    baseTemp: 38,
    baseDemand: 64,
    providerType: 'private_company',
    providerId: 'PVT-BA-02',
    tariff: 140,
    supplyHours: 20,
    customerCategory: 'industrial',
    customerId: 'CUST-BA-202',
    meterId: 'MTR-BA-2002',
    satisfaction: 4.1,
  },
  {
    province: 'أربيل',
    district: 'مركز أربيل',
    neighborhood: 'عنكاوا',
    baseTemp: 28,
    baseDemand: 24,
    providerType: 'solar',
    providerId: 'SOL-ER-01',
    tariff: 95,
    supplyHours: 21,
    customerCategory: 'residential',
    customerId: 'CUST-ER-301',
    meterId: 'MTR-ER-3001',
    satisfaction: 4.5,
  },
  {
    province: 'نينوى',
    district: 'الموصل',
    neighborhood: 'المجموعة الثقافية',
    baseTemp: 30,
    baseDemand: 22,
    providerType: 'private_generator',
    providerId: 'GEN-NI-03',
    tariff: 195,
    supplyHours: 12,
    customerCategory: 'residential',
    customerId: 'CUST-NI-401',
    meterId: 'MTR-NI-4001',
    satisfaction: 3.4,
  },
  {
    province: 'النجف',
    district: 'مركز النجف',
    neighborhood: 'حي السلام',
    baseTemp: 36,
    baseDemand: 31,
    providerType: 'alternative',
    providerId: 'ALT-NA-01',
    tariff: 115,
    supplyHours: 19,
    customerCategory: 'commercial',
    customerId: 'CUST-NA-501',
    meterId: 'MTR-NA-5001',
    satisfaction: 4.2,
  },
  {
    province: 'كربلاء',
    district: 'مركز كربلاء',
    neighborhood: 'حي الحسين',
    baseTemp: 35,
    baseDemand: 29,
    providerType: 'government',
    providerId: 'GOV-KA-01',
    tariff: 35,
    supplyHours: 16,
    customerCategory: 'residential',
    customerId: 'CUST-KA-601',
    meterId: 'MTR-KA-6001',
    satisfaction: 3.3,
  },
];

export const DEMO_DATASET_META: DatasetMeta = {
  id: 'demo_iraq_grid_2025',
  name: 'مجموعة بيانات العراق التجريبية (Tier 1 Demo)',
  tier: 'tier1_demo',
  sourceType: 'demo',
  recordCount: 240,
  qualityScore: 96.4,
  ownerId: 'demo_system',
  isDemo: true,
  createdAt: '2025-07-01T00:00:00Z',
  updatedAt: '2025-09-30T23:00:00Z',
};

/**
 * Generates a deterministic, clearly labeled TRIAL dataset (Tier 1 Demo ONLY)
 * representing 30 chronological days × 8 Iraqi meter profiles = 240 records.
 * Never presented as real government or live provider measurements.
 */
export function generateTier1DemoDataset(): ConsumptionRecord[] {
  const rand = seededRandom(20250911);
  const records: ConsumptionRecord[] = [];
  const start = new Date('2025-07-01T00:00:00Z');
  const days = 30;
  let seq = 1;

  for (let d = 0; d < days; d++) {
    const dt = new Date(start.getTime() + d * 86400000);
    const yyyy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const dayIdx = dt.getUTCDay();
    const isWeekend = dayIdx === 5 || dayIdx === 6; // Fri / Sat in Iraq
    const isHoliday = d === 6 || d === 16;
    const season = getSeasonFromMonth(dt.getUTCMonth() + 1);

    for (let pIdx = 0; pIdx < DEMO_LOCATIONS.length; pIdx++) {
      const loc = DEMO_LOCATIONS[pIdx];
      const hour = (10 + pIdx * 2) % 24;
      const timeStr = `${String(hour).padStart(2, '0')}:00`;

      // Realistic thermal + diurnal + weekend pattern (deterministic formula + small noise)
      const heatWave = 4 * Math.sin((d / days) * Math.PI * 2);
      const temperature = Number((loc.baseTemp + heatWave + (rand() - 0.5) * 6).toFixed(1));
      const humidity = Number((28 + (loc.province === 'البصرة' ? 22 : 0) + (rand() - 0.5) * 14).toFixed(1));
      const supplyVariation = Math.round((rand() - 0.5) * 4);
      const supplyHours = Math.max(4, Math.min(24, loc.supplyHours + supplyVariation));
      const interruptionHours = Math.max(0, 24 - supplyHours);

      const thermalEffect = Math.max(0, temperature - 26) * 1.15;
      const supplyEffect = (supplyHours / 24) * loc.baseDemand * 0.45;
      const tariffEffect = -0.025 * loc.tariff;
      const weekendEffect = isWeekend ? (loc.customerCategory === 'residential' ? 5.5 : -4.2) : 0;
      const diurnalEffect = 4.5 * Math.sin(((hour - 8) / 24) * Math.PI * 2);
      const noise = (rand() - 0.5) * 3.8;

      let consumptionKwh = Number(
        Math.max(2.4, loc.baseDemand + thermalEffect + supplyEffect + tariffEffect + weekendEffect + diurnalEffect + noise).toFixed(2)
      );

      // Keep 2 minor flagged records intentionally so users can verify the Data Quality Engine immediately
      if (seq === 58) {
        consumptionKwh = Number((consumptionKwh * 2.65).toFixed(2)); // intentional outlier test point
      }

      const solarGeneration =
        loc.providerType === 'solar' ? Number((8 + rand() * 11).toFixed(2)) : undefined;
      const generatorConsumption =
        loc.providerType === 'private_generator' ? Number((consumptionKwh * 0.65).toFixed(2)) : undefined;

      records.push({
        id: `demo_${seq}`,
        datasetId: DEMO_DATASET_META.id,
        customerId: loc.customerId,
        meterId: loc.meterId,
        providerId: loc.providerId,
        providerType: loc.providerType,
        province: loc.province,
        district: loc.district,
        neighborhood: loc.neighborhood,
        measurementDate: dateStr,
        measurementTime: timeStr,
        consumptionKwh,
        supplyHours,
        interruptionHours,
        customerCategory: loc.customerCategory,
        tariff: loc.tariff,
        temperature,
        humidity,
        season,
        weekday: WEEKDAYS_EN[dayIdx],
        isHoliday,
        householdPopulation: loc.customerCategory === 'residential' ? 5 + (pIdx % 3) : undefined,
        commercialActivity: loc.customerCategory === 'commercial' ? 'Retail & Services' : undefined,
        generatorConsumption,
        solarGeneration,
        batteryStorage: loc.providerType === 'solar' ? 12 : undefined,
        electricityAvailability: Number(((supplyHours / 24) * 100).toFixed(1)),
        providerSwitching: seq % 19 === 0,
        satisfactionScore: Number(Math.max(1, Math.min(5, loc.satisfaction + (rand() - 0.5) * 0.6)).toFixed(1)),
        ownerId: 'demo_system',
        createdAt: `${dateStr}T${timeStr}:00Z`,
      });
      seq++;
    }
  }

  return records;
}
