import type { Language, UserRole, ProviderType, OperatingTier, AlgorithmType } from '../types/index.ts';

export const ROLE_LABELS: Record<UserRole, { ar: string; en: string }> = {
  super_admin: { ar: 'مدير عام النظام', en: 'Super Administrator' },
  system_admin: { ar: 'مدير النظام', en: 'System Administrator' },
  researcher: { ar: 'باحث علمي', en: 'Researcher' },
  energy_analyst: { ar: 'محلل طاقة', en: 'Energy Analyst' },
  data_entry: { ar: 'مدخل بيانات', en: 'Data Entry Officer' },
  provider_manager: { ar: 'مدير مزود طاقة', en: 'Provider Manager' },
  viewer: { ar: 'مستخدم استعراض', en: 'Viewer' },
};

export const PROVIDER_LABELS: Record<ProviderType, { ar: string; en: string; color: string }> = {
  government: { ar: 'الشبكة الوطنية الحكومية', en: 'Government Grid', color: '#0b1e2d' },
  private_generator: { ar: 'المولدات الأهلية', en: 'Private Generators', color: '#d97706' },
  private_company: { ar: 'شركات الكهرباء الخاصة', en: 'Private Electricity Companies', color: '#0d9488' },
  solar: { ar: 'مزودو الطاقة الشمسية', en: 'Solar Energy Providers', color: '#059669' },
  alternative: { ar: 'الطاقة البديلة', en: 'Alternative Energy', color: '#475569' },
};

export const ALGORITHM_LABELS: Record<AlgorithmType, { ar: string; en: string; color: string }> = {
  random_forest: { ar: 'الغابات العشوائية (Random Forest)', en: 'Random Forest Regressor', color: '#0d9488' },
  xgboost: { ar: 'تعزيز التدرج (XGBoost)', en: 'XGBoost Regressor', color: '#0b1e2d' },
  linear_regression: { ar: 'الانحدار الخطي (Linear Regression)', en: 'Linear Regression', color: '#d97706' },
};

export const TIER_INFO: Record<
  OperatingTier,
  { titleAr: string; titleEn: string; shortAr: string; shortEn: string; descAr: string; descEn: string }
> = {
  tier1_demo: {
    titleAr: 'المستوى الأول: تشغيل تجريبي',
    titleEn: 'Tier 1: Trial / Demo',
    shortAr: 'تجريبي',
    shortEn: 'Demo',
    descAr: 'بيانات تجريبية موثّقة لاختبار كافة وظائف المنصة والنماذج والتقارير فوراً.',
    descEn: 'Labeled sample Iraqi dataset to verify all workflows, ML models, and reports immediately.',
  },
  tier2_research: {
    titleAr: 'المستوى الثاني: تشغيل بحثي',
    titleEn: 'Tier 2: Research',
    shortAr: 'بحثي',
    shortEn: 'Research',
    descAr: 'بيانات فعلية مع حفظ نتائج التجارب، مؤشرات الدقة الزمنية، والتقارير العلمية.',
    descEn: 'Real uploaded datasets with persisted experiment runs, chronological metrics, and scientific reports.',
  },
  tier3_enterprise: {
    titleAr: 'المستوى الثالث: تشغيل مؤسسي',
    titleEn: 'Tier 3: Enterprise',
    shortAr: 'مؤسسي',
    shortEn: 'Enterprise',
    descAr: 'عزل مؤسسي لمزودي الطاقة، صلاحيات مستقلة، تنبؤات دورية، وتقارير رسمية.',
    descEn: 'Multi-tenant isolation for energy providers, RBAC permissions, periodic forecasts, and official reports.',
  },
};

export function tr(lang: Language, ar: string, en: string): string {
  return lang === 'ar' ? ar : en;
}

export const NAV_ITEMS = [
  { id: 'overview', ar: 'لوحة التحكم', en: 'Dashboard' },
  { id: 'data', ar: 'إدارة البيانات', en: 'Data Management' },
  { id: 'ml', ar: 'نماذج الذكاء الاصطناعي', en: 'ML Studio' },
  { id: 'forecast', ar: 'التنبؤ بالطلب', en: 'Forecasting' },
  { id: 'competition', ar: 'منافسة المزودين', en: 'Provider Competition' },
  { id: 'geography', ar: 'التحليل الجغرافي', en: 'Iraq Geography' },
  { id: 'research', ar: 'المختبر العلمي', en: 'Research Lab' },
  { id: 'reports', ar: 'التقارير والتصدير', en: 'Reports' },
  { id: 'alerts', ar: 'التنبيهات', en: 'Alerts' },
  { id: 'admin', ar: 'الإدارة والنشر', en: 'Admin & Deploy' },
] as const;

export type NavSectionId = (typeof NAV_ITEMS)[number]['id'];
