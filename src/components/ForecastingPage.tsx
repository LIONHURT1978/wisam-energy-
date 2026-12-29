import React, { useMemo, useState } from 'react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { AlertCircle, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ALGORITHM_LABELS, tr } from '../i18n/translations.ts';
import type { ForecastHorizon, ForecastTargetScope } from '../types/index.ts';

const HORIZONS: { id: ForecastHorizon; ar: string; en: string }[] = [
  { id: '24h', ar: '24 ساعة', en: '24 Hours' },
  { id: '48h', ar: '48 ساعة', en: '48 Hours' },
  { id: '7d', ar: '7 أيام', en: '7 Days' },
  { id: '30d', ar: '30 يوماً', en: '30 Days' },
  { id: '3m', ar: '3 أشهر', en: '3 Months' },
  { id: '6m', ar: '6 أشهر', en: '6 Months' },
  { id: '12m', ar: '12 شهراً', en: '12 Months' },
];

export const ForecastingPage: React.FC = () => {
  const { language, records, models, selectedModelId, setSelectedModelId, bestModel, forecast, runForecast } = useApp();

  const [horizon, setHorizon] = useState<ForecastHorizon>('7d');
  const [scope, setScope] = useState<ForecastTargetScope>('all');
  const [targetValue, setTargetValue] = useState('');

  const targetOptions = useMemo(() => {
    if (scope === 'province') return [...new Set(records.map((r) => r.province))];
    if (scope === 'district') return [...new Set(records.map((r) => r.district))];
    if (scope === 'neighborhood') return [...new Set(records.map((r) => r.neighborhood))];
    if (scope === 'customer') return [...new Set(records.map((r) => r.customerId))];
    if (scope === 'meter') return [...new Set(records.map((r) => r.meterId))];
    return [];
  }, [records, scope]);

  const handleGenerate = () => {
    runForecast(horizon, scope, scope === 'all' ? '' : targetValue || targetOptions[0] || '', selectedModelId);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          {tr(language, 'محرك التنبؤ بالطلب على الكهرباء', 'Electricity Demand Forecasting Engine')}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {tr(
            language,
            'توقعات متعددة الآفاق (24 ساعة إلى 12 شهراً) باستخدام نماذج مدربة فعلياً مع فترات ثقة 95%.',
            'Multi-horizon recursive forecasting (24h to 12m) powered by trained models with expanding 95% prediction intervals.'
          )}
        </p>
      </div>

      {/* Controls Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {HORIZONS.map((h) => (
            <button
              key={h.id}
              onClick={() => setHorizon(h.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                horizon === h.id ? 'bg-[#0b1e2d] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tr(language, h.ar, h.en)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'نطاق التنبؤ', 'Target Scope')}</label>
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as ForecastTargetScope);
                setTargetValue('');
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="all">{tr(language, 'كامل مجموعة البيانات', 'Entire Dataset')}</option>
              <option value="province">{tr(language, 'محافظة', 'Province')}</option>
              <option value="district">{tr(language, 'قضاء', 'District')}</option>
              <option value="neighborhood">{tr(language, 'حي / محلة', 'Neighborhood')}</option>
              <option value="customer">{tr(language, 'مشترك محدد', 'Individual Customer')}</option>
              <option value="meter">{tr(language, 'عداد محدد', 'Specific Meter')}</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'القيمة المستهدفة', 'Target Value')}</label>
            <select
              value={targetValue}
              disabled={scope === 'all'}
              onChange={(e) => setTargetValue(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg disabled:opacity-50"
            >
              {scope === 'all' ? (
                <option value="">{tr(language, 'الكل', 'All')}</option>
              ) : (
                targetOptions.map((o) => <option key={o} value={o}>{o}</option>)
              )}
            </select>
          </div>

          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'الخوارزمية المعتمدة', 'Selected Model')}</label>
            <select
              value={selectedModelId || bestModel?.id || ''}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            >
              {models.length === 0 ? (
                <option value="">{tr(language, 'درّب نموذجاً أولاً', 'Train a model first')}</option>
              ) : (
                models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {ALGORITHM_LABELS[m.algorithm][language]} (RMSE {m.metrics.rmse})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={handleGenerate}
              disabled={models.length === 0 || records.length === 0}
              className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <TrendingUp className="w-4 h-4" />
              <span>{tr(language, 'توليد التنبؤ', 'Generate Forecast')}</span>
            </button>
          </div>
        </div>
      </section>

      {forecast ? (
        <>
          {/* Summary KPIs */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: tr(language, 'إجمالي الطلب المتوقع', 'Total Forecasted Demand'), val: `${forecast.totalExpectedKwh.toLocaleString()} kWh` },
              { label: tr(language, 'الذروة المتوقعة', 'Expected Peak'), val: `${forecast.peakDemandKwh} kWh` },
              { label: tr(language, 'أدنى طلب متوقع', 'Expected Minimum'), val: `${forecast.minDemandKwh} kWh` },
              { label: tr(language, 'متوسط الطلب', 'Average Expected'), val: `${forecast.avgDemandKwh} kWh` },
            ].map((k, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 mb-1">{k.label}</div>
                <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums">{k.val}</div>
              </div>
            ))}
          </section>

          {/* Scientific Uncertainty & Insufficient Data Warning */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div className="space-y-1">
              <p>{tr(language, forecast.uncertaintyNoteAr, forecast.uncertaintyNoteEn)}</p>
              {forecast.insufficientDataWarning && (
                <p className="font-semibold">
                  {tr(
                    language,
                    'تحذير: عدد السجلات التاريخية للنطاق المحدد قليل (< 15)، لذا قد تنخفض موثوقية التوقع.',
                    'Warning: Insufficient historical observations (< 15) for this scope; treat predictions cautiously.'
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Forecast Chart with Confidence Band */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {tr(language, 'منحنى التنبؤ ونطاق الثقة (95%)', 'Forecast Curve & 95% Prediction Interval')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  {ALGORITHM_LABELS[forecast.algorithm][language]} · {forecast.horizon} · {forecast.targetValue} · R²={forecast.metrics.r2} · {forecast.createdAt.slice(0, 10)}
                </p>
              </div>
            </div>

            <div className="h-[340px]" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecast.points}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="upper" name="Upper 95%" stroke="none" fill="#0d9488" fillOpacity={0.14} />
                  <Area type="monotone" dataKey="lower" name="Lower 95%" stroke="none" fill="#ffffff" fillOpacity={0.9} />
                  <Line type="monotone" dataKey="historicalRef" name="Historical Avg" stroke="#94a3b8" strokeDasharray="5 5" dot={false} />
                  <Line type="monotone" dataKey="predicted" name="Forecast (kWh)" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 2 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          {tr(
            language,
            'اختر الأفق الزمني والنموذج ثم اضغط "توليد التنبؤ" لعرض النتائج وفترات الثقة.',
            'Select a horizon and trained model, then click "Generate Forecast" to compute predictions and intervals.'
          )}
        </section>
      )}
    </div>
  );
};
