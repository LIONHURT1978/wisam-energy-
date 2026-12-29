import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { ArrowLeft, ArrowRight, Database, BrainCircuit, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ALGORITHM_LABELS, PROVIDER_LABELS, tr, type NavSectionId } from '../i18n/translations.ts';
import { analyzeProviders } from '../utils/analyticsEngine.ts';
import type { CustomerCategory, ProviderType } from '../types/index.ts';

const HERO_IMAGE = '/src/assets/images/iraq_grid_dusk_1798571811385.jpg';

export const OverviewPage: React.FC<{ onNavigate: (id: NavSectionId) => void }> = ({ onNavigate }) => {
  const {
    language,
    tier,
    setTier,
    records,
    datasets,
    models,
    bestModel,
    selectedModelId,
    setSelectedModelId,
    forecast,
    qualityReport,
  } = useApp();

  const [provinceFilter, setProvinceFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState<'all' | ProviderType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CustomerCategory>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const provinces = useMemo(() => [...new Set(records.map((r) => r.province))], [records]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (provinceFilter !== 'all' && r.province !== provinceFilter) return false;
      if (providerFilter !== 'all' && r.providerType !== providerFilter) return false;
      if (categoryFilter !== 'all' && r.customerCategory !== categoryFilter) return false;
      if (dateFrom && r.measurementDate < dateFrom) return false;
      if (dateTo && r.measurementDate > dateTo) return false;
      return true;
    });
  }, [records, provinceFilter, providerFilter, categoryFilter, dateFrom, dateTo]);

  const kpis = useMemo(() => {
    const customers = new Set(filtered.map((r) => r.customerId)).size;
    const meters = new Set(filtered.map((r) => r.meterId)).size;
    const totalKwh = filtered.reduce((s, r) => s + r.consumptionKwh, 0);
    const days = new Set(filtered.map((r) => r.measurementDate)).size || 1;
    const avgDaily = totalKwh / days;
    const avgRecord = filtered.length > 0 ? totalKwh / filtered.length : 0;
    const peak = filtered.length > 0 ? Math.max(...filtered.map((r) => r.consumptionKwh)) : 0;
    const estMonthly = avgDaily * 30;
    return { customers, meters, totalKwh, avgDaily, avgRecord, peak, estMonthly };
  }, [filtered]);

  const dailySeries = useMemo(() => {
    const map = new Map<string, { date: string; total: number; avgTemp: number; count: number }>();
    for (const r of filtered) {
      const curr = map.get(r.measurementDate) ?? { date: r.measurementDate, total: 0, avgTemp: 0, count: 0 };
      curr.total += r.consumptionKwh;
      curr.avgTemp += r.temperature;
      curr.count++;
      map.set(r.measurementDate, curr);
    }
    return [...map.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        date: d.date.slice(5),
        consumption: Number(d.total.toFixed(1)),
        temp: Number((d.avgTemp / d.count).toFixed(1)),
      }));
  }, [filtered]);

  const providerSummary = useMemo(() => analyzeProviders(filtered), [filtered]);
  const activeModel = models.find((m) => m.id === selectedModelId) ?? bestModel;
  const ArrowIcon = language === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6">
      {/* Hero Banner — Grounded Iraqi Power Grid Photography */}
      <section className="relative rounded-xl overflow-hidden bg-[#0b1e2d] min-h-[190px] flex items-end">
        <img
          src={HERO_IMAGE}
          alt={tr(language, 'شبكة نقل الكهرباء الوطنية في العراق عند الغروب', 'Iraqi high-voltage electrical grid at dusk')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06131d]/95 via-[#0b1e2d]/65 to-[#0b1e2d]/25" />
        <div className="relative z-10 w-full p-6 lg:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs text-teal-300 font-medium mb-1.5">
              {tier === 'tier1_demo'
                ? tr(language, 'المستوى الأول · تشغيل تجريبي كامل للتحقق من المنصة', 'Tier 1 · Full Trial Operation')
                : tier === 'tier2_research'
                ? tr(language, 'المستوى الثاني · المختبر البحثي ببيانات فعلية', 'Tier 2 · Real-Data Scientific Research')
                : tr(language, 'المستوى الثالث · التشغيل المؤسسي لمزودي الطاقة', 'Tier 3 · Enterprise Provider Operations')}
            </p>
            <h2 className="text-2xl lg:text-3xl font-semibold text-white tracking-tight text-balance">
              {tr(language, 'WISAM ENERGY AI — ذكاء الطاقة في العراق', 'WISAM ENERGY AI — Iraqi Energy Intelligence')}
            </h2>
            <p className="text-sm text-slate-200 mt-1.5">
              {tr(
                language,
                'نتنبأ باستهلاك الطاقة غداً بذكاء اليوم · تحليل زمني لخوارزميات Random Forest و XGBoost و Linear Regression.',
                "Predicting Tomorrow's Energy Demand with AI · Chronological forecasting across Random Forest, XGBoost, and Linear Regression."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => onNavigate('forecast')}
              className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <span>{tr(language, 'تشغيل التنبؤ بالطلب', 'Run Demand Forecast')}</span>
              <ArrowIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('data')}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {tr(language, 'إدارة واستيراد البيانات', 'Import Data')}
            </button>
          </div>
        </div>
      </section>

      {/* 3 Operating Tiers Quick Guide */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            id: 'tier1_demo' as const,
            num: '01',
            title: tr(language, 'التشغيل التجريبي', 'Trial Verification'),
            desc: tr(
              language,
              'بيانات تجريبية موثّقة لاختبار النماذج والتنبؤ والخرائط والتقارير فوراً.',
              'Labeled sample dataset to verify ML pipelines, maps, and exports immediately.'
            ),
            icon: Database,
          },
          {
            id: 'tier2_research' as const,
            num: '02',
            title: tr(language, 'التشغيل البحثي', 'Research Mode'),
            desc: tr(
              language,
              'بيانات فعلية مع حفظ التجارب ومؤشرات الدقة وتوليد التقارير العلمية.',
              'Real uploaded datasets with persisted experiment runs and scientific reports.'
            ),
            icon: BrainCircuit,
          },
          {
            id: 'tier3_enterprise' as const,
            num: '03',
            title: tr(language, 'التشغيل المؤسسي', 'Enterprise Providers'),
            desc: tr(
              language,
              'صلاحيات مستقلة للمزودين، عزل بيانات المؤسسات، وتنبؤات دورية.',
              'Multi-provider RBAC isolation, scheduled forecasts, and executive reports.'
            ),
            icon: TrendingUp,
          },
        ].map((item) => {
          const active = tier === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTier(item.id)}
              className={`text-start p-5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0b1e2d] border-[#0b1e2d] text-white'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-2">
                <span className={`font-mono ${active ? 'text-teal-300' : 'text-slate-400'}`}>{item.num}</span>
                {active && (
                  <span className="text-teal-300 font-medium">{tr(language, 'المستوى النشط', 'Active Tier')}</span>
                )}
              </div>
              <div className="text-sm font-semibold mb-1">{item.title}</div>
              <p className={`text-xs leading-relaxed ${active ? 'text-slate-300' : 'text-slate-600'}`}>{item.desc}</p>
            </button>
          );
        })}
      </section>

      {/* Interactive Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{tr(language, 'المحافظة', 'Province')}</label>
          <select
            value={provinceFilter}
            onChange={(e) => setProvinceFilter(e.target.value)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          >
            <option value="all">{tr(language, 'جميع المحافظات', 'All Provinces')}</option>
            {provinces.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{tr(language, 'مزود الطاقة', 'Provider')}</label>
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value as 'all' | ProviderType)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          >
            <option value="all">{tr(language, 'جميع المزودين', 'All Providers')}</option>
            {(Object.keys(PROVIDER_LABELS) as ProviderType[]).map((pt) => (
              <option key={pt} value={pt}>{PROVIDER_LABELS[pt][language]}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{tr(language, 'فئة المشترك', 'Customer Type')}</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CustomerCategory)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          >
            <option value="all">{tr(language, 'جميع الفئات', 'All Categories')}</option>
            <option value="residential">{tr(language, 'سكني', 'Residential')}</option>
            <option value="commercial">{tr(language, 'تجاري', 'Commercial')}</option>
            <option value="industrial">{tr(language, 'صناعي', 'Industrial')}</option>
            <option value="agricultural">{tr(language, 'زراعي', 'Agricultural')}</option>
            <option value="government">{tr(language, 'حكومي', 'Government')}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{tr(language, 'من تاريخ', 'From Date')}</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 font-mono"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{tr(language, 'إلى تاريخ', 'To Date')}</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 font-mono"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-500 mb-1">{tr(language, 'النموذج المعتمد', 'Forecasting Model')}</label>
          <select
            value={selectedModelId}
            onChange={(e) => setSelectedModelId(e.target.value)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          >
            {models.length === 0 ? (
              <option value="">{tr(language, 'لا توجد نماذج مدربة', 'No trained models')}</option>
            ) : (
              models.map((m) => (
                <option key={m.id} value={m.id}>
                  {ALGORITHM_LABELS[m.algorithm][language]} (R²={m.metrics.r2})
                </option>
              ))
            )}
          </select>
        </div>
      </section>

      {/* Empty State for Tier 2 / Tier 3 when no real records yet */}
      {records.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900 mb-2">
            {tr(
              language,
              'لا توجد بيانات فعلية مسجلة في هذا المستوى بعد',
              'No real datasets recorded in this operating tier yet'
            )}
          </h3>
          <p className="text-sm text-slate-600 max-w-xl mx-auto mb-5">
            {tr(
              language,
              'التزاماً بالمصداقية العلمية، لا تُعرض بيانات تجريبية في المستويين البحثي أو المؤسسي. ابدأ بإدخال البيانات يدوياً أو استيراد ملف CSV / Excel.',
              'For scientific integrity, demo records are strictly excluded from Research and Enterprise tiers. Add records manually or import a CSV / XLSX file to begin.'
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => onNavigate('data')}
              className="px-5 py-2.5 bg-[#0b1e2d] hover:bg-[#132d42] text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {tr(language, 'إدخال أو استيراد بيانات فعلية', 'Add or Import Real Data')}
            </button>
            <button
              onClick={() => setTier('tier1_demo')}
              className="px-5 py-2.5 border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {tr(language, 'العودة للمستوى التجريبي', 'Switch to Trial Mode')}
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* KPI Grid — Strict Single-Elevation & Tabular Numerals */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: tr(language, 'المشتركون / العدادات', 'Customers / Meters'),
                value: `${kpis.customers} / ${kpis.meters}`,
                sub: `${filtered.length} ${tr(language, 'قراءة', 'readings')}`,
              },
              {
                label: tr(language, 'إجمالي الاستهلاك (kWh)', 'Total Consumption (kWh)'),
                value: kpis.totalKwh.toLocaleString(undefined, { maximumFractionDigits: 1 }),
                sub: `${tr(language, 'المعدل اليومي:', 'Daily avg:')} ${kpis.avgDaily.toFixed(1)} kWh`,
              },
              {
                label: tr(language, 'ذروة الاستهلاك / تقدير شهري', 'Peak / Est. Monthly'),
                value: `${kpis.peak.toFixed(1)} kWh`,
                sub: `${tr(language, 'شهرياً:', 'Monthly:')} ${kpis.estMonthly.toFixed(0)} kWh`,
              },
              {
                label: tr(language, 'جودة البيانات / مجموعات', 'Data Quality / Datasets'),
                value: `${qualityReport.qualityScore}%`,
                sub: `${datasets.length} ${tr(language, 'مجموعة بيانات', 'dataset(s)')}`,
              },
              {
                label: tr(language, 'متوسط القراءة الواحدة', 'Avg Reading'),
                value: `${kpis.avgRecord.toFixed(2)} kWh`,
                sub: `${provinces.length} ${tr(language, 'محافظات', 'province(s)')}`,
              },
              {
                label: tr(language, 'الطلب المتوقع (الإجمالي)', 'Forecasted Demand'),
                value: forecast ? `${forecast.totalExpectedKwh.toLocaleString()} kWh` : '—',
                sub: forecast ? `${forecast.horizon} · ${tr(language, 'ذروة:', 'Peak:')} ${forecast.peakDemandKwh}` : tr(language, 'شغّل التنبؤ', 'Run forecast'),
              },
              {
                label: tr(language, 'أفضل نموذج مدرب', 'Best Model'),
                value: activeModel ? activeModel.algorithm.replace('_', ' ') : '—',
                sub: `${models.length} ${tr(language, 'نماذج مدربة', 'trained model(s)')}`,
              },
              {
                label: tr(language, 'دقة النموذج (R² / RMSE)', 'Model Accuracy (R² / RMSE)'),
                value: activeModel ? `R² ${activeModel.metrics.r2}` : '—',
                sub: activeModel ? `RMSE ${activeModel.metrics.rmse} · MAPE ${activeModel.metrics.mape}%` : '—',
              },
            ].map((kpi, idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 mb-1.5">{kpi.label}</div>
                <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums truncate">
                  {kpi.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-1 tabular-nums truncate">{kpi.sub}</div>
              </div>
            ))}
          </section>

          {/* Charts Row */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {tr(language, 'منحنى الاستهلاك اليومي (kWh)', 'Daily Electricity Consumption Trend (kWh)')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tr(language, 'مشتق مباشرة من السجلات المفلترة في المستوى النشط', 'Computed directly from filtered active-tier records')}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('ml')}
                  className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                >
                  {tr(language, 'مقارنة النماذج', 'Compare Models')}
                </button>
              </div>
              <div className="h-[280px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries}>
                    <defs>
                      <linearGradient id="kwhGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="consumption"
                      name="kWh"
                      stroke="#0d9488"
                      strokeWidth={2}
                      fill="url(#kwhGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {tr(language, 'مؤشرات المزودين', 'Provider Comparison')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tr(language, 'متوسط الاستهلاك وساعات التجهيز', 'Total kWh by provider type')}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('competition')}
                  className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                >
                  {tr(language, 'التفاصيل', 'Details')}
                </button>
              </div>
              <div className="h-[220px] w-full flex-1" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={providerSummary.map((p) => ({
                      name: PROVIDER_LABELS[p.providerType][language].split(' ')[0],
                      kwh: p.totalConsumptionKwh,
                      supply: p.avgSupplyHours,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Bar dataKey="kwh" name="kWh" fill="#0b1e2d" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex justify-between tabular-nums">
                <span>{tr(language, 'عدد فئات المزودين:', 'Active provider types:')} {providerSummary.length}</span>
                <span>{tr(language, 'البيانات المتوفرة فعلياً فقط', 'Actual loaded records only')}</span>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
