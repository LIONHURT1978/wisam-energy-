import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useApp } from '../context/AppContext.tsx';
import { IRAQ_GOVERNORATES, IRAQ_OUTLINE_PATH } from '../data/iraqGeography.ts';
import { tr } from '../i18n/translations.ts';

export const IraqMapPage: React.FC = () => {
  const { language, records } = useApp();
  const [selectedCode, setSelectedCode] = useState<string>('BG');
  const [metric, setMetric] = useState<'total' | 'avg' | 'peak'>('total');

  const provinceStats = useMemo(() => {
    const map = new Map<string, { count: number; total: number; peak: number; supplySum: number; districts: Set<string> }>();
    for (const r of records) {
      const curr = map.get(r.province) ?? { count: 0, total: 0, peak: 0, supplySum: 0, districts: new Set() };
      curr.count++;
      curr.total += r.consumptionKwh;
      if (r.consumptionKwh > curr.peak) curr.peak = r.consumptionKwh;
      curr.supplySum += r.supplyHours;
      if (r.district) curr.districts.add(r.district);
      map.set(r.province, curr);
    }
    return map;
  }, [records]);

  const maxVal = useMemo(() => {
    let m = 1;
    for (const st of provinceStats.values()) {
      const v = metric === 'total' ? st.total : metric === 'avg' ? st.total / Math.max(1, st.count) : st.peak;
      if (v > m) m = v;
    }
    return m;
  }, [provinceStats, metric]);

  const selectedGov = IRAQ_GOVERNORATES.find((g) => g.code === selectedCode) ?? IRAQ_GOVERNORATES[0];
  const selectedStat = provinceStats.get(selectedGov.nameAr) ?? provinceStats.get(selectedGov.nameEn);

  const chartData = useMemo(() => {
    return IRAQ_GOVERNORATES.map((g) => {
      const st = provinceStats.get(g.nameAr) ?? provinceStats.get(g.nameEn);
      if (!st) return null;
      return {
        name: language === 'ar' ? g.nameAr : g.nameEn,
        value:
          metric === 'total'
            ? Number(st.total.toFixed(1))
            : metric === 'avg'
            ? Number((st.total / st.count).toFixed(2))
            : Number(st.peak.toFixed(1)),
      };
    }).filter((x): x is { name: string; value: number } => x !== null);
  }, [provinceStats, metric, language]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {tr(language, 'التحليل الجغرافي لمحافظات العراق', 'Iraqi Geographic Energy Analytics')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              language,
              'خريطة تفاعلية لجميع المحافظات العراقية الثماني عشرة · لا تُعرض أرقام استهلاك مختلقة للمحافظات بدون سجلات.',
              'Interactive map covering all 18 Iraqi governorates · provinces without records display empty state rather than fabricated figures.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg text-xs">
          {[
            { id: 'total' as const, ar: 'الإجمالي', en: 'Total kWh' },
            { id: 'avg' as const, ar: 'المتوسط', en: 'Average' },
            { id: 'peak' as const, ar: 'الذروة', en: 'Peak' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMetric(m.id)}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                metric === m.id ? 'bg-white text-[#0b1e2d] shadow-sm' : 'text-slate-600'
              }`}
            >
              {tr(language, m.ar, m.en)}
            </button>
          ))}
        </div>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Interactive Iraq SVG Map */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
            <span>{tr(language, 'انقر على أي محافظة لعرض الأقضية ومؤشرات الطلب', 'Click any governorate node to inspect district details')}</span>
            <span className="font-mono">18 Governorates</span>
          </div>

          <div className="w-full flex items-center justify-center bg-slate-50/70 rounded-lg border border-slate-100 p-2">
            <svg viewBox="0 0 600 520" className="w-full max-w-[540px] h-auto select-none" role="img" aria-label="Iraq governorates energy heatmap">
              <path
                d={IRAQ_OUTLINE_PATH}
                fill="#e2e8f0"
                fillOpacity="0.65"
                stroke="#94a3b8"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {IRAQ_GOVERNORATES.map((g) => {
                const st = provinceStats.get(g.nameAr) ?? provinceStats.get(g.nameEn);
                const val = st
                  ? metric === 'total'
                    ? st.total
                    : metric === 'avg'
                    ? st.total / st.count
                    : st.peak
                  : 0;
                const intensity = st ? val / maxVal : 0;
                const radius = st ? 10 + intensity * 18 : 6;
                const isSelected = g.code === selectedCode;
                const fill = !st
                  ? '#94a3b8'
                  : intensity > 0.7
                  ? '#dc2626'
                  : intensity > 0.4
                  ? '#d97706'
                  : '#0d9488';

                return (
                  <g
                    key={g.code}
                    className="cursor-pointer transition-transform"
                    onClick={() => setSelectedCode(g.code)}
                  >
                    <circle
                      cx={g.svgX}
                      cy={g.svgY}
                      r={radius}
                      fill={fill}
                      fillOpacity={st ? 0.75 : 0.45}
                      stroke={isSelected ? '#0b1e2d' : '#ffffff'}
                      strokeWidth={isSelected ? 3 : 1.5}
                    />
                    <text
                      x={g.svgX}
                      y={g.svgY - radius - 5}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={isSelected ? '700' : '500'}
                      fill="#0f172a"
                    >
                      {language === 'ar' ? g.nameAr : g.nameEn}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600">
            <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-teal-600 me-1" />{tr(language, 'منخفض / معتدل', 'Low / Moderate')}</span>
            <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-600 me-1" />{tr(language, 'مرتفع', 'High')}</span>
            <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-red-600 me-1" />{tr(language, 'ذروة عالية', 'Peak Load')}</span>
            <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-slate-400 me-1" />{tr(language, 'لا توجد سجلات', 'No Records')}</span>
          </div>
        </div>

        {/* Selected Governorate Inspector */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="text-xs text-slate-500 font-mono mb-1">
              {selectedGov.code} · {selectedGov.lat.toFixed(3)}°N, {selectedGov.lon.toFixed(3)}°E
            </div>
            <h3 className="text-lg font-semibold text-slate-900">
              {language === 'ar' ? selectedGov.nameAr : selectedGov.nameEn}
            </h3>

            {selectedStat ? (
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">{tr(language, 'عدد القراءات', 'Readings')}</span>
                  <span className="font-mono font-semibold tabular-nums">{selectedStat.count}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">{tr(language, 'إجمالي الاستهلاك', 'Total kWh')}</span>
                  <span className="font-mono font-semibold tabular-nums">{selectedStat.total.toFixed(1)} kWh</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">{tr(language, 'متوسط الاستهلاك', 'Average kWh')}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {(selectedStat.total / selectedStat.count).toFixed(2)} kWh
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">{tr(language, 'الذروة المسجلة', 'Peak Recorded')}</span>
                  <span className="font-mono font-semibold tabular-nums text-amber-700">{selectedStat.peak.toFixed(1)} kWh</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">{tr(language, 'متوسط ساعات التجهيز', 'Avg Supply Hours')}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {(selectedStat.supplySum / selectedStat.count).toFixed(1)} h
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500 leading-relaxed">
                {tr(
                  language,
                  'لا توجد قراءات مسجلة لهذه المحافظة في مجموعة البيانات النشطة حالياً.',
                  'No readings recorded for this governorate in the active dataset.'
                )}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-800 mb-2">
              {tr(language, 'الأقضية والأحياء المرجعية', 'Reference Districts & Neighborhoods')}
            </div>
            <div className="space-y-2 text-xs text-slate-600">
              {selectedGov.districts.map((d) => (
                <div key={d.nameEn}>
                  <span className="font-medium text-slate-900">{language === 'ar' ? d.nameAr : d.nameEn}:</span>{' '}
                  <span>{d.neighborhoods.join(' · ')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Provincial Comparison Chart */}
      {chartData.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            {tr(language, 'مقارنة المحافظات النشطة (kWh)', 'Active Governorate Comparison (kWh)')}
          </h3>
          <div className="h-[260px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="value" name="kWh" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
};
