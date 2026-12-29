import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ALGORITHM_LABELS, PROVIDER_LABELS, TIER_INFO, tr } from '../i18n/translations.ts';
import { analyzeProviders } from '../utils/analyticsEngine.ts';
import { exportFullReportToXlsx, exportRecordsToCsv } from '../utils/dataImportExport.ts';
import { exportElementToArabicPdf } from '../utils/pdfExport.ts';

export const ReportsPage: React.FC = () => {
  const { language, tier, datasets, records, models, bestModel, forecast, qualityReport, showToast } = useApp();
  const [exportingPdf, setExportingPdf] = useState(false);

  const providers = useMemo(() => analyzeProviders(records), [records]);
  const totalKwh = useMemo(() => records.reduce((s, r) => s + r.consumptionKwh, 0), [records]);

  const handlePdf = async () => {
    setExportingPdf(true);
    try {
      await exportElementToArabicPdf('wisam-official-report', `wisam_energy_report_${new Date().toISOString().slice(0, 10)}.pdf`);
      showToast('success', tr(language, 'تم تحميل التقرير بصيغة PDF بنجاح.', 'PDF report downloaded.'));
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExcel = () => {
    exportFullReportToXlsx({
      datasetName: datasets[0]?.name ?? 'WISAM ENERGY AI Dataset',
      tierLabel: TIER_INFO[tier][language === 'ar' ? 'titleAr' : 'titleEn'],
      records,
      models,
      forecast,
    });
    showToast('success', tr(language, 'تم تصدير ملف Excel متعدد الأوراق.', 'Multi-sheet Excel report exported.'));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {tr(language, 'مركز التقارير والتصدير', 'Report Generation & Export Center')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              language,
              'تقارير رسمية بهوية WISAM ENERGY AI بصيغ PDF (يدعم العربية RTL)، Excel متعدد الأوراق، وCSV.',
              'Branded WISAM ENERGY AI reports in RTL-safe PDF, multi-sheet Excel (XLSX), and UTF-8 BOM CSV.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handlePdf}
            disabled={exportingPdf}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0b1e2d] hover:bg-[#132d42] disabled:opacity-40 text-white text-xs font-medium rounded-lg cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{exportingPdf ? tr(language, 'جارٍ التوليد...', 'Generating...') : tr(language, 'تحميل PDF', 'Download PDF')}</span>
          </button>
          <button
            onClick={handleExcel}
            className="flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium rounded-lg cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{tr(language, 'تحميل Excel', 'Download XLSX')}</span>
          </button>
          <button
            onClick={() => exportRecordsToCsv(records)}
            className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{tr(language, 'تحميل CSV', 'Download CSV')}</span>
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{tr(language, 'طباعة', 'Print')}</span>
          </button>
        </div>
      </div>

      {/* Live Printable Report Sheet */}
      <div
        id="wisam-official-report"
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        className="bg-white border border-slate-200 rounded-xl p-8 max-w-4xl mx-auto space-y-6 text-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-[#0b1e2d]">
          <div>
            <div className="text-xl font-bold tracking-tight text-[#0b1e2d]">WISAM ENERGY AI</div>
            <div className="text-xs text-slate-600 mt-1">
              {tr(language, 'نتنبأ باستهلاك الطاقة غداً بذكاء اليوم', "Predicting Tomorrow's Energy Demand with Artificial Intelligence")}
            </div>
          </div>
          <div className="text-xs text-slate-600 text-end space-y-0.5">
            <div>{tr(language, TIER_INFO[tier].titleAr, TIER_INFO[tier].titleEn)}</div>
            <div className="font-mono">{new Date().toISOString().slice(0, 10)}</div>
          </div>
        </div>

        <section className="space-y-2 text-xs leading-relaxed">
          <h3 className="text-sm font-semibold text-[#0b1e2d]">
            {tr(language, 'الملخص التنفيذي', 'Executive Summary')}
          </h3>
          <p className="text-slate-700">
            {tr(
              language,
              `يغطي هذا التقرير ${records.length} قراءة استهلاك بإجمالي ${totalKwh.toFixed(1)} kWh ومعدل جودة بيانات ${qualityReport.qualityScore}%. ${bestModel ? `أفضل نموذج تم تقييمه هو ${ALGORITHM_LABELS[bestModel.algorithm].ar} بمعامل R²=${bestModel.metrics.r2} وRMSE=${bestModel.metrics.rmse}.` : ''}`,
              `This report covers ${records.length} consumption readings totaling ${totalKwh.toFixed(1)} kWh with a data quality score of ${qualityReport.qualityScore}%. ${bestModel ? `Best evaluated model: ${ALGORITHM_LABELS[bestModel.algorithm].en} (R²=${bestModel.metrics.r2}, RMSE=${bestModel.metrics.rmse}).` : ''}`
            )}
          </p>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-slate-500">{tr(language, 'إجمالي السجلات', 'Records')}</div>
            <div className="text-lg font-mono font-semibold mt-0.5">{records.length}</div>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-slate-500">{tr(language, 'إجمالي الاستهلاك', 'Total kWh')}</div>
            <div className="text-lg font-mono font-semibold mt-0.5">{totalKwh.toFixed(0)}</div>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-slate-500">{tr(language, 'جودة البيانات', 'Quality Score')}</div>
            <div className="text-lg font-mono font-semibold mt-0.5">{qualityReport.qualityScore}%</div>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-slate-500">{tr(language, 'الطلب المتوقع', 'Forecast Total')}</div>
            <div className="text-lg font-mono font-semibold mt-0.5">{forecast ? forecast.totalExpectedKwh.toFixed(0) : '—'}</div>
          </div>
        </section>

        {models.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-[#0b1e2d]">
              {tr(language, 'مقارنة خوارزميات التنبؤ', 'Algorithm Comparison')}
            </h3>
            <table className="w-full text-xs border border-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-2 text-start border-b border-slate-200">{tr(language, 'الخوارزمية', 'Algorithm')}</th>
                  <th className="p-2 text-end border-b border-slate-200">MAE</th>
                  <th className="p-2 text-end border-b border-slate-200">MSE</th>
                  <th className="p-2 text-end border-b border-slate-200">RMSE</th>
                  <th className="p-2 text-end border-b border-slate-200">MAPE %</th>
                  <th className="p-2 text-end border-b border-slate-200">R²</th>
                </tr>
              </thead>
              <tbody>
                {models.map((m) => (
                  <tr key={m.id} className="border-b border-slate-100">
                    <td className="p-2">{ALGORITHM_LABELS[m.algorithm][language]}</td>
                    <td className="p-2 text-end font-mono">{m.metrics.mae}</td>
                    <td className="p-2 text-end font-mono">{m.metrics.mse}</td>
                    <td className="p-2 text-end font-mono">{m.metrics.rmse}</td>
                    <td className="p-2 text-end font-mono">{m.metrics.mape}%</td>
                    <td className="p-2 text-end font-mono">{m.metrics.r2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {providers.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-[#0b1e2d]">
              {tr(language, 'تحليل منافسة المزودين', 'Provider Competition Summary')}
            </h3>
            <table className="w-full text-xs border border-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-2 text-start border-b border-slate-200">{tr(language, 'المزود', 'Provider')}</th>
                  <th className="p-2 text-end border-b border-slate-200">{tr(language, 'المشتركون', 'Customers')}</th>
                  <th className="p-2 text-end border-b border-slate-200">{tr(language, 'متوسط التعرفة', 'Avg Tariff')}</th>
                  <th className="p-2 text-end border-b border-slate-200">{tr(language, 'التجهيز (س)', 'Supply (h)')}</th>
                  <th className="p-2 text-end border-b border-slate-200">{tr(language, 'متوسط kWh', 'Avg kWh')}</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((p) => (
                  <tr key={p.providerType} className="border-b border-slate-100">
                    <td className="p-2">{PROVIDER_LABELS[p.providerType][language]}</td>
                    <td className="p-2 text-end font-mono">{p.customerCount}</td>
                    <td className="p-2 text-end font-mono">{p.avgTariff}</td>
                    <td className="p-2 text-end font-mono">{p.avgSupplyHours}</td>
                    <td className="p-2 text-end font-mono">{p.avgConsumptionKwh}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <footer className="pt-4 border-t border-slate-200 text-[11px] text-slate-500 flex justify-between">
          <span>
            {tier === 'tier1_demo'
              ? tr(language, 'محددات: يحتوي هذا التقرير على بيانات تجريبية (Tier 1 Demo).', 'Limitations: Generated from Tier 1 Trial/Demo data.')
              : tr(language, 'تقرير مبني على البيانات الفعلية المخزنة في المنصة.', 'Generated strictly from actual persisted dataset records.')}
          </span>
          <span>WISAM ENERGY AI</span>
        </footer>
      </div>
    </div>
  );
};
