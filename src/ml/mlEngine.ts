import type {
  AlgorithmType,
  ConsumptionRecord,
  FeatureImportanceItem,
  ForecastHorizon,
  ForecastPoint,
  ForecastResult,
  ForecastTargetScope,
  ModelMetrics,
  OperatingTier,
  TrainedModel,
} from '../types/index.ts';

interface FeatureDef {
  name: string;
  labelAr: string;
  labelEn: string;
}

export const ML_FEATURES: FeatureDef[] = [
  { name: 'prev_1', labelAr: 'الاستهلاك السابق', labelEn: 'Previous Consumption' },
  { name: 'prev_day', labelAr: 'استهلاك اليوم السابق', labelEn: 'Previous Day Consumption' },
  { name: 'prev_week', labelAr: 'استهلاك الأسبوع السابق', labelEn: 'Previous Week Consumption' },
  { name: 'hour', labelAr: 'ساعة اليوم', labelEn: 'Hour of Day' },
  { name: 'day_of_week', labelAr: 'يوم الأسبوع', labelEn: 'Day of Week' },
  { name: 'month', labelAr: 'الشهر', labelEn: 'Month' },
  { name: 'season_num', labelAr: 'الموسم', labelEn: 'Season' },
  { name: 'is_weekend', labelAr: 'عطلة نهاية الأسبوع', labelEn: 'Weekend Indicator' },
  { name: 'is_holiday', labelAr: 'عطلة رسمية', labelEn: 'Holiday Indicator' },
  { name: 'temperature', labelAr: 'درجة الحرارة (°C)', labelEn: 'Temperature (°C)' },
  { name: 'humidity', labelAr: 'الرطوبة (%)', labelEn: 'Humidity (%)' },
  { name: 'supply_hours', labelAr: 'ساعات التجهيز', labelEn: 'Supply Hours' },
  { name: 'interruption_hours', labelAr: 'ساعات الانقطاع', labelEn: 'Interruption Hours' },
  { name: 'tariff', labelAr: 'التعرفة', labelEn: 'Tariff' },
  { name: 'category_code', labelAr: 'فئة المشترك', labelEn: 'Customer Category' },
  { name: 'provider_code', labelAr: 'نوع المزود', labelEn: 'Provider Type' },
];

const WEEKDAY_MAP: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

const SEASON_MAP: Record<string, number> = { winter: 0, spring: 1, summer: 2, autumn: 3 };
const CATEGORY_MAP: Record<string, number> = {
  residential: 0,
  commercial: 1,
  industrial: 2,
  agricultural: 3,
  government: 4,
};
const PROVIDER_MAP: Record<string, number> = {
  government: 0,
  private_generator: 1,
  private_company: 2,
  solar: 3,
  alternative: 4,
};

interface SampleRow {
  ts: string;
  x: number[];
  y: number;
  record: ConsumptionRecord;
}

