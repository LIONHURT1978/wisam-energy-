import React, { useState } from 'react';
import { Download, Plus, Building2, CalendarClock, Shield, Server } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ALGORITHM_LABELS, PROVIDER_LABELS, ROLE_LABELS, tr } from '../i18n/translations.ts';
import { IRAQ_GOVERNORATES } from '../data/iraqGeography.ts';
import { RENDER_DEPLOYMENT_FILES, downloadBlueprintFile } from '../data/deploymentBlueprint.ts';
import type { AlgorithmType, ForecastHorizon, ProviderType, UserRole } from '../types/index.ts';

export const AdminPage: React.FC = () => {
  const {
    language,
    isAdmin,
    userProfile,
    usersDirectory,
    updateUserRole,
    organizations,
    addOrganization,
    periodicJobs,
    addPeriodicJob,
    togglePeriodicJob,
    auditLogs,
  } = useApp();

  const [tab, setTab] = useState<'orgs' | 'schedules' | 'rbac' | 'audit' | 'deploy'>('orgs');
  const [selectedFileIdx, setSelectedFileIdx] = useState(0);

  const [orgForm, setOrgForm] = useState({
    nameAr: '',
    nameEn: '',
    providerType: 'private_company' as ProviderType,
    province: 'بغداد',
  });

  const [jobForm, setJobForm] = useState({
    name: '',
    organizationId: organizations[0]?.id ?? 'org_demo_gov',
    cadence: 'daily' as 'hourly' | 'daily' | 'weekly' | 'monthly',
    horizon: '24h' as ForecastHorizon,
    algorithm: 'xgboost' as AlgorithmType,
    province: 'بغداد',
  });

  const handleAddOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgForm.nameAr.trim() || !orgForm.nameEn.trim()) return;
    await addOrganization(orgForm);
    setOrgForm({ nameAr: '', nameEn: '', providerType: 'private_company', province: 'بغداد' });
  };

  const handleAddJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobForm.name.trim()) return;
    addPeriodicJob({ ...jobForm, active: true });
    setJobForm({ ...jobForm, name: '' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          {tr(language, 'الإدارة المؤسسية، الصلاحيات، وحزمة النشر', 'Enterprise Admin, RBAC & Cloud Deployment')}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {tr(
            language,
            'عزل بيانات المزودين (Tier 3)، إدارة الأدوار السبعة، جدولة التنبؤات الدورية، وتنزيل ملفات نشر Render وFastAPI وPostgreSQL.',
            'Tier 3 tenant isolation, 7-role RBAC governance, scheduled periodic forecasts, and downloadable Render/FastAPI/PostgreSQL deployment files.'
          )}
        </p>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-lg w-fit text-xs">
        {[
          { id: 'orgs' as const, icon: Building2, ar: 'المؤسسات والمزودون', en: 'Organizations' },
          { id: 'schedules' as const, icon: CalendarClock, ar: 'التنبؤات الدورية', en: 'Periodic Jobs' },
          { id: 'rbac' as const, icon: Shield, ar: 'الأدوار والصلاحيات', en: 'Users & RBAC' },
          { id: 'audit' as const, icon: Shield, ar: 'سجل التدقيق', en: 'Audit Log' },
          { id: 'deploy' as const, icon: Server, ar: 'حزمة نشر Render', en: 'Deploy Blueprint' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-white text-[#0b1e2d] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            <span>{tr(language, t.ar, t.en)}</span>
          </button>
        ))}
      </div>

      {/* Organizations (Tier 3 Tenant Isolation) */}
      {tab === 'orgs' && (
        <div className="space-y-4">
          <form onSubmit={handleAddOrg} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'اسم المؤسسة (عربي)', 'Name (Arabic)')}</label>
              <input
                required
                value={orgForm.nameAr}
                onChange={(e) => setOrgForm({ ...orgForm, nameAr: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'اسم المؤسسة (إنجليزي)', 'Name (English)')}</label>
              <input
                required
                value={orgForm.nameEn}
                onChange={(e) => setOrgForm({ ...orgForm, nameEn: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'نوع المزود', 'Provider Type')}</label>
              <select
                value={orgForm.providerType}
                onChange={(e) => setOrgForm({ ...orgForm, providerType: e.target.value as ProviderType })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                {(Object.keys(PROVIDER_LABELS) as ProviderType[]).map((pt) => (
                  <option key={pt} value={pt}>{PROVIDER_LABELS[pt][language]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'المحافظة', 'Province')}</label>
              <select
                value={orgForm.province}
                onChange={(e) => setOrgForm({ ...orgForm, province: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                {IRAQ_GOVERNORATES.map((g) => (
                  <option key={g.code} value={g.nameAr}>{language === 'ar' ? g.nameAr : g.nameEn}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-1.5 py-2 px-4 bg-[#0b1e2d] hover:bg-[#132d42] text-white font-medium rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr(language, 'إضافة مزود', 'Add Tenant')}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {organizations.map((o) => (
              <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-5 text-xs space-y-1.5">
                <div className="font-semibold text-sm text-slate-900">
                  {language === 'ar' ? o.nameAr : o.nameEn}
                </div>
                <div className="text-slate-600">
                  {PROVIDER_LABELS[o.providerType][language]} · {o.province}
                </div>
                <div className="text-[11px] font-mono text-slate-400">id: {o.id}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Periodic Forecast Jobs */}
      {tab === 'schedules' && (
        <div className="space-y-4">
          <form onSubmit={handleAddJob} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
            <div className="lg:col-span-2">
              <label className="block text-slate-600 mb-1">{tr(language, 'اسم الجدولة الدورية', 'Schedule Name')}</label>
              <input
                required
                value={jobForm.name}
                onChange={(e) => setJobForm({ ...jobForm, name: e.target.value })}
                placeholder={tr(language, 'مثال: تنبؤ يومي لمحافظة كربلاء', 'e.g., Daily Karbala Peak Forecast')}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'التكرار', 'Cadence')}</label>
              <select
                value={jobForm.cadence}
                onChange={(e) => setJobForm({ ...jobForm, cadence: e.target.value as 'hourly' | 'daily' | 'weekly' | 'monthly' })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="hourly">{tr(language, 'كل ساعة', 'Hourly')}</option>
                <option value="daily">{tr(language, 'يومياً', 'Daily')}</option>
                <option value="weekly">{tr(language, 'أسبوعياً', 'Weekly')}</option>
                <option value="monthly">{tr(language, 'شهرياً', 'Monthly')}</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">{tr(language, 'الخوارزمية', 'Algorithm')}</label>
              <select
                value={jobForm.algorithm}
                onChange={(e) => setJobForm({ ...jobForm, algorithm: e.target.value as AlgorithmType })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="xgboost">XGBoost</option>
                <option value="random_forest">Random Forest</option>
                <option value="linear_regression">Linear Regression</option>
              </select>
            </div>
            <button
              type="submit"
              className="py-2 px-4 bg-teal-600 hover:bg-teal-500 text-white font-medium rounded-lg cursor-pointer"
            >
              {tr(language, 'حفظ الجدولة', 'Schedule')}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 text-start">{tr(language, 'الجدولة', 'Job')}</th>
                  <th className="py-2.5 px-3 text-start">{tr(language, 'التكرار / الأفق', 'Cadence / Horizon')}</th>
                  <th className="py-2.5 px-3 text-start">{tr(language, 'الخوارزمية', 'Algorithm')}</th>
                  <th className="py-2.5 px-3 text-start">{tr(language, 'آخر تشغيل', 'Last Run')}</th>
                  <th className="py-2.5 px-3 text-center">{tr(language, 'الحالة', 'Toggle')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {periodicJobs.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{j.name}</td>
                    <td className="py-2.5 px-3 font-mono">{j.cadence} · {j.horizon}</td>
                    <td className="py-2.5 px-3">{ALGORITHM_LABELS[j.algorithm][language]}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{j.lastRunAt.slice(0, 16).replace('T', ' ')}</td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => togglePeriodicJob(j.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                          j.active ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {j.active ? tr(language, 'مفعّل', 'Active') : tr(language, 'متوقف', 'Paused')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RBAC 7 Roles */}
      {tab === 'rbac' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              {tr(language, 'الأدوار السبعة المعتمدة في المنصة', 'Platform 7-Role RBAC Matrix')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role, idx) => (
                <div key={role} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="font-mono text-[10px] text-slate-400">0{idx + 1} · {role}</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{ROLE_LABELS[role][language]}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs">
            <div className="font-semibold text-slate-900 mb-2">
              {tr(language, 'دليل المستخدمين', 'Registered Users Directory')}
            </div>
            {!isAdmin ? (
              <p className="text-slate-500">
                {tr(
                  language,
                  'عرض وتعديل صلاحيات المستخدمين متاح فقط لمدير النظام الموثق.',
                  'Viewing and updating user roles requires verified administrator privileges.'
                )}{' '}
                ({userProfile ? ROLE_LABELS[userProfile.role][language] : tr(language, 'غير مسجل', 'Not signed in')})
              </p>
            ) : usersDirectory.length === 0 ? (
              <p className="text-slate-500">{tr(language, 'لا يوجد مستخدمون إضافيون مسجلون بعد.', 'No additional registered users yet.')}</p>
            ) : (
              <table className="w-full">
                <thead className="border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 text-start">{tr(language, 'الاسم', 'Name')}</th>
                    <th className="py-2 text-start">{tr(language, 'البريد', 'Email')}</th>
                    <th className="py-2 text-start">{tr(language, 'الدور', 'Role')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersDirectory.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-2 font-medium">{u.displayName}</td>
                      <td className="py-2 font-mono">{u.email}</td>
                      <td className="py-2">
                        <select
                          value={u.role}
                          onChange={(e) => updateUserRole(u.uid, e.target.value as UserRole)}
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                        >
                          {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                            <option key={r} value={r}>{ROLE_LABELS[r][language]}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 text-xs font-semibold text-slate-900">
            {tr(language, 'سجل الأنشطة والتدقيق غير القابل للتعديل', 'Immutable Activity & Security Audit Log')}
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tr(language, 'لم تُسجل عمليات في هذه الجلسة بعد.', 'No actions logged in this session yet.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {auditLogs.map((l) => (
                <div key={l.id} className="px-5 py-2.5 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono font-medium text-slate-900">{l.action}</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-600">{l.targetType}</span>
                    {l.targetId && <span className="font-mono text-slate-400 ms-1">({l.targetId})</span>}
                  </div>
                  <div className="font-mono text-slate-500">
                    {l.actorEmail} · {l.createdAt.slice(11, 19)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Render + FastAPI + PostgreSQL Deployment Blueprint */}
      {tab === 'deploy' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            {RENDER_DEPLOYMENT_FILES.map((file, idx) => (
              <button
                key={file.path}
                onClick={() => setSelectedFileIdx(idx)}
                className={`w-full text-start p-3 rounded-lg border text-xs transition-colors cursor-pointer ${
                  selectedFileIdx === idx
                    ? 'bg-[#0b1e2d] border-[#0b1e2d] text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="font-mono font-medium">{file.path}</div>
                <div className={`text-[11px] mt-0.5 ${selectedFileIdx === idx ? 'text-slate-300' : 'text-slate-500'}`}>
                  {tr(language, file.labelAr, file.labelEn)}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="font-mono text-xs font-semibold text-slate-800">
                {RENDER_DEPLOYMENT_FILES[selectedFileIdx].path}
              </span>
              <button
                onClick={() => downloadBlueprintFile(RENDER_DEPLOYMENT_FILES[selectedFileIdx])}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tr(language, 'تنزيل الملف', 'Download File')}</span>
              </button>
            </div>
            <pre dir="ltr" className="p-4 text-[11px] font-mono bg-[#06131d] text-slate-100 overflow-x-auto max-h-[460px] leading-relaxed">
              {RENDER_DEPLOYMENT_FILES[selectedFileIdx].content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
