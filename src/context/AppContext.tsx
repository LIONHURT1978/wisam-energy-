import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type {
  AlertEvent,
  AlertThresholds,
  AlgorithmType,
  AuditLogItem,
  ConsumptionRecord,
  DataQualityReport,
  DatasetMeta,
  ForecastHorizon,
  ForecastResult,
  ForecastTargetScope,
  ImportHistoryEntry,
  Language,
  OperatingTier,
  Organization,
  PeriodicForecastJob,
  ResearchProject,
  TrainedModel,
  UserProfile,
  UserRole,
} from '../types/index.ts';
import { DEMO_DATASET_META, generateTier1DemoDataset } from '../data/sampleDataset.ts';
import { evaluateDataQuality } from '../utils/dataQuality.ts';
import { generateForecast, trainModelPipeline } from '../ml/mlEngine.ts';
import { evaluateSystemAlerts } from '../utils/analyticsEngine.ts';
import { createEnergyRecord, updateEnergyRecord, deleteEnergyRecord, bulkCreateEnergyRecords, fetchEnergyRecords, queueEnergyTraining, getEnergyTraining, listEnergyTraining, requestEnergyForecast } from '../lib/energyApi.ts';

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  tier: OperatingTier;
  setTier: (tier: OperatingTier) => void;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  signInGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;

  // Data per active tier
  datasets: DatasetMeta[];
  activeDatasetId: string;
  setActiveDatasetId: (id: string) => void;
  records: ConsumptionRecord[];
  qualityReport: DataQualityReport;
  importHistory: ImportHistoryEntry[];
  addRecord: (record: Omit<ConsumptionRecord, 'id' | 'datasetId' | 'createdAt'>) => Promise<void>;
  updateRecord: (id: string, patch: Partial<ConsumptionRecord>) => Promise<void>;
  deleteRecord: (id: string) => Promise<void>;
  importBulkRecords: (
    rows: ConsumptionRecord[],
    meta: { name: string; sourceType: 'csv' | 'xlsx' | 'manual'; fileName: string }
  ) => Promise<void>;

  // ML & Forecasting
  models: TrainedModel[];
  selectedModelId: string;
  setSelectedModelId: (id: string) => void;
  bestModel: TrainedModel | null;
  trainAlgorithm: (params: {
    algorithm: AlgorithmType;
    trainRatio: number;
    valRatio: number;
    nEstimators?: number;
    maxDepth?: number;
    learningRate?: number;
    ridgeLambda?: number;
    regLambda?: number;
    notes?: string;
  }) => Promise<TrainedModel>;
  forecast: ForecastResult | null;
  runForecast: (horizon: ForecastHorizon, scope: ForecastTargetScope, targetValue: string, modelId?: string) => Promise<ForecastResult | null>;

  // Research Lab
  researchProjects: ResearchProject[];
  saveResearchProject: (proj: Omit<ResearchProject, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteResearchProject: (id: string) => Promise<void>;

  // Enterprise / Admin / Alerts
  organizations: Organization[];
  activeOrgId: string;
  setActiveOrgId: (id: string) => void;
  addOrganization: (org: Omit<Organization, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  periodicJobs: PeriodicForecastJob[];
  addPeriodicJob: (job: Omit<PeriodicForecastJob, 'id' | 'lastRunAt'>) => void;
  togglePeriodicJob: (id: string) => void;

  thresholds: AlertThresholds;
  setThresholds: (t: AlertThresholds) => void;
  alerts: AlertEvent[];
  toggleAlertResolved: (id: string) => void;

  auditLogs: AuditLogItem[];
  logAction: (action: string, targetType: string, targetId?: string) => void;
  usersDirectory: UserProfile[];
  updateUserRole: (uid: string, role: UserRole) => Promise<void>;

  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
  clearToast: () => void;
  isBusy: boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const SUPER_ADMIN_EMAIL = 'iipswisam@gmail.com';

const DEFAULT_THRESHOLDS: AlertThresholds = {
  highConsumptionKwh: 85,
  dropPercentage: 25,
  minQualityScore: 85,
  minR2Score: 0.55,
  maxUncertaintyPct: 35,
};

const INITIAL_DEMO_JOBS: PeriodicForecastJob[] = [
  {
    id: 'job_demo_daily_bg',
    name: 'التنبؤ اليومي — قطاع بغداد التجاري',
    organizationId: 'org_demo_gov',
    cadence: 'daily',
    horizon: '24h',
    algorithm: 'xgboost',
    province: 'بغداد',
    active: true,
    lastRunAt: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
  },
  {
    id: 'job_demo_weekly_ba',
    name: 'التنبؤ الأسبوعي — شبكة البصرة',
    organizationId: 'org_demo_pvt',
    cadence: 'weekly',
    horizon: '7d',
    algorithm: 'random_forest',
    province: 'البصرة',
    active: true,
    lastRunAt: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
  },
];

const INITIAL_DEMO_ORGS: Organization[] = [
  {
    id: 'org_demo_gov',
    nameAr: 'دائرة توزيع كهرباء بغداد (تجريبي)',
    nameEn: 'Baghdad Distribution Directorate (Demo)',
    providerType: 'government',
    province: 'بغداد',
    ownerId: 'demo_system',
    createdAt: '2025-07-01T00:00:00Z',
    updatedAt: '2025-07-01T00:00:00Z',
  },
  {
    id: 'org_demo_pvt',
    nameAr: 'شركة النخيل للطاقة الخاصة (تجريبي)',
    nameEn: 'Al-Nakheel Private Power Co. (Demo)',
    providerType: 'private_company',
    province: 'البصرة',
    ownerId: 'demo_system',
    createdAt: '2025-07-05T00:00:00Z',
    updatedAt: '2025-07-05T00:00:00Z',
  },
  {
    id: 'org_demo_sol',
    nameAr: 'مجمع الشمال للطاقة الشمسية (تجريبي)',
    nameEn: 'North Solar Energy Complex (Demo)',
    providerType: 'solar',
    province: 'أربيل',
    ownerId: 'demo_system',
    createdAt: '2025-07-10T00:00:00Z',
    updatedAt: '2025-07-10T00:00:00Z',
  },
];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('ar');
  const [tier, setTierState] = useState<OperatingTier>('tier1_demo');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Tier 1 Demo State (always isolated from Tier 2/3 real records)
  const [demoRecords, setDemoRecords] = useState<ConsumptionRecord[]>(() => generateTier1DemoDataset());
  const [demoDatasets, setDemoDatasets] = useState<DatasetMeta[]>([DEMO_DATASET_META]);
  const [demoModels, setDemoModels] = useState<TrainedModel[]>([]);
  const [demoForecast, setDemoForecast] = useState<ForecastResult | null>(null);

  // Tier 2 / Tier 3 Real State (persisted to Firestore when signed in)
  const [realDatasets, setRealDatasets] = useState<DatasetMeta[]>([]);
  const [realRecords, setRealRecords] = useState<ConsumptionRecord[]>([]);
  const [realModels, setRealModels] = useState<TrainedModel[]>([]);
  const [realForecast, setRealForecast] = useState<ForecastResult | null>(null);

  const [activeDatasetId, setActiveDatasetId] = useState<string>(DEMO_DATASET_META.id);
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [importHistory, setImportHistory] = useState<ImportHistoryEntry[]>([
    {
      id: 'imp_demo_seed',
      datasetId: DEMO_DATASET_META.id,
      fileName: 'tier1_iraq_demo_30d.csv',
      sourceType: 'demo',
      totalRows: 240,
      acceptedRows: 240,
      flaggedRows: 1,
      qualityScore: 96.4,
      timestamp: new Date().toISOString(),
      actor: 'System Trial Loader',
    },
  ]);

  const [researchProjects, setResearchProjects] = useState<ResearchProject[]>([
    {
      id: 'rp_demo_summer_peak',
      title: 'تحليل أثر الحرارة وساعات التجهيز على ذروة الطلب في المدن العراقية (بيانات تجريبية)',
      objectives:
        'تقييم دقة خوارزميات الغابات العشوائية وتعزيز التدرج والانحدار الخطي في التنبؤ بالاستهلاك اليومي باستخدام تقسيم زمني صارم.',
      questions: 'ما مدى مساهمة درجة الحرارة وساعات التجهيز في تفسير تباين الاستهلاك مقارنة بالقيم المتأخرة؟',
      hypotheses: 'تحقق نماذج الأشجار المعززة (XGBoost) خطأ جذر متوسط مربع (RMSE) أقل من الانحدار الخطي في فترات الذروة.',
      datasetId: DEMO_DATASET_META.id,
      selectedVariables: ['prev_1', 'prev_week', 'temperature', 'humidity', 'supply_hours', 'tariff'],
      selectedAlgorithms: ['random_forest', 'xgboost', 'linear_regression'],
      experimentIds: [],
      literatureReview: '',
      conclusions: '',
      recommendations: 'اعتماد قياس دوري للعدادات الذكية لتقليص فجوات البيانات وتحسين موثوقية التوقعات.',
      limitations: 'تستند هذه الدراسة التجريبية إلى مجموعة المستوى الأول الاختبارية ويجب استبدالها ببيانات فعلية في المستوى الثاني.',
      references: [],
      language: 'ar',
      ownerId: 'demo_system',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);

  const [organizations, setOrganizations] = useState<Organization[]>(INITIAL_DEMO_ORGS);
  const [activeOrgId, setActiveOrgId] = useState<string>('all');
  const [periodicJobs, setPeriodicJobs] = useState<PeriodicForecastJob[]>(INITIAL_DEMO_JOBS);
  const [thresholds, setThresholds] = useState<AlertThresholds>(DEFAULT_THRESHOLDS);
  const [resolvedAlertIds, setResolvedAlertIds] = useState<Set<string>>(new Set());
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [usersDirectory, setUsersDirectory] = useState<UserProfile[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast((curr) => (curr?.message === message ? null : curr)), 4500);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  // Pre-train all 3 models once on Tier 1 Demo dataset so the dashboard is immediately live & real
  useEffect(() => {
    if (demoModels.length > 0 || demoRecords.length < 24) return;
    try {
      const rf = trainModelPipeline(demoRecords, {
        algorithm: 'random_forest',
        datasetId: DEMO_DATASET_META.id,
        tier: 'tier1_demo',
        trainRatio: 0.7,
        valRatio: 0.15,
        nEstimators: 26,
        maxDepth: 6,
      });
      const xgb = trainModelPipeline(demoRecords, {
        algorithm: 'xgboost',
        datasetId: DEMO_DATASET_META.id,
        tier: 'tier1_demo',
        trainRatio: 0.7,
        valRatio: 0.15,
        nEstimators: 45,
        maxDepth: 4,
        learningRate: 0.12,
      });
      const lr = trainModelPipeline(demoRecords, {
        algorithm: 'linear_regression',
        datasetId: DEMO_DATASET_META.id,
        tier: 'tier1_demo',
        trainRatio: 0.7,
        valRatio: 0.15,
        ridgeLambda: 1.0,
      });
      const list = [rf, xgb, lr];
      setDemoModels(list);
      const best = [...list].sort((a, b) => a.metrics.rmse - b.metrics.rmse)[0];
      setSelectedModelId(best.id);
      setDemoForecast(generateForecast({ model: best, records: demoRecords, horizon: '7d', scope: 'all', targetValue: '' }));
    } catch (e) {
      console.error('Demo model initialization error:', e);
    }
  }, [demoModels.length, demoRecords]);

  // Firebase Auth listener + load persisted Firestore data for authenticated user
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const userRef = doc(db, 'users', user.uid);
          const snap = await getDoc(userRef);
          const isSuper = user.email === SUPER_ADMIN_EMAIL && user.emailVerified;
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            setUserProfile({ ...data, uid: user.uid, email: user.email ?? data.email ?? '' });
          } else {
            const role: UserRole = isSuper ? 'super_admin' : 'researcher';
            const profilePayload = {
              uid: user.uid,
              displayName: user.displayName ?? user.email?.split('@')[0] ?? 'User',
              email: user.email ?? '',
              role,
              active: true,
              preferredLanguage: language,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, profilePayload);
            setUserProfile({
              uid: user.uid,
              displayName: profilePayload.displayName,
              email: profilePayload.email,
              role,
              active: true,
              preferredLanguage: language,
            });
          }

          // Load user's real datasets (bounded query)
          const dsQ = query(collection(db, 'datasets'), where('ownerId', '==', user.uid), limit(25));
          const dsSnap = await getDocs(dsQ);
          const loadedDs: DatasetMeta[] = dsSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? d.id),
              tier: (data.tier as OperatingTier) ?? 'tier2_research',
              sourceType: (data.sourceType as DatasetMeta['sourceType']) ?? 'manual',
              recordCount: Number(data.recordCount ?? 0),
              qualityScore: Number(data.qualityScore ?? 0),
              ownerId: String(data.ownerId ?? user.uid),
              organizationId: data.organizationId ? String(data.organizationId) : undefined,
              isDemo: false,
              createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
              updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
            };
          });
          setRealDatasets(loadedDs);

          // PostgreSQL is the operational source of truth. Migrate legacy Firestore
          // records once when the selected PostgreSQL dataset is still empty.
          if (loadedDs.length > 0) {
            try {
              const apiRecords = await fetchEnergyRecords(user, loadedDs[0].id);
              if (apiRecords.length > 0) {
                setRealRecords(apiRecords);
              } else {
                const recQ = query(
                  collection(db, 'datasets', loadedDs[0].id, 'records'),
                  where('ownerId', '==', user.uid),
                  limit(400)
                );
                const recSnap = await getDocs(recQ);
                const legacy = recSnap.docs.map((r) => r.data() as ConsumptionRecord);
                if (legacy.length > 0 && user.emailVerified) {
                  await bulkCreateEnergyRecords(user, legacy);
                }
                setRealRecords(legacy);
              }
            } catch (apiError) {
              console.warn('PostgreSQL API unavailable; loading legacy Firestore records temporarily.', apiError);
              const recQ = query(
                collection(db, 'datasets', loadedDs[0].id, 'records'),
                where('ownerId', '==', user.uid),
                limit(400)
              );
              const recSnap = await getDocs(recQ);
              setRealRecords(recSnap.docs.map((r) => r.data() as ConsumptionRecord));
            }
          }

          // Load user's saved experiments
          const expQ = query(collection(db, 'experiments'), where('ownerId', '==', user.uid), limit(40));
          const expSnap = await getDocs(expQ);
          const loadedExps: TrainedModel[] = expSnap.docs.map((e) => {
            const data = e.data();
            return {
              id: e.id,
              datasetId: String(data.datasetId ?? ''),
              algorithm: (data.algorithm as AlgorithmType) ?? 'random_forest',
              modelVersion: String(data.modelVersion ?? 'v1'),
              tier: (data.tier as OperatingTier) ?? 'tier2_research',
              hyperparameters: {},
              trainPeriod: String(data.trainPeriod ?? '-'),
              valPeriod: String(data.valPeriod ?? '-'),
              testPeriod: String(data.testPeriod ?? '-'),
              trainCount: 0,
              valCount: 0,
              testCount: 0,
              metrics: {
                mae: Number(data.mae ?? 0),
                mse: Number(data.mse ?? 0),
                rmse: Number(data.rmse ?? 0),
                mape: Number(data.mape ?? 0),
                r2: Number(data.r2 ?? 0),
                zeroSkippedCount: 0,
              },
              valMetrics: { mae: 0, mse: 0, rmse: 0, mape: 0, r2: 0, zeroSkippedCount: 0 },
              featureImportance: [],
              testPredictions: [],
              trainedAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
              artifactRef: `firestore/experiments/${e.id}`,
              notes: data.notes ? String(data.notes) : undefined,
            };
          });
          setRealModels(loadedExps);
          try {
            const pythonRuns = await listEnergyTraining(user);
            const pythonModels: TrainedModel[] = pythonRuns
              .filter((run) => run.status === 'completed' && !!run.result)
              .map((run) => {
                const result = run.result as any;
                const m = result.metrics ?? {};
                return {
                  id: run.id,
                  datasetId: run.dataset_id,
                  algorithm: run.algorithm as AlgorithmType,
                  modelVersion: `python-${run.id.slice(0, 8)}`,
                  tier: 'tier2_research' as OperatingTier,
                  hyperparameters: {},
                  trainPeriod: `${result.train_start ?? '-'} — ${result.train_end ?? '-'}`,
                  valPeriod: 'Not separately evaluated',
                  testPeriod: `${result.test_start ?? '-'} — ${result.test_end ?? '-'}`,
                  trainCount: Number(result.train_count ?? 0),
                  valCount: 0,
                  testCount: Number(result.test_count ?? 0),
                  metrics: { mae: Number(m.mae ?? 0), mse: Number(m.mse ?? 0), rmse: Number(m.rmse ?? 0), mape: Number(m.mape ?? 0), r2: Number(m.r2 ?? 0), zeroSkippedCount: Number(m.zero_skipped_count ?? 0) },
                  valMetrics: { mae: Number(m.mae ?? 0), mse: Number(m.mse ?? 0), rmse: Number(m.rmse ?? 0), mape: Number(m.mape ?? 0), r2: Number(m.r2 ?? 0), zeroSkippedCount: Number(m.zero_skipped_count ?? 0) },
                  featureImportance: Array.isArray(result.feature_importance) ? result.feature_importance.map((item: any) => ({ feature: String(item.feature), labelAr: String(item.feature), labelEn: String(item.feature), importance: Number(item.importance) })) : [],
                  testPredictions: [],
                  trainedAt: run.created_at,
                  artifactRef: run.artifact_uri ?? '',
                  residualStd: Number(result.residual_std ?? 0),
                  featureNames: Array.isArray(result.feature_names) ? result.feature_names : [],
                };
              });
            if (pythonModels.length) {
              const pythonIds = new Set(pythonModels.map((model) => model.id));
              setRealModels((prev) => [...pythonModels, ...prev.filter((model) => !pythonIds.has(model.id))]);
            }
          } catch (apiError) {
            console.warn('Python ML training history unavailable.', apiError);
          }

          // Load organizations if present
          const orgQ = query(collection(db, 'organizations'), where('ownerId', '==', user.uid), limit(25));
          const orgSnap = await getDocs(orgQ);
          if (!orgSnap.empty) {
            const loadedOrgs = orgSnap.docs.map((o) => {
              const data = o.data();
              return {
                id: o.id,
                nameAr: String(data.nameAr ?? ''),
                nameEn: String(data.nameEn ?? ''),
                providerType: data.providerType,
                province: String(data.province ?? ''),
                ownerId: String(data.ownerId ?? user.uid),
                createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
                updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
              } as Organization;
            });
            setOrganizations((prev) => {
              const ids = new Set(prev.map((x) => x.id));
              return [...prev, ...loadedOrgs.filter((x) => !ids.has(x.id))];
            });
          }

          // Load research projects
          const rpQ = query(collection(db, 'research_projects'), where('ownerId', '==', user.uid), limit(25));
          const rpSnap = await getDocs(rpQ);
          if (!rpSnap.empty) {
            const loadedRp = rpSnap.docs.map((p) => {
              const d = p.data();
              return {
                id: p.id,
                title: String(d.title ?? ''),
                objectives: String(d.objectives ?? ''),
                questions: String(d.questions ?? ''),
                hypotheses: String(d.hypotheses ?? ''),
                datasetId: '',
                selectedVariables: ['prev_1', 'temperature', 'supply_hours'],
                selectedAlgorithms: ['random_forest', 'xgboost', 'linear_regression'],
                experimentIds: [],
                literatureReview: '',
                conclusions: String(d.conclusions ?? ''),
                recommendations: '',
                limitations: '',
                references: [],
                language: (d.language as Language) ?? 'ar',
                ownerId: String(d.ownerId ?? user.uid),
                createdAt: d.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
                updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
              } as ResearchProject;
            });
            setResearchProjects((prev) => {
              const ids = new Set(loadedRp.map((x) => x.id));
              return [...loadedRp, ...prev.filter((x) => !ids.has(x.id))];
            });
          }

          // If admin, load users directory for RBAC panel
          if (isSuper) {
            const uSnap = await getDocs(query(collection(db, 'users'), limit(50)));
            setUsersDirectory(uSnap.docs.map((d) => d.data() as UserProfile));
          }
        } catch (err) {
          console.error('Firebase hydration warning:', err);
        }
      } else {
        setUserProfile(null);
        setRealDatasets([]);
        setRealRecords([]);
        setRealModels([]);
        setUsersDirectory([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [language]);

  const isAdmin = useMemo(
    () =>
      userProfile?.role === 'super_admin' ||
      userProfile?.role === 'system_admin' ||
      (firebaseUser?.email === SUPER_ADMIN_EMAIL && Boolean(firebaseUser?.emailVerified)),
    [userProfile, firebaseUser]
  );

  const setTier = useCallback(
    (next: OperatingTier) => {
      setTierState(next);
      if (next === 'tier1_demo') {
        setActiveDatasetId(demoDatasets[0]?.id ?? DEMO_DATASET_META.id);
        const best = [...demoModels].sort((a, b) => a.metrics.rmse - b.metrics.rmse)[0];
        if (best) setSelectedModelId(best.id);
      } else {
        setActiveDatasetId(realDatasets[0]?.id ?? '');
        const best = [...realModels].sort((a, b) => a.metrics.rmse - b.metrics.rmse)[0];
        setSelectedModelId(best?.id ?? '');
      }
    },
    [demoDatasets, demoModels, realDatasets, realModels]
  );

  const logAction = useCallback(
    (action: string, targetType: string, targetId?: string) => {
      const entry: AuditLogItem = {
        id: `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        actorUid: firebaseUser?.uid ?? 'demo_visitor',
        actorEmail: firebaseUser?.email ?? 'trial-session',
        action,
        targetType,
        targetId,
        tier,
        createdAt: new Date().toISOString(),
      };
      setAuditLogs((prev) => [entry, ...prev].slice(0, 100));

      if (firebaseUser && firebaseUser.emailVerified) {
        const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_');
        setDoc(doc(db, 'audit_logs', safeId), {
          id: safeId,
          actorUid: firebaseUser.uid,
          action: action.slice(0, 120),
          targetType: targetType.slice(0, 60),
          targetId: (targetId ?? '').slice(0, 128),
          tier,
          createdAt: serverTimestamp(),
        }).catch((err) => console.warn('Audit log write skipped:', err));
      }
    },
    [firebaseUser, tier]
  );

  const signInGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
      showToast('success', language === 'ar' ? 'تم تسجيل الدخول بنجاح.' : 'Signed in successfully.');
    } catch (err) {
      showToast(
        'error',
        language === 'ar'
          ? `تعذر تسجيل الدخول: ${(err as Error).message}`
          : `Sign-in failed: ${(err as Error).message}`
      );
    }
  }, [language, showToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setTierState('tier1_demo');
    showToast('info', language === 'ar' ? 'تم تسجيل الخروج والعودة إلى الوضع التجريبي.' : 'Signed out. Switched to Trial Mode.');
  }, [language, showToast]);

  const datasets = tier === 'tier1_demo' ? demoDatasets : realDatasets;
  const records = tier === 'tier1_demo' ? demoRecords : realRecords;
  const models = tier === 'tier1_demo' ? demoModels : realModels;
  const forecast = tier === 'tier1_demo' ? demoForecast : realForecast;

  const qualityReport = useMemo(() => evaluateDataQuality(records), [records]);

  const bestModel = useMemo(() => {
    if (models.length === 0) return null;
    return [...models].sort((a, b) => a.metrics.rmse - b.metrics.rmse)[0];
  }, [models]);

  const alerts = useMemo(() => {
    const raw = evaluateSystemAlerts({
      records,
      quality: qualityReport,
      models,
      thresholds,
      ownerId: firebaseUser?.uid ?? 'demo_system',
    });
    return raw.map((a) => ({ ...a, resolved: resolvedAlertIds.has(a.id) }));
  }, [records, qualityReport, models, thresholds, firebaseUser, resolvedAlertIds]);

  const toggleAlertResolved = useCallback((id: string) => {
    setResolvedAlertIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const ensureRealDataset = useCallback(
    async (name: string, sourceType: 'manual' | 'csv' | 'xlsx') => {
      if (realDatasets.length > 0 && activeDatasetId) return activeDatasetId;
      const newId = `ds_${Date.now()}`;
      const meta: DatasetMeta = {
        id: newId,
        name,
        tier,
        sourceType,
        recordCount: 0,
        qualityScore: 100,
        ownerId: firebaseUser?.uid ?? 'local_session',
        organizationId: activeOrgId !== 'all' ? activeOrgId : undefined,
        isDemo: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setRealDatasets((prev) => [meta, ...prev]);
      setActiveDatasetId(newId);

      if (firebaseUser && firebaseUser.emailVerified) {
        try {
          await setDoc(doc(db, 'datasets', newId), {
            id: newId,
            name: meta.name.slice(0, 180),
            tier,
            sourceType,
            recordCount: 0,
            qualityScore: 100,
            ownerId: firebaseUser.uid,
            ...(meta.organizationId ? { organizationId: meta.organizationId } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `datasets/${newId}`);
        }
      }
      return newId;
    },
    [realDatasets.length, activeDatasetId, tier, firebaseUser, activeOrgId]
  );

  const addRecord = useCallback(
    async (input: Omit<ConsumptionRecord, 'id' | 'datasetId' | 'createdAt'>) => {
      setIsBusy(true);
      try {
        const recId = `rec_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        if (tier === 'tier1_demo') {
          const rec: ConsumptionRecord = { ...input, id: recId, datasetId: DEMO_DATASET_META.id, createdAt: new Date().toISOString() };
          setDemoRecords((prev) => [rec, ...prev]);
          setDemoDatasets((prev) => prev.map((d) => d.id === DEMO_DATASET_META.id ? { ...d, recordCount: d.recordCount + 1 } : d));
          logAction('add_demo_record', 'consumption_record', recId);
          showToast('success', language === 'ar' ? 'تمت إضافة السجل التجريبي.' : 'Demo record added.');
          return;
        }
        if (!firebaseUser) throw new Error(language === 'ar' ? 'يرجى تسجيل الدخول لحفظ البيانات الفعلية.' : 'Sign in to save operational data.');
        const dsId = await ensureRealDataset('مجموعة البيانات البحثية الفعلية', 'manual');
        const rec: ConsumptionRecord = { ...input, id: recId, datasetId: dsId, ownerId: firebaseUser.uid, createdAt: new Date().toISOString() };
        await createEnergyRecord(firebaseUser, rec);
        setRealRecords((prev) => [rec, ...prev]);
        setRealDatasets((prev) => prev.map((d) => d.id === dsId ? { ...d, recordCount: d.recordCount + 1 } : d));
        logAction('add_real_record', 'consumption_record', recId);
        showToast('success', language === 'ar' ? 'تم حفظ السجل في PostgreSQL.' : 'Record saved to PostgreSQL.');
      } catch (err) {
        showToast('error', (err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [tier, ensureRealDataset, firebaseUser, logAction, showToast, language]
  );

  const updateRecord = useCallback(
    async (id: string, patch: Partial<ConsumptionRecord>) => {
      if (tier === 'tier1_demo') {
        setDemoRecords((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r));
        logAction('update_demo_record', 'consumption_record', id);
        return;
      }
      if (!firebaseUser) throw new Error('Sign in to update operational records.');
      await updateEnergyRecord(firebaseUser, id, patch);
      setRealRecords((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r));
      logAction('update_real_record', 'consumption_record', id);
    },
    [tier, firebaseUser, logAction]
  );

  const deleteRecord = useCallback(
    async (id: string) => {
      if (tier === 'tier1_demo') {
        setDemoRecords((prev) => prev.filter((r) => r.id !== id));
        logAction('delete_demo_record', 'consumption_record', id);
        return;
      }
      if (!firebaseUser) throw new Error('Sign in to delete operational records.');
      await deleteEnergyRecord(firebaseUser, id);
      setRealRecords((prev) => prev.filter((r) => r.id !== id));
      logAction('delete_real_record', 'consumption_record', id);
    },
    [tier, firebaseUser, logAction]
  );

  const importBulkRecords = useCallback(
    async (rows: ConsumptionRecord[], meta: { name: string; sourceType: 'csv' | 'xlsx' | 'manual'; fileName: string }) => {
      setIsBusy(true);
      try {
        const qr = evaluateDataQuality(rows);
        if (tier === 'tier1_demo') {
          const tagged = rows.map((r) => ({ ...r, datasetId: DEMO_DATASET_META.id }));
          setDemoRecords((prev) => [...tagged, ...prev]);
          setDemoDatasets((prev) => prev.map((d) => d.id === DEMO_DATASET_META.id ? { ...d, recordCount: d.recordCount + tagged.length, qualityScore: qr.qualityScore } : d));
        } else {
          if (!firebaseUser) throw new Error(language === 'ar' ? 'يرجى تسجيل الدخول لاستيراد البيانات الفعلية.' : 'Sign in to import operational data.');
          const dsId = await ensureRealDataset(meta.name, meta.sourceType);
          const tagged = rows.map((r) => ({ ...r, datasetId: dsId, ownerId: firebaseUser.uid }));
          for (let i = 0; i < tagged.length; i += 10000) await bulkCreateEnergyRecords(firebaseUser, tagged.slice(i, i + 10000));
          setRealRecords((prev) => [...tagged, ...prev]);
          setRealDatasets((prev) => prev.map((d) => d.id === dsId ? { ...d, name: meta.name, recordCount: d.recordCount + tagged.length, qualityScore: qr.qualityScore } : d));
          await updateDoc(doc(db, 'datasets', dsId), { recordCount: tagged.length, qualityScore: qr.qualityScore, updatedAt: serverTimestamp() });
        }
        setImportHistory((prev) => [{
          id: `hist_${Date.now()}`, datasetId: tier === 'tier1_demo' ? DEMO_DATASET_META.id : activeDatasetId,
          fileName: meta.fileName, sourceType: meta.sourceType, totalRows: rows.length,
          acceptedRows: qr.validRecords, flaggedRows: rows.length - qr.validRecords,
          qualityScore: qr.qualityScore, timestamp: new Date().toISOString(),
          actor: firebaseUser?.email ?? 'trial-session',
        }, ...prev]);
        logAction('import_bulk', 'dataset', meta.fileName);
        showToast('success', language === 'ar' ? `تم استيراد ${rows.length} سجل (جودة البيانات: ${qr.qualityScore}%).` : `Imported ${rows.length} records (quality: ${qr.qualityScore}%).`);
      } catch (err) {
        showToast('error', (err as Error).message);
      } finally {
        setIsBusy(false);
      }
    },
    [tier, ensureRealDataset, firebaseUser, activeDatasetId, logAction, showToast, language]
  );

  const trainAlgorithm = useCallback(
    async (params: {
      algorithm: AlgorithmType;
      trainRatio: number;
      valRatio: number;
      nEstimators?: number;
      maxDepth?: number;
      learningRate?: number;
      ridgeLambda?: number;
      regLambda?: number;
      notes?: string;
    }): Promise<TrainedModel> => {
      setIsBusy(true);
      try {
        const dsId = tier === 'tier1_demo' ? DEMO_DATASET_META.id : activeDatasetId || `ds_${Date.now()}`;
        if (tier !== 'tier1_demo') {
          if (!firebaseUser) throw new Error(language === 'ar' ? 'يرجى تسجيل الدخول لتدريب النماذج الفعلية.' : 'Sign in to train production models.');
          const queued = await queueEnergyTraining(firebaseUser, dsId, {
            algorithm: params.algorithm,
            test_ratio: Math.max(0.1, Math.min(0.45, 1 - params.trainRatio)),
            n_estimators: params.nEstimators,
            max_depth: params.maxDepth,
            learning_rate: params.learningRate,
          });
          let status = await getEnergyTraining(firebaseUser, queued.id);
          const deadline = Date.now() + 10 * 60 * 1000;
          while (status.status === 'queued' || status.status === 'running') {
            if (Date.now() > deadline) throw new Error(language === 'ar' ? 'انتهت مهلة انتظار التدريب. تحقق من حالة المهمة لاحقاً.' : 'Training timed out. Check the job status later.');
            await new Promise((resolve) => setTimeout(resolve, 2000));
            status = await getEnergyTraining(firebaseUser, queued.id);
          }
          if (status.status !== 'completed' || !status.result) throw new Error(status.error || 'Python ML training failed.');
          const result = status.result as any;
          const metrics = result.metrics ?? { mae: 0, mse: 0, rmse: 0, mape: 0, r2: 0, zero_skipped_count: 0 };
          const model: TrainedModel = {
            id: queued.id,
            datasetId: dsId,
            algorithm: params.algorithm,
            modelVersion: `python-${queued.id.slice(0, 8)}`,
            tier,
            hyperparameters: { nEstimators: params.nEstimators ?? 200, maxDepth: params.maxDepth ?? 8, learningRate: params.learningRate ?? 0.05 },
            trainPeriod: `${result.train_start ?? '-'} — ${result.train_end ?? '-'}`,
            valPeriod: 'Not separately evaluated',
            testPeriod: `${result.test_start ?? '-'} — ${result.test_end ?? '-'}`,
            trainCount: Number(result.train_count ?? 0),
            valCount: 0,
            testCount: Number(result.test_count ?? 0),
            metrics: { mae: Number(metrics.mae ?? 0), mse: Number(metrics.mse ?? 0), rmse: Number(metrics.rmse ?? 0), mape: Number(metrics.mape ?? 0), r2: Number(metrics.r2 ?? 0), zeroSkippedCount: Number(metrics.zero_skipped_count ?? 0) },
            valMetrics: { mae: Number(metrics.mae ?? 0), mse: Number(metrics.mse ?? 0), rmse: Number(metrics.rmse ?? 0), mape: Number(metrics.mape ?? 0), r2: Number(metrics.r2 ?? 0), zeroSkippedCount: Number(metrics.zero_skipped_count ?? 0) },
            featureImportance: Array.isArray(result.feature_importance) ? result.feature_importance.map((item: any) => ({ feature: String(item.feature), labelAr: String(item.feature), labelEn: String(item.feature), importance: Number(item.importance) })) : [],
            testPredictions: [],
            trainedAt: new Date().toISOString(),
            artifactRef: status.artifact_uri ?? '',
            residualStd: Number(result.residual_std ?? 0),
            featureNames: Array.isArray(result.feature_names) ? result.feature_names : [],
            notes: params.notes,
          };
          setRealModels((prev) => [model, ...prev]);
          setSelectedModelId(model.id);
          logAction('train_model_python', 'experiment', model.id);
          showToast('success', language === 'ar' ? `اكتمل تدريب ${params.algorithm} عبر Python ML — RMSE=${model.metrics.rmse.toFixed(3)}` : `Python ML training completed — RMSE=${model.metrics.rmse.toFixed(3)}`);
          return model;
        }
        const model = trainModelPipeline(records, { ...params, datasetId: dsId, tier });

        if (tier === 'tier1_demo') {
          setDemoModels((prev) => [model, ...prev]);
        } else {
          setRealModels((prev) => [model, ...prev]);
          if (firebaseUser && firebaseUser.emailVerified) {
            const safeId = model.id.replace(/[^a-zA-Z0-9_-]/g, '_');
            await setDoc(doc(db, 'experiments', safeId), {
              id: safeId,
              datasetId: dsId.replace(/[^a-zA-Z0-9_-]/g, '_'),
              algorithm: model.algorithm,
              modelVersion: model.modelVersion,
              mae: model.metrics.mae,
              mse: model.metrics.mse,
              rmse: model.metrics.rmse,
              mape: model.metrics.mape,
              r2: model.metrics.r2,
              tier,
              trainPeriod: model.trainPeriod.slice(0, 100),
              valPeriod: model.valPeriod.slice(0, 100),
              testPeriod: model.testPeriod.slice(0, 100),
              notes: (model.notes ?? '').slice(0, 1000),
              ownerId: firebaseUser.uid,
              createdAt: serverTimestamp(),
            }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `experiments/${safeId}`));
          }
        }
        setSelectedModelId(model.id);
        logAction('train_model', 'experiment', model.id);
        showToast(
          'success',
          language === 'ar'
            ? `اكتمل تدريب ${params.algorithm} — R²=${model.metrics.r2} · RMSE=${model.metrics.rmse}`
            : `Trained ${params.algorithm} — R²=${model.metrics.r2} · RMSE=${model.metrics.rmse}`
        );
        return model;
      } finally {
        setIsBusy(false);
      }
    },
    [tier, activeDatasetId, records, firebaseUser, logAction, showToast, language]
  );

  const runForecast = useCallback(
    async (horizon: ForecastHorizon, scope: ForecastTargetScope, targetValue: string, modelId?: string) => {
      const targetModel = models.find((m) => m.id === (modelId || selectedModelId)) ?? bestModel ?? models[0];
      if (!targetModel || records.length === 0) {
        showToast('error', language === 'ar' ? 'يرجى تدريب نموذج واحد على الأقل وتوفر بيانات استهلاك قبل التنبؤ.' : 'Please train at least one model with available data before forecasting.');
        return null;
      }
      if (tier === 'tier1_demo') {
        const res = generateForecast({ model: targetModel, records, horizon, scope, targetValue });
        setDemoForecast(res);
        logAction('run_forecast', 'forecast', `${targetModel.algorithm}_${horizon}`);
        return res;
      }
      if (!firebaseUser) {
        showToast('error', language === 'ar' ? 'يرجى تسجيل الدخول لإجراء التنبؤ الفعلي.' : 'Sign in to run operational forecasts.');
        return null;
      }
      if (targetModel.artifactRef.startsWith('firestore/')) {
        showToast('error', language === 'ar' ? 'هذا نموذج قديم محفوظ في Firebase. أعد تدريبه باستخدام محرك Python ML قبل التنبؤ.' : 'This is a legacy Firebase model. Retrain it with the Python ML engine before forecasting.');
        return null;
      }
      const hours: Record<ForecastHorizon, number> = { '24h': 24, '48h': 48, '7d': 168, '30d': 720, '3m': 2160, '6m': 4320, '12m': 8760 };
      setIsBusy(true);
      try {
        const response = await requestEnergyForecast(firebaseUser, {
          training_run_id: targetModel.id,
          horizon_hours: hours[horizon],
          scope,
          target_value: targetValue,
        });
        const values = response.points.map((p, index) => ({
          step: index + 1,
          label: new Date(p.timestamp).toLocaleString(language === 'ar' ? 'ar-IQ' : 'en-US'),
          predicted: p.predicted_kwh,
          lower: p.lower_kwh,
          upper: p.upper_kwh,
        }));
        const nums = values.map((p) => p.predicted);
        const total = nums.reduce((sum, value) => sum + value, 0);
        const res: ForecastResult = {
          id: response.id,
          modelId: targetModel.id,
          algorithm: targetModel.algorithm,
          horizon,
          scope,
          targetValue,
          points: values,
          totalExpectedKwh: total,
          peakDemandKwh: Math.max(...nums),
          minDemandKwh: Math.min(...nums),
          avgDemandKwh: total / Math.max(1, nums.length),
          metrics: targetModel.metrics,
          uncertaintyNoteAr: 'نطاقات التنبؤ مشتقة من تباين أخطاء الاختبار للنموذج؛ وقد تتسع عدم اليقينية مع زيادة الأفق.',
          uncertaintyNoteEn: 'Prediction intervals are derived from test residual variation; uncertainty generally grows with forecast horizon.',
        };
        setRealForecast(res);
        logAction('run_forecast_python', 'forecast', `${targetModel.algorithm}_${horizon}`);
        return res;
      } catch (err) {
        showToast('error', (err as Error).message);
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [models, selectedModelId, bestModel, records, tier, firebaseUser, logAction, showToast, language]
  );

  const saveResearchProject = useCallback(
    async (proj: Omit<ResearchProject, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const exists = researchProjects.some((p) => p.id === proj.id);
      const full: ResearchProject = {
        ...proj,
        ownerId: firebaseUser?.uid ?? 'demo_system',
        createdAt: now,
        updatedAt: now,
      };
      setResearchProjects((prev) => (exists ? prev.map((p) => (p.id === proj.id ? full : p)) : [full, ...prev]));

      if (firebaseUser && firebaseUser.emailVerified && tier !== 'tier1_demo') {
        const safeId = proj.id.replace(/[^a-zA-Z0-9_-]/g, '_');
        await setDoc(doc(db, 'research_projects', safeId), {
          id: safeId,
          title: proj.title.slice(0, 240),
          objectives: proj.objectives.slice(0, 2000),
          questions: proj.questions.slice(0, 2000),
          hypotheses: proj.hypotheses.slice(0, 2000),
          conclusions: proj.conclusions.slice(0, 3000),
          referencesText: proj.references
            .map((r) => `${r.authors} (${r.year}). ${r.title}. ${r.journal}. ${r.doiOrUrl}`)
            .join('\n')
            .slice(0, 4000),
          language: proj.language,
          ownerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.WRITE, `research_projects/${safeId}`));
      }
      logAction('save_research_project', 'research_project', proj.id);
      showToast('success', language === 'ar' ? 'تم حفظ المشروع البحثي.' : 'Research project saved.');
    },
    [researchProjects, firebaseUser, tier, logAction, showToast, language]
  );

  const deleteResearchProject = useCallback(
    async (id: string) => {
      setResearchProjects((prev) => prev.filter((p) => p.id !== id));
      logAction('delete_research_project', 'research_project', id);
    },
    [logAction]
  );

  const addOrganization = useCallback(
    async (org: Omit<Organization, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const id = `org_${Date.now()}`;
      const now = new Date().toISOString();
      const created: Organization = { ...org, id, ownerId: firebaseUser?.uid ?? 'demo_system', createdAt: now, updatedAt: now };
      setOrganizations((prev) => [created, ...prev]);

      if (firebaseUser && firebaseUser.emailVerified) {
        await setDoc(doc(db, 'organizations', id), {
          id,
          nameAr: org.nameAr.slice(0, 160),
          nameEn: org.nameEn.slice(0, 160),
          providerType: org.providerType,
          province: org.province.slice(0, 80),
          ownerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `organizations/${id}`));
      }
      logAction('create_organization', 'organization', id);
      showToast('success', language === 'ar' ? 'تمت إضافة المؤسسة / المزود.' : 'Organization added.');
    },
    [firebaseUser, logAction, showToast, language]
  );

  const addPeriodicJob = useCallback(
    (job: Omit<PeriodicForecastJob, 'id' | 'lastRunAt'>) => {
      const created: PeriodicForecastJob = {
        ...job,
        id: `job_${Date.now()}`,
        lastRunAt: new Date().toISOString(),
      };
      setPeriodicJobs((prev) => [created, ...prev]);
      logAction('create_periodic_job', 'forecast_job', created.id);
      showToast('success', language === 'ar' ? 'تم جدولة التنبؤ الدوري.' : 'Periodic forecast scheduled.');
    },
    [logAction, showToast, language]
  );

  const togglePeriodicJob = useCallback((id: string) => {
    setPeriodicJobs((prev) => prev.map((j) => (j.id === id ? { ...j, active: !j.active } : j)));
  }, []);

  const updateUserRole = useCallback(
    async (uid: string, role: UserRole) => {
      setUsersDirectory((prev) => prev.map((u) => (u.uid === uid ? { ...u, role } : u)));
      if (firebaseUser && isAdmin) {
        await updateDoc(doc(db, 'users', uid), { role, updatedAt: serverTimestamp() }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`)
        );
      }
      logAction('update_role', 'user', `${uid}:${role}`);
      showToast('success', language === 'ar' ? 'تم تحديث الصلاحية.' : 'Role updated.');
    },
    [firebaseUser, isAdmin, logAction, showToast, language]
  );

  const value: AppContextValue = {
    language,
    setLanguage,
    tier,
    setTier,
    firebaseUser,
    authReady,
    userProfile,
    isAdmin,
    signInGoogle,
    signOutUser,
    authModalOpen,
    setAuthModalOpen,
    datasets,
    activeDatasetId,
    setActiveDatasetId,
    records,
    qualityReport,
    importHistory,
    addRecord,
    updateRecord,
    deleteRecord,
    importBulkRecords,
    models,
    selectedModelId,
    setSelectedModelId,
    bestModel,
    trainAlgorithm,
    forecast,
    runForecast,
    researchProjects,
    saveResearchProject,
    deleteResearchProject,
    organizations,
    activeOrgId,
    setActiveOrgId,
    addOrganization,
    periodicJobs,
    addPeriodicJob,
    togglePeriodicJob,
    thresholds,
    setThresholds,
    alerts,
    toggleAlertResolved,
    auditLogs,
    logAction,
    usersDirectory,
    updateUserRole,
    toast,
    showToast,
    clearToast,
    isBusy,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