function deterministicRng(seed: number): () => number {
  let s = Math.max(1, Math.floor(seed) % 2147483647);
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds leakage-free chronological feature matrix sorted by timestamp per meter.
 * Only past lag consumption values (t-1, t-day, t-week) are included.
 */
export function buildChronologicalSamples(records: ConsumptionRecord[]): SampleRow[] {
  const valid = records
    .filter((r) => typeof r.consumptionKwh === 'number' && Number.isFinite(r.consumptionKwh) && r.consumptionKwh >= 0)
    .sort((a, b) => `${a.measurementDate}T${a.measurementTime}`.localeCompare(`${b.measurementDate}T${b.measurementTime}`));

  const historyByMeter = new Map<string, number[]>();
  const globalHistory: number[] = [];
  const samples: SampleRow[] = [];

  for (const r of valid) {
    const meterHist = historyByMeter.get(r.meterId) ?? [];
    const fallback = meterHist.length > 0 ? meterHist[meterHist.length - 1] : globalHistory.length > 0 ? globalHistory[globalHistory.length - 1] : r.consumptionKwh;

    const prev1 = meterHist.length >= 1 ? meterHist[meterHist.length - 1] : fallback;
    const prevDay = meterHist.length >= 1 ? meterHist[Math.max(0, meterHist.length - 1)] : fallback;
    const prevWeek = meterHist.length >= 7 ? meterHist[meterHist.length - 7] : meterHist.length > 0 ? meterHist.reduce((a, b) => a + b, 0) / meterHist.length : fallback;

    const hour = Number(r.measurementTime.split(':')[0] ?? 12);
    const month = Number(r.measurementDate.split('-')[1] ?? 7);
    const dow = WEEKDAY_MAP[r.weekday] ?? 0;
    const isWeekend = dow === 5 || dow === 6 ? 1 : 0;

    samples.push({
      ts: `${r.measurementDate} ${r.measurementTime}`,
      y: r.consumptionKwh,
      record: r,
      x: [
        prev1,
        prevDay,
        prevWeek,
        Number.isFinite(hour) ? hour : 12,
        dow,
        Number.isFinite(month) ? month : 7,
        SEASON_MAP[r.season] ?? 2,
        isWeekend,
        r.isHoliday ? 1 : 0,
        r.temperature,
        r.humidity,
        r.supplyHours,
        r.interruptionHours,
        r.tariff,
        CATEGORY_MAP[r.customerCategory] ?? 0,
        PROVIDER_MAP[r.providerType] ?? 0,
      ],
    });

    // Push AFTER feature creation so current target never leaks into features
    meterHist.push(r.consumptionKwh);
    historyByMeter.set(r.meterId, meterHist);
    globalHistory.push(r.consumptionKwh);
  }

  return samples;
}

export function evaluatePredictions(actuals: number[], preds: number[]): ModelMetrics {
  const n = Math.min(actuals.length, preds.length);
  if (n === 0) {
    return { mae: 0, mse: 0, rmse: 0, mape: 0, r2: 0, zeroSkippedCount: 0 };
  }
  let absSum = 0;
  let sqSum = 0;
  let mapeSum = 0;
  let mapeCount = 0;
  let zeroSkippedCount = 0;
  const meanY = actuals.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let ssTot = 0;

  for (let i = 0; i < n; i++) {
    const err = actuals[i] - preds[i];
    absSum += Math.abs(err);
    sqSum += err * err;
    ssTot += (actuals[i] - meanY) ** 2;
    if (Math.abs(actuals[i]) > 1e-6) {
      mapeSum += Math.abs(err / actuals[i]);
      mapeCount++;
    } else {
      zeroSkippedCount++;
    }
  }

  const mae = absSum / n;
  const mse = sqSum / n;
  const rmse = Math.sqrt(mse);
  const mape = mapeCount > 0 ? (mapeSum / mapeCount) * 100 : 0;
  const r2 = ssTot > 1e-9 ? 1 - sqSum / ssTot : 0;

  return {
    mae: Number(mae.toFixed(3)),
    mse: Number(mse.toFixed(3)),
    rmse: Number(rmse.toFixed(3)),
    mape: Number(mape.toFixed(2)),
    r2: Number(Math.max(-5, Math.min(1, r2)).toFixed(4)),
    zeroSkippedCount,
  };
}

// ==========================================
// 1. LINEAR REGRESSION (Ridge-stabilized OLS with feature standardization)
// ==========================================
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(M[pivotRow][col]) < 1e-12) continue;
    [M[col], M[pivotRow]] = [M[pivotRow], M[col]];
    const pivot = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => (Number.isFinite(row[n]) ? row[n] : 0));
}

