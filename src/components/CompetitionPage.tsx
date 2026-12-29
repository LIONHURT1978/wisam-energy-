import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Info } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { PROVIDER_LABELS, tr } from '../i18n/translations.ts';
import { analyzeProviders, computePearsonCorrelation } from '../utils/analyticsEngine.ts';

const SOLAR_IMAGE = '/src/assets/images/iraq_solar_array_1798571811207.jpg';

export const CompetitionPage: React.FC = () => {
  const { language, records, tier } = useApp();

  const summary = useMemo(() => analyzeProviders(records), [records]);

  const corrTariff = useMemo(
    () =>
      computePearsonCorrelation(
        records.map((r) => r.tariff),
        records.map((r) => r.consumptionKwh)
      ),
    [records]
  );

  const corrSupply = useMemo(
    () =>
      computePearsonCorrelation(
        records.map((r) => r.supplyHours),
        records.map((r) => r.consumptionKwh)
      ),
    [records]
  );

  const corrTemp = useMemo(
    () =>
      computePearsonCorrelation(
        records.map((r) => r.temperature),
        records.map((r) => r.consumptionKwh)
      ),
    [records]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              {tr(language, 'ذكاء منافسة مزودي الطاقة في العراق', 'Energy Provider Competition Intelligence')}
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              {tr(
                language,
                'تحليل مقارن بين الشبكة الوطنية الحكومية، المولدات الأهلية، شركات الكهرباء الخاصة، الطاقة الشمسية، والمصادر البديلة.',
                'Comparative analytics across Government Grid, Private Neighborhood Generators, Private Electricity Companies, Solar Providers, and Alternative Energy.'
              )}
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-600">
            <Info className="w-4 h-4 shrink-0 text-teal-700 mt-0.5" />
            <p>
              {tr(
                language,
                'منهجية علمية: تُميّز المنصة صراحةً بين الارتباط الإحصائي (Correlation) والسببية (Causation). لا يُدّعى أن المنافسة تسبب تغيراً في الطلب دون تصميم بحثي تجريبي محكم.',
                'Scientific rigor: Statistical correlation does not imply causation. Competition effects are reported as observed associations unless supported by controlled causal evidence.'
              )}
            </p>
          </div>
        </div>

        <div className="relative rounded-xl overflow-hidden bg-slate-900 min-h-[160px]">
          <img
            src={SOLAR_IMAGE}
            alt={tr(language, 'محطة طاقة شمسية ومركز تحكم حديث في العراق', 'Utility-scale solar array beside Iraqi energy control center')}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06131d]/85 via-transparent to-transparent flex items-end p-4">
            <span className="text-xs text-white font-medium">
              {tier === 'tier1_demo'
                ? tr(language, 'مقارنة مستندة إلى بيانات تجريبية (Tier 1)', 'Based on Tier 1 Trial Dataset')
                : tr(language, 'مقارنة مستندة إلى بيانات فعلية مسجلة', 'Based on Uploaded Actual Records')}
            </span>
          </div>
        </div>
      </div>

      {summary.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          {tr(language, 'لا توجد سجلات متوفرة لمقارنة المزودين في هذا المستوى.', 'No provider records available in this operating tier.')}
        </div>
      ) : (
        <>
          {/* Pearson Correlations */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: tr(language, 'الارتباط: التعرفة ↔ الاستهلاك', 'Correlation: Tariff ↔ kWh'), data: corrTariff },
              { label: tr(language, 'الارتباط: ساعات التجهيز ↔ الاستهلاك', 'Correlation: Supply Hours ↔ kWh'), data: corrSupply },
              { label: tr(language, 'الارتباط: الحرارة ↔ الاستهلاك', 'Correlation: Temperature ↔ kWh'), data: corrTemp },
            ].map((item, idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500 mb-1">{item.label}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  r = {item.data.r}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {tr(language, item.data.strengthAr, item.data.strengthEn)} · n={item.data.n}
                </div>
              </div>
            ))}
          </section>

          {/* Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">
                {tr(language, 'مقارنة ساعات التجهيز والتعرفة (IQD/kWh)', 'Supply Hours vs Average Tariff (IQD/kWh)')}
              </h3>
              <div className="h-[270px]" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={summary.map((s) => ({
                      name: PROVIDER_LABELS[s.providerType][language].split(' ')[0],
                      supply: s.avgSupplyHours,
                      interruption: s.avgInterruptionHours,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="supply" name="Supply (h)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="interruption" name="Interruption (h)" fill="#d97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                {tr(language, 'الحصة السوقية (حسب المشتركين المسجلين)', 'Market Share (Registered Sample Customers)')}
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                {tr(language, 'تُحسب فقط من عدد المشتركين المتوفر فعلياً في قاعدة البيانات.', 'Calculated strictly from registered customers present in loaded records.')}
              </p>
              <div className="h-[245px]" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.map((s) => ({
                        name: PROVIDER_LABELS[s.providerType][language],
                        value: s.customerCount,
                        color: PROVIDER_LABELS[s.providerType].color,
                      }))}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {summary.map((s, idx) => (
                        <Cell key={idx} fill={PROVIDER_LABELS[s.providerType].color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Detailed Provider Matrix */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-xs font-semibold text-slate-900">
              {tr(language, 'مصفوفة مؤشرات الأداء التنافسية للمزودين', 'Provider Competitive Performance Matrix')}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3 text-start font-medium">{tr(language, 'فئة المزود', 'Provider Type')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'المشتركون', 'Customers')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'الحصة %', 'Share %')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'التعرفة', 'Avg Tariff')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'التجهيز (س)', 'Supply (h)')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'التوافر %', 'Avail %')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'متوسط kWh', 'Avg kWh')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'التبديل %', 'Switch %')}</th>
                    <th className="py-3 px-3 text-end font-medium">{tr(language, 'الرضا (1-5)', 'Satisfaction')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.map((s) => (
                    <tr key={s.providerType} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {PROVIDER_LABELS[s.providerType][language]}
                      </td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{s.customerCount}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{s.marketSharePct}%</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{s.avgTariff}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{s.avgSupplyHours}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{s.availabilityPct}%</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums font-semibold">{s.avgConsumptionKwh}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{s.switchingRatePct}%</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{s.avgSatisfaction ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
