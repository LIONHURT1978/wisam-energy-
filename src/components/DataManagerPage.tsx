import React, { useMemo, useRef, useState } from 'react';
import { Upload, Download, Plus, Trash2, Search, AlertTriangle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { PROVIDER_LABELS, tr } from '../i18n/translations.ts';
import { IRAQ_GOVERNORATES } from '../data/iraqGeography.ts';
import {
  TEMPLATE_COLUMNS,
  downloadCsvTemplate,
  downloadXlsxTemplate,
  exportRecordsToCsv,
  parseImportFile,
} from '../utils/dataImportExport.ts';
import type { CustomerCategory, ProviderType, Season } from '../types/index.ts';

export const DataManagerPage: React.FC = () => {
  const {
    language,
    tier,
    records,
    qualityReport,
    importHistory,
    addRecord,
    deleteRecord,
    importBulkRecords,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'records' | 'manual' | 'import' | 'quality'>('records');
  const [search, setSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Manual entry form (18 required fields + optional fields)
  const [form, setForm] = useState({
    customerId: 'CUST-BG-201',
    meterId: 'MTR-BG-2001',
    providerId: 'GOV-BG-01',
    providerType: 'government' as ProviderType,
    province: 'بغداد',
    district: 'الرصافة',
    neighborhood: 'الكرادة',
    measurementDate: new Date().toISOString().slice(0, 10),
    measurementTime: '14:00',
    consumptionKwh: 32.5,
    supplyHours: 14,
    interruptionHours: 10,
    customerCategory: 'residential' as CustomerCategory,
    tariff: 35,
    temperature: 38,
    humidity: 28,
    season: 'summer' as Season,
    weekday: 'Tuesday',
    isHoliday: false,
    householdPopulation: '',
    generatorConsumption: '',
    solarGeneration: '',
    batteryStorage: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.customerId.toLowerCase().includes(q) ||
        r.meterId.toLowerCase().includes(q) ||
        r.province.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q) ||
        r.providerId.toLowerCase().includes(q)
    );
  }, [records, search]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await addRecord({
      customerId: form.customerId,
      meterId: form.meterId,
      providerId: form.providerId,
      providerType: form.providerType,
      province: form.province,
      district: form.district,
      neighborhood: form.neighborhood,
      measurementDate: form.measurementDate,
      measurementTime: form.measurementTime,
      consumptionKwh: Number(form.consumptionKwh),
      supplyHours: Number(form.supplyHours),
      interruptionHours: Number(form.interruptionHours),
      customerCategory: form.customerCategory,
      tariff: Number(form.tariff),
      temperature: Number(form.temperature),
      humidity: Number(form.humidity),
      season: form.season,
      weekday: form.weekday,
      isHoliday: form.isHoliday,
      householdPopulation: form.householdPopulation ? Number(form.householdPopulation) : undefined,
      generatorConsumption: form.generatorConsumption ? Number(form.generatorConsumption) : undefined,
      solarGeneration: form.solarGeneration ? Number(form.solarGeneration) : undefined,
      batteryStorage: form.batteryStorage ? Number(form.batteryStorage) : undefined,
    });
    setTab('records');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { records: parsed, sourceType } = await parseImportFile(file, `ds_${Date.now()}`);
      if (parsed.length === 0) {
        showToast('error', tr(language, 'الملف فارغ أو لا يحتوي على صفوف صالحة.', 'File is empty or has no valid rows.'));
        return;
      }
      await importBulkRecords(parsed, {
        name: file.name.replace(/\.(csv|xlsx|xls)$/i, ''),
        sourceType,
        fileName: file.name,
      });
      setTab('quality');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {tr(language, 'إدارة بيانات الكهرباء وجودة القياسات', 'Electricity Data & Quality Management')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {tier === 'tier1_demo'
              ? tr(language, 'المستوى التجريبي: السجلات الحالية تجريبية لاختبار التحقق والاستيراد.', 'Tier 1 Demo: Active records are sample data for workflow validation.')
              : tr(language, 'لا تُعدل القراءات الأصلية بصمت · يُحتفظ بتاريخ الاستيراد ومصدر كل سجل.', 'Original measurements are never silently modified · full import provenance is preserved.')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => exportRecordsToCsv(records)}
            disabled={records.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tr(language, 'تصدير CSV', 'Export CSV')}</span>
          </button>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {[
          { id: 'records' as const, ar: `السجلات (${records.length})`, en: `Records (${records.length})` },
          { id: 'manual' as const, ar: 'إدخال يدوي', en: 'Manual Entry' },
          { id: 'import' as const, ar: 'استيراد CSV / Excel', en: 'CSV / Excel Import' },
          { id: 'quality' as const, ar: `جودة البيانات (${qualityReport.qualityScore}%)`, en: `Data Quality (${qualityReport.qualityScore}%)` },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.id ? 'bg-white text-[#0b1e2d] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tr(language, item.ar, item.en)}
          </button>
        ))}
      </div>

      {/* TAB 1: Records Table */}
      {tab === 'records' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr(language, 'بحث بالمشترك، العداد، المحافظة...', 'Search customer, meter, province...')}
                className="w-full ps-9 pe-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <button
              onClick={() => setTab('manual')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0b1e2d] hover:bg-[#132d42] text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr(language, 'سجل جديد', 'New Record')}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 text-start font-medium">{tr(language, 'التاريخ / الوقت', 'Date / Time')}</th>
                  <th className="py-3 px-3 text-start font-medium">{tr(language, 'العداد / المشترك', 'Meter / Customer')}</th>
                  <th className="py-3 px-3 text-start font-medium">{tr(language, 'الموقع', 'Location')}</th>
                  <th className="py-3 px-3 text-start font-medium">{tr(language, 'المزود', 'Provider')}</th>
                  <th className="py-3 px-3 text-end font-medium">{tr(language, 'الاستهلاك (kWh)', 'kWh')}</th>
                  <th className="py-3 px-3 text-end font-medium">{tr(language, 'التجهيز (س)', 'Supply (h)')}</th>
                  <th className="py-3 px-3 text-end font-medium">{tr(language, 'الحرارة', 'Temp °C')}</th>
                  <th className="py-3 px-3 text-end font-medium">{tr(language, 'التعرفة', 'Tariff')}</th>
                  <th className="py-3 px-3 text-center font-medium">{tr(language, 'إجراء', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500">
                      {tr(language, 'لا توجد سجلات مطابقة.', 'No matching records found.')}
                    </td>
                  </tr>
                ) : (
                  filtered.slice(0, 60).map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        {r.measurementDate} · {r.measurementTime}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        {r.meterId} / {r.customerId}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {r.province} · {r.district}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {PROVIDER_LABELS[r.providerType][language]}
                      </td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums font-semibold text-slate-900">
                        {r.consumptionKwh}
                      </td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{r.supplyHours}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{r.temperature}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{r.tariff}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => deleteRecord(r.id)}
                          aria-label="Delete record"
                          className="p-1 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {filtered.length > 60 && (
            <div className="px-4 py-2.5 border-t border-slate-100 text-[11px] text-slate-500">
              {tr(language, `يُعرض أول 60 سجلاً من أصل ${filtered.length}. استخدم البحث أو التصدير.`, `Showing first 60 of ${filtered.length} records.`)}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Manual Data Entry */}
      {tab === 'manual' && (
        <form onSubmit={handleManualSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="text-sm font-semibold text-slate-900">
            {tr(language, 'إدخال قياس استهلاك كهرباء جديد', 'Manual Consumption Measurement Entry')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {[
              { key: 'customerId', ar: 'معرف المشترك', en: 'Customer ID' },
              { key: 'meterId', ar: 'رقم العداد', en: 'Meter ID' },
              { key: 'providerId', ar: 'معرف المزود', en: 'Provider ID' },
              { key: 'district', ar: 'القضاء', en: 'District' },
              { key: 'neighborhood', ar: 'الحي / المحلة', en: 'Neighborhood' },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-slate-600 mb-1">{tr(language, f.ar, f.en)}</label>
                <input
                  required
                  value={String((form as Record<string, unknown>)[f.key] ?? '')}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
            ))}

            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'المحافظة', 'Province')}</label>
              <select
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                {IRAQ_GOVERNORATES.map((g) => (
                  <option key={g.code} value={g.nameAr}>{language === 'ar' ? g.nameAr : g.nameEn}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'نوع المزود', 'Provider Type')}</label>
              <select
                value={form.providerType}
                onChange={(e) => setForm({ ...form, providerType: e.target.value as ProviderType })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                {(Object.keys(PROVIDER_LABELS) as ProviderType[]).map((pt) => (
                  <option key={pt} value={pt}>{PROVIDER_LABELS[pt][language]}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'فئة المشترك', 'Customer Category')}</label>
              <select
                value={form.customerCategory}
                onChange={(e) => setForm({ ...form, customerCategory: e.target.value as CustomerCategory })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="residential">{tr(language, 'سكني', 'Residential')}</option>
                <option value="commercial">{tr(language, 'تجاري', 'Commercial')}</option>
                <option value="industrial">{tr(language, 'صناعي', 'Industrial')}</option>
                <option value="agricultural">{tr(language, 'زراعي', 'Agricultural')}</option>
                <option value="government">{tr(language, 'حكومي', 'Government')}</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'تاريخ القياس', 'Measurement Date')}</label>
              <input
                type="date"
                required
                value={form.measurementDate}
                onChange={(e) => setForm({ ...form, measurementDate: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'وقت القياس', 'Measurement Time')}</label>
              <input
                type="time"
                required
                value={form.measurementTime}
                onChange={(e) => setForm({ ...form, measurementTime: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            {[
              { key: 'consumptionKwh', ar: 'الاستهلاك (kWh)', en: 'Consumption (kWh)', step: '0.1' },
              { key: 'supplyHours', ar: 'ساعات التجهيز', en: 'Supply Hours', step: '0.5' },
              { key: 'interruptionHours', ar: 'ساعات الانقطاع', en: 'Interruption Hours', step: '0.5' },
              { key: 'tariff', ar: 'التعرفة (IQD/kWh)', en: 'Tariff (IQD/kWh)', step: '1' },
              { key: 'temperature', ar: 'درجة الحرارة (°C)', en: 'Temperature (°C)', step: '0.1' },
              { key: 'humidity', ar: 'الرطوبة (%)', en: 'Humidity (%)', step: '1' },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-slate-600 mb-1">{tr(language, f.ar, f.en)}</label>
                <input
                  type="number"
                  step={f.step}
                  required
                  value={Number((form as Record<string, unknown>)[f.key] ?? 0)}
                  onChange={(e) => setForm({ ...form, [f.key]: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
            ))}

            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'الموسم', 'Season')}</label>
              <select
                value={form.season}
                onChange={(e) => setForm({ ...form, season: e.target.value as Season })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="winter">{tr(language, 'الشتاء', 'Winter')}</option>
                <option value="spring">{tr(language, 'الربيع', 'Spring')}</option>
                <option value="summer">{tr(language, 'الصيف', 'Summer')}</option>
                <option value="autumn">{tr(language, 'الخريف', 'Autumn')}</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isHoliday}
                  onChange={(e) => setForm({ ...form, isHoliday: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span className="text-slate-700">{tr(language, 'عطلة رسمية', 'Official Holiday')}</span>
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {[
              { key: 'householdPopulation', ar: 'عدد أفراد الأسرة (اختياري)', en: 'Household Size (optional)' },
              { key: 'generatorConsumption', ar: 'استهلاك المولدة kWh (اختياري)', en: 'Generator kWh (optional)' },
              { key: 'solarGeneration', ar: 'التوليد الشمسي kWh (اختياري)', en: 'Solar Generation (optional)' },
              { key: 'batteryStorage', ar: 'سعة البطارية kWh (اختياري)', en: 'Battery Storage (optional)' },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-slate-500 mb-1">{tr(language, f.ar, f.en)}</label>
                <input
                  type="number"
                  step="0.1"
                  value={String((form as Record<string, unknown>)[f.key] ?? '')}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTab('records')}
              className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
            >
              {tr(language, 'إلغاء', 'Cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-medium bg-teal-600 hover:bg-teal-500 text-white rounded-lg cursor-pointer"
            >
              {tr(language, 'حفظ القياس', 'Save Measurement')}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: CSV / Excel Import & Documented Templates */}
      {tab === 'import' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                {tr(language, 'رفع ملفات الاستهلاك (.csv أو .xlsx)', 'Upload Consumption Files (.csv or .xlsx)')}
              </h3>
              <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
                {tr(
                  language,
                  'يتم فحص الملف تلقائياً عبر محرك جودة البيانات دون تعديل أي قياس أصلي، مع توثيق اسم الملف وتاريخ الاستيراد.',
                  'Uploaded files are validated automatically by the Data Quality Engine without mutating original readings.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#0b1e2d] hover:bg-[#132d42] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{tr(language, 'اختيار ملف واستيراد', 'Select File & Import')}</span>
              </button>
              <button
                onClick={downloadCsvTemplate}
                className="flex items-center gap-1.5 px-3.5 py-2.5 border border-slate-200 hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tr(language, 'قالب CSV', 'CSV Template')}</span>
              </button>
              <button
                onClick={downloadXlsxTemplate}
                className="flex items-center gap-1.5 px-3.5 py-2.5 border border-slate-200 hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{tr(language, 'قالب Excel', 'Excel Template')}</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-xs font-semibold text-slate-900">
              {tr(language, 'دليل أعمدة الاستيراد الموثق', 'Documented Import Column Schema')}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 text-start font-medium">{tr(language, 'اسم العمود', 'Column')}</th>
                    <th className="py-2.5 px-3 text-start font-medium">{tr(language, 'الوصف', 'Description')}</th>
                    <th className="py-2.5 px-3 text-start font-medium">{tr(language, 'الوحدة / القيم', 'Unit / Allowed')}</th>
                    <th className="py-2.5 px-3 text-start font-medium">{tr(language, 'مثال', 'Example')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {TEMPLATE_COLUMNS.map((c) => (
                    <tr key={c.key}>
                      <td className="py-2 px-3 font-mono text-teal-800">{c.key}</td>
                      <td className="py-2 px-3">{tr(language, c.descAr, c.descEn)}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">{c.unit}</td>
                      <td className="py-2 px-3 font-mono text-slate-700">{c.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Import History */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-xs font-semibold text-slate-900">
              {tr(language, 'سجل عمليات الاستيراد ومصدر البيانات', 'Import Provenance History')}
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {importHistory.map((h) => (
                <div key={h.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-slate-900 font-mono">{h.fileName}</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-600">{h.totalRows} {tr(language, 'صف', 'rows')}</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-600">{tr(language, 'الجودة:', 'Quality:')} {h.qualityScore}%</span>
                  </div>
                  <div className="text-slate-500 font-mono">{h.timestamp.slice(0, 16).replace('T', ' ')}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Data Quality Engine */}
      {tab === 'quality' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: tr(language, 'درجة الجودة', 'Quality Score'), val: `${qualityReport.qualityScore}%` },
              { label: tr(language, 'قيم مفقودة', 'Missing'), val: qualityReport.missingCount },
              { label: tr(language, 'مكررة', 'Duplicates'), val: qualityReport.duplicateCount },
              { label: tr(language, 'توقيت خاطئ', 'Bad Timestamp'), val: qualityReport.invalidTimestampCount },
              { label: tr(language, 'سالبة', 'Negative'), val: qualityReport.negativeCount },
              { label: tr(language, 'قيم شاذة', 'Outliers (IQR)'), val: qualityReport.outlierCount },
              { label: tr(language, 'فواصل غير منتظمة', 'Irregular Gaps'), val: qualityReport.irregularIntervalCount },
            ].map((s, idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-[11px] text-slate-500 mb-1">{s.label}</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">{s.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">
                {tr(language, 'تقرير الفحص التفصيلي (دون تعديل تلقائي على القياسات)', 'Detailed Validation Report (Read-Only Non-Destructive)')}
              </span>
              <span className="text-slate-500 tabular-nums">
                {qualityReport.validRecords} / {qualityReport.totalRecords} {tr(language, 'سجل سليم', 'clean')}
              </span>
            </div>
            {qualityReport.issues.length === 0 ? (
              <div className="p-8 text-center text-sm text-emerald-700 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{tr(language, 'لم تُرصد مشاكل جودة في السجلات الحالية.', 'No data quality issues detected.')}</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {qualityReport.issues.map((iss) => (
                  <div key={iss.id} className="px-5 py-3 flex items-start gap-3">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${iss.severity === 'error' ? 'text-red-600' : 'text-amber-600'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-slate-900">{tr(language, iss.messageAr, iss.messageEn)}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {iss.recordId} · {iss.field} · raw={iss.rawValue}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