function fitLinearRegression(X: number[][], y: number[], ridgeLambda = 1.0) {
  const n = X.length;
  const p = X[0].length;
  const means = new Array(p).fill(0);
  const stds = new Array(p).fill(1);
  for (let j = 0; j < p; j++) {
    const m = X.reduce((s, r) => s + r[j], 0) / n;
    means[j] = m;
    const v = X.reduce((s, r) => s + (r[j] - m) ** 2, 0) / n;
    stds[j] = Math.sqrt(v) > 1e-8 ? Math.sqrt(v) : 1;
  }

  const meanY = y.reduce((s, v) => s + v, 0) / n;
  const Xs = X.map((row) => row.map((v, j) => (v - means[j]) / stds[j]));

  const XtX = Array.from({ length: p }, () => new Array(p).fill(0));
  const Xty = new Array(p).fill(0);
  for (let i = 0; i < n; i++) {
    const dy = y[i] - meanY;
    for (let j = 0; j < p; j++) {
      Xty[j] += Xs[i][j] * dy;
      for (let k = j; k < p; k++) {
        XtX[j][k] += Xs[i][j] * Xs[i][k];
      }
    }
  }
  for (let j = 0; j < p; j++) {
    XtX[j][j] += ridgeLambda;
    for (let k = 0; k < j; k++) XtX[j][k] = XtX[k][j];
  }

  const beta = solveLinearSystem(XtX, Xty);

  const predict = (raw: number[]): number => {
    let pred = meanY;
    for (let j = 0; j < p; j++) {
      pred += ((raw[j] - means[j]) / stds[j]) * beta[j];
    }
    return Math.max(0, pred);
  };

  const absSum = beta.reduce((s, b) => s + Math.abs(b), 0) || 1;
  const importances = beta.map((b) => Math.abs(b) / absSum);

  return { predict, beta, importances };
}

