import React, { useState } from 'react';
import { Plus, Trash2, FileDown } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ALGORITHM_LABELS, tr } from '../i18n/translations.ts';
import { exportElementToArabicPdf } from '../utils/pdfExport.ts';
import type { AcademicReference, ResearchProject } from '../types/index.ts';

export const ResearchLabPage: React.FC = () => {
  const {
    language,
    researchProjects,
    saveResearchProject,
    deleteResearchProject,
    models,
    records,
    qualityReport,
    bestModel,
    showToast,
  } = useApp();

  const [activeId, setActiveId] = useState<string>(researchProjects[0]?.id ?? '');
  const [newRef, setNewRef] = useState<Omit<AcademicReference, 'id'>>({
    authors: '',
    year: '',
    title: '',
    journal: '',
    doiOrUrl: '',
  });
  const [exporting, setExporting] = useState(false);

  const active = researchProjects.find((p) => p.id === activeId) ?? researchProjects[0];

  const handleCreateProject = async () => {
    const id = `rp_${Date.now()}`;
    const proj: Omit<ResearchProject, 'ownerId' | 'createdAt' | 'updatedAt'> = {
      id,
      title: language === 'ar' ? 'مشروع بحثي جديد لتوقعات الطاقة' : 'New Energy Forecasting Research Project',
      objectives: '',
      questions: '',
      hypotheses: '',
      datasetId: records[0]?.datasetId ?? '',
      selectedVariables: ['prev_1', 'temperature', 'supply_hours', 'tariff'],
      selectedAlgorithms: ['random_forest', 'xgboost', 'linear_regression'],
      experimentIds: models.map((m) => m.id),
      literatureReview: '',
      conclusions: '',
      recommendations: '',
      limitations: '',
      references: [],
      language,
    };
    await saveResearchProject(proj);
    setActiveId(id);
  };

  const handleUpdateField = (field: keyof ResearchProject, value: unknown) => {
    if (!active) return;
    saveResearchProject({ ...active, [field]: value });
  };

  const handleAddReference = () => {
    if (!active || !newRef.title.trim() || !newRef.authors.trim()) return;
    const ref: AcademicReference = { ...newRef, id: `ref_${Date.now()}` };
    saveResearchProject({ ...active, references: [...active.references, ref] });
    setNewRef({ authors: '', year: '', title: '', journal: '', doiOrUrl: '' });
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await exportElementToArabicPdf('scientific-report-sheet', `wisam_research_report_${new Date().toISOString().slice(0, 10)}.pdf`);
      showToast('success', tr(language, 'تم تصدير التقرير العلمي بصيغة PDF.', 'Scientific PDF exported.'));
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {tr(language, 'المختبر العلمي للبحوث والتجارب', 'Scientific Research Laboratory')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              language,
              'بناء المشاريع البحثية، توثيق المراجع الأكاديمية الموثقة فقط، وتوليد تقرير علمي مكوّن من 16 قسماً.',
              'Manage research hypotheses, verified academic references (no fabricated citations), and generate a 16-section report.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCreateProject}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0b1e2d] hover:bg-[#132d42] text-white text-xs font-medium rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr(language, 'مشروع بحثي جديد', 'New Research Project')}</span>
          </button>
          <button
            onClick={handleExportPdf}
            disabled={exporting || !active}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-medium rounded-lg cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{exporting ? tr(language, 'جارٍ التصدير...', 'Exporting...') : tr(language, 'تصدير PDF علمي', 'Export Scientific PDF')}</span>
          </button>
        </div>
      </div>

      {/* Project Selector */}
      <div className="flex flex-wrap gap-2 no-print">
        {researchProjects.map((p) => (
          <div key={p.id} className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden">
            <button
              onClick={() => setActiveId(p.id)}
              className={`px-3.5 py-2 text-xs font-medium cursor-pointer ${
                active?.id === p.id ? 'bg-[#0b1e2d] text-white' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {p.title.slice(0, 42)}{p.title.length > 42 ? '…' : ''}
            </button>
            {researchProjects.length > 1 && (
              <button
                onClick={() => deleteResearchProject(p.id)}
                className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                aria-label="Delete project"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {active && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Editable Inputs */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print text-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              {tr(language, 'بيانات المشروع والفرضيات', 'Project Definition & Hypotheses')}
            </h3>

            {[
              { field: 'title' as const, ar: 'عنوان البحث', en: 'Research Title', rows: 1 },
              { field: 'objectives' as const, ar: 'أهداف البحث', en: 'Research Objectives', rows: 2 },
              { field: 'questions' as const, ar: 'أسئلة البحث', en: 'Research Questions', rows: 2 },
              { field: 'hypotheses' as const, ar: 'الفرضيات العلمية', en: 'Research Hypotheses', rows: 2 },
              { field: 'literatureReview' as const, ar: 'مراجعة الأدبيات (يُدخلها الباحث)', en: 'Literature Review (Author-entered)', rows: 2 },
              { field: 'conclusions' as const, ar: 'الاستنتاجات', en: 'Conclusions', rows: 2 },
              { field: 'recommendations' as const, ar: 'التوصيات', en: 'Recommendations', rows: 2 },
              { field: 'limitations' as const, ar: 'المحددات', en: 'Limitations', rows: 2 },
            ].map((item) => (
              <div key={item.field}>
                <label className="block text-slate-600 font-medium mb-1">{tr(language, item.ar, item.en)}</label>
                {item.rows === 1 ? (
                  <input
                    value={String(active[item.field] ?? '')}
                    onChange={(e) => handleUpdateField(item.field, e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                ) : (
                  <textarea
                    rows={item.rows}
                    value={String(active[item.field] ?? '')}
                    onChange={(e) => handleUpdateField(item.field, e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                )}
              </div>
            ))}

            {/* Verified Academic References Entry */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="font-semibold text-slate-900">
                {tr(language, 'إضافة مرجع علمي موثّق', 'Add Verified Academic Reference')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder={tr(language, 'المؤلفون', 'Authors')}
                  value={newRef.authors}
                  onChange={(e) => setNewRef({ ...newRef, authors: e.target.value })}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
                <input
                  placeholder={tr(language, 'السنة', 'Year')}
                  value={newRef.year}
                  onChange={(e) => setNewRef({ ...newRef, year: e.target.value })}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                />
                <input
                  placeholder={tr(language, 'عنوان الدراسة / الورقة', 'Paper Title')}
                  value={newRef.title}
                  onChange={(e) => setNewRef({ ...newRef, title: e.target.value })}
                  className="col-span-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
                <input
                  placeholder={tr(language, 'المجلة / المؤتمر', 'Journal / Venue')}
                  value={newRef.journal}
                  onChange={(e) => setNewRef({ ...newRef, journal: e.target.value })}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
                <input
                  placeholder="DOI / URL"
                  value={newRef.doiOrUrl}
                  onChange={(e) => setNewRef({ ...newRef, doiOrUrl: e.target.value })}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <button
                type="button"
                onClick={handleAddReference}
                className="px-3.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-medium cursor-pointer"
              >
                {tr(language, 'إدراج المرجع', 'Insert Reference')}
              </button>
            </div>
          </div>

          {/* 16-Section Structured Scientific Report Preview (Exported to PDF) */}
          <article
            id="scientific-report-sheet"
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-4 text-xs leading-relaxed text-slate-800"
          >
            <header className="border-b-2 border-[#0b1e2d] pb-4">
              <div className="text-[11px] font-mono text-teal-700">WISAM ENERGY AI · Scientific Research Report</div>
              <h2 className="text-lg font-semibold text-slate-900 mt-1">{active.title}</h2>
              <div className="text-[11px] text-slate-500 mt-1">
                {new Date().toISOString().slice(0, 10)} · {records.length} {tr(language, 'سجل', 'records')} · {models.length} {tr(language, 'تجربة ML', 'ML experiments')}
              </div>
            </header>

            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '1. الملخص التنفيذي (Abstract)', '1. Abstract')}</h4>
              <p className="text-slate-600 mt-0.5">{active.objectives || tr(language, 'يرجى تعبئة أهداف البحث.', 'Enter research objectives.')}</p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '2. المقدمة · 3. مشكلة البحث · 4. الأهداف', '2. Introduction · 3. Problem · 4. Objectives')}</h4>
              <p className="text-slate-600 mt-0.5">{active.questions || '—'} {active.hypotheses ? `| ${active.hypotheses}` : ''}</p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '5. مراجعة الأدبيات (Literature Review)', '5. Literature Review')}</h4>
              <p className="text-slate-600 mt-0.5">{active.literatureReview || tr(language, 'قسم مفتوح لإدخال الأدبيات المعتمدة من الباحث دون توليد مراجع وهمية.', 'Open section for author-verified literature without fabricated citations.')}</p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '6. المنهجية · 7. وصف البيانات · 8. المعالجة المسبقة', '6. Methodology · 7. Data · 8. Preprocessing')}</h4>
              <p className="text-slate-600 mt-0.5">
                {tr(
                  language,
                  `عدد السجلات: ${records.length} · درجة جودة البيانات: ${qualityReport.qualityScore}% · قيم مفقودة: ${qualityReport.missingCount} · قيم شاذة (IQR): ${qualityReport.outlierCount}.`,
                  `Records: ${records.length} · Data Quality Score: ${qualityReport.qualityScore}% · Missing: ${qualityReport.missingCount} · Outliers: ${qualityReport.outlierCount}.`
                )}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '9. منهجية تعلم الآلة · 10. النتائج التجريبية · 11. مقارنة الخوارزميات', '9. ML Methodology · 10. Results · 11. Comparison')}</h4>
              {models.length === 0 ? (
                <p className="text-slate-500 mt-0.5">{tr(language, 'لا توجد نتائج تجارب مدربة بعد.', 'No trained model experiments available yet.')}</p>
              ) : (
                <table className="w-full mt-2 border border-slate-200 text-[11px]">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="p-1.5 text-start border-b border-slate-200">{tr(language, 'الخوارزمية', 'Algorithm')}</th>
                      <th className="p-1.5 text-end border-b border-slate-200">MAE</th>
                      <th className="p-1.5 text-end border-b border-slate-200">RMSE</th>
                      <th className="p-1.5 text-end border-b border-slate-200">MAPE</th>
                      <th className="p-1.5 text-end border-b border-slate-200">R²</th>
                    </tr>
                  </thead>
                  <tbody>
                    {models.map((m) => (
                      <tr key={m.id} className="border-b border-slate-100">
                        <td className="p-1.5">{ALGORITHM_LABELS[m.algorithm][language]}</td>
                        <td className="p-1.5 text-end font-mono">{m.metrics.mae}</td>
                        <td className="p-1.5 text-end font-mono">{m.metrics.rmse}</td>
                        <td className="p-1.5 text-end font-mono">{m.metrics.mape}%</td>
                        <td className="p-1.5 text-end font-mono">{m.metrics.r2}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '12. المناقشة · 13. الاستنتاجات', '12. Discussion · 13. Conclusions')}</h4>
              <p className="text-slate-600 mt-0.5">
                {bestModel
                  ? tr(
                      language,
                      `حقق نموذج ${ALGORITHM_LABELS[bestModel.algorithm].ar} أقل خطأ RMSE (${bestModel.metrics.rmse}) بمعامل تفسير R²=${bestModel.metrics.r2}. `,
                      `${ALGORITHM_LABELS[bestModel.algorithm].en} achieved the lowest RMSE (${bestModel.metrics.rmse}) with R²=${bestModel.metrics.r2}. `
                    )
                  : ''}
                {active.conclusions}
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '14. التوصيات · 15. المحددات', '14. Recommendations · 15. Limitations')}</h4>
              <p className="text-slate-600 mt-0.5">{active.recommendations || '—'} | {active.limitations || '—'}</p>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">{tr(language, '16. المراجع العلمية المعتمدة (References)', '16. Verified Academic References')}</h4>
              {active.references.length === 0 ? (
                <p className="text-slate-500 mt-0.5">{tr(language, 'لم تُضف مراجع موثقة بعد.', 'No verified references entered yet.')}</p>
              ) : (
                <ol className="list-decimal list-inside space-y-1 text-slate-600 mt-1">
                  {active.references.map((r) => (
                    <li key={r.id}>
                      {r.authors} ({r.year}). {r.title}. <em>{r.journal}</em>. {r.doiOrUrl}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
