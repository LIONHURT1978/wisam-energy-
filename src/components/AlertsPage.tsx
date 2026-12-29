import React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { tr } from '../i18n/translations.ts';

export const AlertsPage: React.FC = () => {
  const { language, alerts, toggleAlertResolved, thresholds, setThresholds } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          {tr(language, 'نظام التنبيهات والإنذار المبكر', 'Intelligent Alerts & Thresholds')}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {tr(
            language,
            'مراقبة الاستهلاك المرتفع، الانخفاضات المفاجئة، جودة البيانات، وتدهور دقة النماذج.',
            'Monitors demand spikes, unexpected drops, data quality degradation, and ML model drift.'
          )}
        </p>
      </div>

      {/* Configurable Thresholds */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">
          {tr(language, 'إعدادات عتبات التنبيه', 'Alert Threshold Configuration')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'ذروة الاستهلاك (kWh)', 'Peak Spike (kWh)')}</label>
            <input
              type="number"
              value={thresholds.highConsumptionKwh}
              onChange={(e) => setThresholds({ ...thresholds, highConsumptionKwh: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'انخفاض مفاجئ (%)', 'Drop Alert (%)')}</label>
            <input
              type="number"
              value={thresholds.dropPercentage}
              onChange={(e) => setThresholds({ ...thresholds, dropPercentage: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'أدنى جودة بيانات (%)', 'Min Quality Score (%)')}</label>
            <input
              type="number"
              value={thresholds.minQualityScore}
              onChange={(e) => setThresholds({ ...thresholds, minQualityScore: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'أدنى معامل R²', 'Min Model R²')}</label>
            <input
              type="number"
              step="0.05"
              value={thresholds.minR2Score}
              onChange={(e) => setThresholds({ ...thresholds, minR2Score: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'أقصى عدم يقين (%)', 'Max Uncertainty (%)')}</label>
            <input
              type="number"
              value={thresholds.maxUncertaintyPct}
              onChange={(e) => setThresholds({ ...thresholds, maxUncertaintyPct: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>
        </div>
      </section>

      {/* Alerts List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 text-xs font-semibold text-slate-900">
          {tr(language, `سجل التنبيهات النشطة (${alerts.filter((a) => !a.resolved).length})`, `Alert History (${alerts.filter((a) => !a.resolved).length} open)`)}
        </div>
        {alerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-emerald-700 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{tr(language, 'جميع المؤشرات ضمن الحدود الآمنة.', 'All monitored metrics are within configured thresholds.')}</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {alerts.map((a) => {
              const Icon = a.severity === 'critical' ? XCircle : a.severity === 'warning' ? AlertTriangle : Info;
              const color =
                a.severity === 'critical' ? 'text-red-600' : a.severity === 'warning' ? 'text-amber-600' : 'text-teal-700';
              return (
                <div
                  key={a.id}
                  className={`px-5 py-4 flex flex-wrap items-center justify-between gap-3 ${a.resolved ? 'opacity-55' : ''}`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${color}`} />
                    <div className="text-xs">
                      <div className="font-medium text-slate-900">{tr(language, a.messageAr, a.messageEn)}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {a.category} · {a.severity} · {a.createdAt.slice(0, 16).replace('T', ' ')}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleAlertResolved(a.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    {a.resolved ? tr(language, 'إعادة فتح', 'Reopen') : tr(language, 'تمت المعالجة', 'Mark Resolved')}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