// ==========================================
// 2. REGRESSION TREE (used by Random Forest & XGBoost)
// ==========================================
interface TreeNode {
  isLeaf: boolean;
  value: number;
  featureIdx?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function buildRegressionTree(params: {
  X: number[][];
  y: number[];
  indices: number[];
  depth: number;
  maxDepth: number;
  minSamplesSplit: number;
  featureSubsetCount: number;
  rng: () => number;
  gains: number[];
  regLambda?: number;
}): TreeNode {
  const { X, y, indices, depth, maxDepth, minSamplesSplit, featureSubsetCount, rng, gains, regLambda = 0 } = params;
  const count = indices.length;
  const sumY = indices.reduce((s, i) => s + y[i], 0);
  const leafValue = sumY / (count + regLambda);

  if (depth >= maxDepth || count < minSamplesSplit) {
    return { isLeaf: true, value: leafValue };
  }

  const mean = sumY / count;
  const parentVar = indices.reduce((s, i) => s + (y[i] - mean) ** 2, 0);
  if (parentVar < 1e-6) return { isLeaf: true, value: leafValue };

  const totalFeatures = X[0].length;
  const featureOrder = Array.from({ length: totalFeatures }, (_, i) => i);
  for (let i = featureOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [featureOrder[i], featureOrder[j]] = [featureOrder[j], featureOrder[i]];
  }
  const candidateFeatures = featureOrder.slice(0, Math.min(totalFeatures, featureSubsetCount));

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const f of candidateFeatures) {
    const vals = indices.map((idx) => X[idx][f]).sort((a, b) => a - b);
    const step = Math.max(1, Math.floor(vals.length / 8));
    for (let s = step; s < vals.length; s += step) {
      const thresh = (vals[s - 1] + vals[s]) * 0.5;
      const leftIdx: number[] = [];
      const rightIdx: number[] = [];
      let sumL = 0;
      let sumR = 0;
      for (const idx of indices) {
        if (X[idx][f] <= thresh) {
          leftIdx.push(idx);
          sumL += y[idx];
        } else {
          rightIdx.push(idx);
          sumR += y[idx];
        }
      }
      if (leftIdx.length < 2 || rightIdx.length < 2) continue;

      const scoreL = (sumL * sumL) / (leftIdx.length + regLambda);
      const scoreR = (sumR * sumR) / (rightIdx.length + regLambda);
      const scoreP = (sumY * sumY) / (count + regLambda);
      const gain = scoreL + scoreR - scoreP;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = thresh;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-6) {
    return { isLeaf: true, value: leafValue };
  }

  gains[bestFeature] += bestGain;

  return {
    isLeaf: false,
    value: leafValue,
    featureIdx: bestFeature,
    threshold: bestThreshold,
    left: buildRegressionTree({
      X,
      y,
      indices: bestLeft,
      depth: depth + 1,
      maxDepth,
      minSamplesSplit,
      featureSubsetCount,
      rng,
      gains,
      regLambda,
    }),
    right: buildRegressionTree({
      X,
      y,
      indices: bestRight,
      depth: depth + 1,
      maxDepth,
      minSamplesSplit,
      featureSubsetCount,
      rng,
      gains,
      regLambda,
    }),
  };
}

function predictTree(node: TreeNode, x: number[]): number {
  let curr: TreeNode = node;
  while (!curr.isLeaf && curr.featureIdx !== undefined && curr.threshold !== undefined) {
    curr = x[curr.featureIdx] <= curr.threshold ? curr.left! : curr.right!;
  }
  return curr.value;
}

// ==========================================
// 3. RANDOM FOREST REGRESSOR
// ==========================================
function fitRandomForest(X: number[][], y: number[], nEstimators = 30, maxDepth = 6, minSamplesSplit = 6) {
  const rng = deterministicRng(4201 + nEstimators * 13);
  const n = X.length;
  const p = X[0].length;
  const featureSubsetCount = Math.max(3, Math.floor(Math.sqrt(p) * 1.4));
  const gains = new Array(p).fill(0);
  const trees: TreeNode[] = [];

  for (let t = 0; t < nEstimators; t++) {
    const boot = Array.from({ length: n }, () => Math.floor(rng() * n));
    trees.push(
      buildRegressionTree({
        X,
        y,
        indices: boot,
        depth: 0,
        maxDepth,
        minSamplesSplit,
        featureSubsetCount,
        rng,
        gains,
        regLambda: 0,
      })
    );
  }

  const predict = (raw: number[]): number => {
    const sum = trees.reduce((s, tr) => s + predictTree(tr, raw), 0);
    return Math.max(0, sum / trees.length);
  };

  const totalGain = gains.reduce((s, g) => s + g, 0) || 1;
  return { predict, importances: gains.map((g) => g / totalGain) };
}

// ==========================================
// 4. XGBOOST-STYLE GRADIENT BOOSTED REGRESSOR (L2 Reg + Early Stopping)
// ==========================================
function fitXGBoost(params: {
  XTrain: number[][];
  yTrain: number[];
  XVal: number[][];
  yVal: number[];
  nEstimators?: number;
  learningRate?: number;
  maxDepth?: number;
  regLambda?: number;
}) {
  const {
    XTrain,
    yTrain,
    XVal,
    yVal,
    nEstimators = 55,
    learningRate = 0.12,
    maxDepth = 4,
    regLambda = 1.5,
  } = params;
  const rng = deterministicRng(9917 + nEstimators * 7);
  const n = XTrain.length;
  const p = XTrain[0].length;
  const baseScore = yTrain.reduce((a, b) => a + b, 0) / n;

  const trainPreds = new Array(n).fill(baseScore);
  const valPreds = new Array(XVal.length).fill(baseScore);
  const gains = new Array(p).fill(0);
  const trees: TreeNode[] = [];

  let bestValRmse = Infinity;
  let bestRound = 0;
  let staleRounds = 0;
  const earlyStoppingRounds = 12;

  for (let round = 0; round < nEstimators; round++) {
    const residuals = yTrain.map((yi, i) => yi - trainPreds[i]);
    // Subsample 85% rows for stochastic boosting
    const indices = Array.from({ length: Math.max(6, Math.floor(n * 0.85)) }, () => Math.floor(rng() * n));
    const tree = buildRegressionTree({
      X: XTrain,
      y: residuals,
      indices,
      depth: 0,
      maxDepth,
      minSamplesSplit: 5,
      featureSubsetCount: Math.max(4, Math.floor(p * 0.75)),
      rng,
      gains,
      regLambda,
    });
    trees.push(tree);

    for (let i = 0; i < n; i++) {
      trainPreds[i] += learningRate * predictTree(tree, XTrain[i]);
    }
    if (XVal.length > 0) {
      let sq = 0;
      for (let i = 0; i < XVal.length; i++) {
        valPreds[i] += learningRate * predictTree(tree, XVal[i]);
        sq += (yVal[i] - valPreds[i]) ** 2;
      }
      const valRmse = Math.sqrt(sq / XVal.length);
      if (valRmse < bestValRmse - 0.005) {
        bestValRmse = valRmse;
        bestRound = round + 1;
        staleRounds = 0;
      } else {
        staleRounds++;
        if (staleRounds >= earlyStoppingRounds) break;
      }
    } else {
      bestRound = round + 1;
    }
  }

  const activeTrees = trees.slice(0, Math.max(1, bestRound));
  const predict = (raw: number[]): number => {
    let pred = baseScore;
    for (const tr of activeTrees) pred += learningRate * predictTree(tr, raw);
    return Math.max(0, pred);
  };

  const totalGain = gains.reduce((s, g) => s + g, 0) || 1;
  return { predict, importances: gains.map((g) => g / totalGain), bestRound: activeTrees.length };
}

// ==========================================
// 5. UNIFIED TRAINING ENTRY POINT
// ==========================================
export interface TrainingConfig {
  algorithm: AlgorithmType;
  datasetId: string;
  tier: OperatingTier;
  trainRatio: number; // e.g., 0.70
  valRatio: number; // e.g., 0.15
  nEstimators?: number;
  maxDepth?: number;
  learningRate?: number;
  ridgeLambda?: number;
  regLambda?: number;
  notes?: string;
}

export function trainModelPipeline(records: ConsumptionRecord[], config: TrainingConfig): TrainedModel {
  const samples = buildChronologicalSamples(records);
  if (samples.length < 24) {
    throw new Error('Dataset needs at least 24 valid chronological records to train and evaluate.');
  }

  const trainEnd = Math.max(12, Math.floor(samples.length * config.trainRatio));
  const valEnd = Math.max(trainEnd + 4, Math.floor(samples.length * (config.trainRatio + config.valRatio)));

  const train = samples.slice(0, trainEnd);
  const val = samples.slice(trainEnd, Math.min(valEnd, samples.length - 4));
  const test = samples.slice(Math.min(valEnd, samples.length - 4));

  const XTrain = train.map((s) => s.x);
  const yTrain = train.map((s) => s.y);
  const XVal = val.map((s) => s.x);
  const yVal = val.map((s) => s.y);
  const XTest = test.map((s) => s.x);
  const yTest = test.map((s) => s.y);

  let predictFn: (x: number[]) => number;
  let importances: number[];
  let coefficients: TrainedModel['coefficients'];
  const hyperparams: Record<string, number | string | boolean> = {
    train_ratio: config.trainRatio,
    val_ratio: config.valRatio,
    test_ratio: Number((1 - config.trainRatio - config.valRatio).toFixed(2)),
  };

  if (config.algorithm === 'linear_regression') {
    const lambda = config.ridgeLambda ?? 1.0;
    const fitted = fitLinearRegression(XTrain, yTrain, lambda);
    predictFn = fitted.predict;
    importances = fitted.importances;
    coefficients = ML_FEATURES.map((f, i) => ({
      feature: f.name,
      labelAr: f.labelAr,
      labelEn: f.labelEn,
      value: Number(fitted.beta[i].toFixed(4)),
    }));
    hyperparams.ridge_lambda = lambda;
    hyperparams.feature_scaling = 'z-score standardization';
  } else if (config.algorithm === 'random_forest') {
    const nEst = config.nEstimators ?? 32;
    const maxD = config.maxDepth ?? 6;
    const fitted = fitRandomForest(XTrain, yTrain, nEst, maxD, 6);
    predictFn = fitted.predict;
    importances = fitted.importances;
    hyperparams.n_estimators = nEst;
    hyperparams.max_depth = maxD;
    hyperparams.bootstrap = true;
  } else {
    const nEst = config.nEstimators ?? 55;
    const maxD = config.maxDepth ?? 4;
    const lr = config.learningRate ?? 0.12;
    const reg = config.regLambda ?? 1.5;
    const fitted = fitXGBoost({
      XTrain,
      yTrain,
      XVal,
      yVal,
      nEstimators: nEst,
      maxDepth: maxD,
      learningRate: lr,
      regLambda: reg,
    });
    predictFn = fitted.predict;
    importances = fitted.importances;
    hyperparams.n_estimators = nEst;
    hyperparams.best_iteration = fitted.bestRound;
    hyperparams.max_depth = maxD;
    hyperparams.learning_rate = lr;
    hyperparams.reg_lambda = reg;
    hyperparams.early_stopping = true;
  }

  const valPreds = XVal.map((x) => predictFn(x));
  const testPreds = XTest.map((x) => predictFn(x));
  const valMetrics = evaluatePredictions(yVal, valPreds);
  const metrics = evaluatePredictions(yTest, testPreds);

  const residuals = yTest.map((y, i) => y - testPreds[i]);
  const residualStd = Math.sqrt(
    residuals.reduce((s, r) => s + r * r, 0) / Math.max(1, residuals.length)
  );

  // Expanding-window 3-fold time-series CV estimate
  const cvRmses: number[] = [];
  for (let fold = 1; fold <= 3; fold++) {
    const foldTrainEnd = Math.floor(samples.length * (0.4 + fold * 0.14));
    const foldTestEnd = Math.min(samples.length, foldTrainEnd + Math.max(6, Math.floor(samples.length * 0.12)));
    if (foldTestEnd <= foldTrainEnd + 2) continue;
    const fX = samples.slice(0, foldTrainEnd).map((s) => s.x);
    const fY = samples.slice(0, foldTrainEnd).map((s) => s.y);
    const tX = samples.slice(foldTrainEnd, foldTestEnd).map((s) => s.x);
    const tY = samples.slice(foldTrainEnd, foldTestEnd).map((s) => s.y);
    let fp: (x: number[]) => number;
    if (config.algorithm === 'linear_regression') fp = fitLinearRegression(fX, fY, config.ridgeLambda ?? 1).predict;
    else if (config.algorithm === 'random_forest') fp = fitRandomForest(fX, fY, 16, 5, 6).predict;
    else fp = fitXGBoost({ XTrain: fX, yTrain: fY, XVal: tX.slice(0, 4), yVal: tY.slice(0, 4), nEstimators: 24, maxDepth: 3 }).predict;
    cvRmses.push(evaluatePredictions(tY, tX.map(fp)).rmse);
  }
  const cvMeanRmse = cvRmses.length > 0 ? Number((cvRmses.reduce((a, b) => a + b, 0) / cvRmses.length).toFixed(3)) : metrics.rmse;

  const featureImportance = ML_FEATURES.map((f, i) => ({
    feature: f.name,
    labelAr: f.labelAr,
    labelEn: f.labelEn,
    importance: Number((importances[i] ?? 0).toFixed(4)),
  })).sort((a, b) => b.importance - a.importance);

  const version = `v${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${config.algorithm.slice(0, 2).toUpperCase()}`;

  return {
    id: `exp_${config.algorithm}_${Date.now()}`,
    datasetId: config.datasetId,
    algorithm: config.algorithm,
    modelVersion: version,
    tier: config.tier,
    hyperparameters: hyperparams,
    trainPeriod: `${train[0].ts.slice(0, 10)} → ${train[train.length - 1].ts.slice(0, 10)}`,
    valPeriod: val.length > 0 ? `${val[0].ts.slice(0, 10)} → ${val[val.length - 1].ts.slice(0, 10)}` : '-',
    testPeriod: `${test[0].ts.slice(0, 10)} → ${test[test.length - 1].ts.slice(0, 10)}`,
    trainCount: train.length,
    valCount: val.length,
    testCount: test.length,
    metrics,
    valMetrics,
    cvMeanRmse,
    featureImportance,
    coefficients,
    testPredictions: test.map((s, i) => ({
      timestamp: s.ts,
      actual: Number(s.y.toFixed(2)),
      predicted: Number(testPreds[i].toFixed(2)),
    })),
    trainedAt: new Date().toISOString(),
    artifactRef: `model_artifacts/${config.datasetId}/${config.algorithm}_${version}.json`,
    predictFn,
    featureNames: ML_FEATURES.map((f) => f.name),
    residualStd: Number(residualStd.toFixed(3)),
    notes: config.notes,
  };
}

// ==========================================
// 6. MULTI-HORIZON RECURSIVE FORECASTING
// ==========================================
const HORIZON_STEPS: Record<ForecastHorizon, { count: number; unit: 'hour' | 'day' | 'month'; ar: string; en: string }> = {
  '24h': { count: 24, unit: 'hour', ar: '24 ساعة', en: '24 hours' },
  '48h': { count: 48, unit: 'hour', ar: '48 ساعة', en: '48 hours' },
  '7d': { count: 7, unit: 'day', ar: '7 أيام', en: '7 days' },
  '30d': { count: 30, unit: 'day', ar: '30 يوماً', en: '30 days' },
  '3m': { count: 3, unit: 'month', ar: '3 أشهر', en: '3 months' },
  '6m': { count: 6, unit: 'month', ar: '6 أشهر', en: '6 months' },
  '12m': { count: 12, unit: 'month', ar: '12 شهراً', en: '12 months' },
};

export function generateForecast(params: {
  model: TrainedModel;
  records: ConsumptionRecord[];
  horizon: ForecastHorizon;
  scope: ForecastTargetScope;
  targetValue: string;
}): ForecastResult {
  const { model, records, horizon, scope, targetValue } = params;
  const spec = HORIZON_STEPS[horizon];

  const scoped = records.filter((r) => {
    if (scope === 'all' || !targetValue) return true;
    if (scope === 'province') return r.province === targetValue;
    if (scope === 'district') return r.district === targetValue;
    if (scope === 'neighborhood') return r.neighborhood === targetValue;
    if (scope === 'customer') return r.customerId === targetValue;
    if (scope === 'meter') return r.meterId === targetValue;
    return true;
  });

  const baseRecords = scoped.length > 0 ? scoped : records;
  const sorted = [...baseRecords].sort((a, b) =>
    `${a.measurementDate}T${a.measurementTime}`.localeCompare(`${b.measurementDate}T${b.measurementTime}`)
  );

  const insufficientDataWarning = scoped.length < 15;
  const last = sorted[sorted.length - 1];
  const avgCons = sorted.reduce((s, r) => s + r.consumptionKwh, 0) / Math.max(1, sorted.length);
  const avgTemp = sorted.reduce((s, r) => s + r.temperature, 0) / Math.max(1, sorted.length);
  const avgHum = sorted.reduce((s, r) => s + r.humidity, 0) / Math.max(1, sorted.length);
  const avgSupply = sorted.reduce((s, r) => s + r.supplyHours, 0) / Math.max(1, sorted.length);
  const avgTariff = sorted.reduce((s, r) => s + r.tariff, 0) / Math.max(1, sorted.length);

  const histBuffer = sorted.slice(-14).map((r) => r.consumptionKwh);
  const baseDate = last ? new Date(`${last.measurementDate}T${last.measurementTime}:00Z`) : new Date();
  const baseStd = model.residualStd ?? avgCons * 0.14;
  const predict = model.predictFn ?? (() => avgCons);

  const points: ForecastPoint[] = [];

  for (let s = 1; s <= spec.count; s++) {
    const dt = new Date(baseDate);
    if (spec.unit === 'hour') dt.setUTCHours(dt.getUTCHours() + s);
    else if (spec.unit === 'day') dt.setUTCDate(dt.getUTCDate() + s);
    else dt.setUTCMonth(dt.getUTCMonth() + s);

    const month = dt.getUTCMonth() + 1;
    const hour = dt.getUTCHours();
    const dow = dt.getUTCDay();
    const isWeekend = dow === 5 || dow === 6 ? 1 : 0;
    const seasonNum = month === 12 || month <= 2 ? 0 : month <= 5 ? 1 : month <= 9 ? 2 : 3;

    // Iraq seasonal temperature adjustment for longer horizons
    const seasonalTemp =
      spec.unit === 'month'
        ? 28 + 16 * Math.sin(((month - 4) / 12) * Math.PI * 2)
        : avgTemp + 3 * Math.sin(((hour - 9) / 24) * Math.PI * 2);

    const prev1 = histBuffer[histBuffer.length - 1] ?? avgCons;
    const prevWeek =
      histBuffer.length >= 7
        ? histBuffer[histBuffer.length - 7]
        : histBuffer.reduce((a, b) => a + b, 0) / Math.max(1, histBuffer.length);

    const feat = [
      prev1,
      prev1,
      prevWeek,
      hour,
      dow,
      month,
      seasonNum,
      isWeekend,
      0,
      seasonalTemp,
      avgHum,
      avgSupply,
      Math.max(0, 24 - avgSupply),
      avgTariff,
      CATEGORY_MAP[last?.customerCategory ?? 'residential'] ?? 0,
      PROVIDER_MAP[last?.providerType ?? 'government'] ?? 0,
    ];

    const rawPred = predict(feat);
    const predicted = Number(Math.max(0, rawPred).toFixed(2));
    histBuffer.push(predicted);

    // Growing uncertainty interval for multi-step recursion (95% band approximation)
    const uncertaintyScale = spec.unit === 'month' ? 1.96 * Math.sqrt(s * 1.8) : 1.96 * Math.sqrt(1 + s * 0.08);
    const margin = Number((baseStd * uncertaintyScale).toFixed(2));

    const label =
      spec.unit === 'hour'
        ? `${String(dt.getUTCHours()).padStart(2, '0')}:00`
        : spec.unit === 'day'
        ? dt.toISOString().slice(5, 10)
        : dt.toISOString().slice(0, 7);

    points.push({
      step: s,
      label,
      predicted,
      lower: Number(Math.max(0, predicted - margin).toFixed(2)),
      upper: Number((predicted + margin).toFixed(2)),
      historicalRef: Number(avgCons.toFixed(2)),
    });
  }

  const values = points.map((p) => p.predicted);
  const totalExpectedKwh = Number(values.reduce((a, b) => a + b, 0).toFixed(2));
  const peakDemandKwh = Number(Math.max(...values).toFixed(2));
  const minDemandKwh = Number(Math.min(...values).toFixed(2));
  const avgDemandKwh = Number((totalExpectedKwh / Math.max(1, values.length)).toFixed(2));

  const isLongHorizon = horizon === '3m' || horizon === '6m' || horizon === '12m';
  const uncertaintyNoteAr = isLongHorizon
    ? 'تنبيه علمي: التوقعات متوسطة وطويلة المدى (3–12 شهراً) تتضمن عدم يقين متزايد بسبب تغيرات الطقس الموسمية، ساعات التجهيز، والتقلبات الاقتصادية. تُستخدم هذه التوقعات للتخطيط الاستراتيجي وليس للتنبؤ اللحظي.'
    : 'تُحسب فترات الثقة (95%) اعتماداً على الانحراف المعياري لبواقي الاختبار الزمني مع معامل اتساع تدريجي لكل خطوة مستقبلية.';
  const uncertaintyNoteEn = isLongHorizon
    ? 'Scientific Notice: Long-horizon forecasts (3–12 months) carry elevated compounding uncertainty from seasonal weather shifts, grid availability changes, and tariff adjustments. Treat intervals as strategic planning bands.'
    : '95% prediction intervals are computed from chronological test residual standard deviation scaled progressively with forecast step.';

  return {
    id: `fc_${model.id}_${horizon}_${Date.now()}`,
    modelId: model.id,
    algorithm: model.algorithm,
    horizon,
    scope,
    targetValue: targetValue || 'ALL',
    points,
    totalExpectedKwh,
    peakDemandKwh,
    minDemandKwh,
    avgDemandKwh,
    metrics: model.metrics,
    uncertaintyNoteAr,
    uncertaintyNoteEn,
    createdAt: new Date().toISOString(),
    insufficientDataWarning,
  };
}
