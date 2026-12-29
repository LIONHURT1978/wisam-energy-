import assert from 'node:assert/strict';
import { generateTier1DemoDataset } from '../src/data/sampleDataset.ts';
import { evaluateDataQuality } from '../src/utils/dataQuality.ts';
import { evaluatePredictions, generateForecast, trainModelPipeline } from '../src/ml/mlEngine.ts';
import { analyzeProviders, computePearsonCorrelation } from '../src/utils/analyticsEngine.ts';

console.log('Running WISAM ENERGY AI automated verification...');

// 1. Dataset & Quality Engine
const demo = generateTier1DemoDataset();
assert.ok(demo.length >= 240, 'Demo dataset should contain >= 240 records');
const qr = evaluateDataQuality(demo);
assert.ok(qr.qualityScore > 50 && qr.qualityScore <= 100, 'Quality score must be within (50, 100]');
assert.ok(qr.outlierCount >= 1, 'Intentional outlier point must be detected');

// 2. Zero-safe MAPE check
const zeroMetrics = evaluatePredictions([0, 10, 20], [5, 12, 18]);
assert.equal(zeroMetrics.zeroSkippedCount, 1, 'Zero actual consumption must be skipped in MAPE');
assert.ok(Number.isFinite(zeroMetrics.mape), 'MAPE must remain finite when zero actual exists');

// 3. Train all 3 ML pipelines chronologically
const algos = ['random_forest', 'xgboost', 'linear_regression'] as const;
const trained = algos.map((algorithm) =>
  trainModelPipeline(demo, {
    algorithm,
    datasetId: 'test_ds',
    tier: 'tier1_demo',
    trainRatio: 0.7,
    valRatio: 0.15,
  })
);
for (const m of trained) {
  assert.ok(Number.isFinite(m.metrics.rmse), `${m.algorithm} RMSE must be finite`);
  assert.ok(Number.isFinite(m.metrics.r2), `${m.algorithm} R2 must be finite`);
  assert.ok(m.featureImportance.length === 16, `${m.algorithm} should report 16 features`);
  assert.ok(m.testPredictions.length > 0, `${m.algorithm} should produce test predictions`);
}

// 4. Multi-horizon Forecasting (7d and 12m warning)
const best = [...trained].sort((a, b) => a.metrics.rmse - b.metrics.rmse)[0];
const fc7 = generateForecast({ model: best, records: demo, horizon: '7d', scope: 'all', targetValue: '' });
assert.equal(fc7.points.length, 7, '7d forecast must produce 7 steps');
assert.ok(fc7.points.every((p) => p.upper >= p.predicted && p.lower <= p.predicted), 'Interval ordering');

const fc12m = generateForecast({ model: best, records: demo, horizon: '12m', scope: 'all', targetValue: '' });
assert.equal(fc12m.points.length, 12, '12m forecast must produce 12 steps');
assert.ok(fc12m.uncertaintyNoteEn.includes('Long-horizon'), 'Long horizon must surface uncertainty note');

// 5. Provider Competition & Pearson Correlation
const providers = analyzeProviders(demo);
assert.equal(providers.length, 5, 'All 5 Iraqi provider categories should be analyzed');
const corr = computePearsonCorrelation(
  demo.map((r) => r.temperature),
  demo.map((r) => r.consumptionKwh)
);
assert.ok(corr.r >= -1 && corr.r <= 1, 'Pearson r must lie within [-1, 1]');

console.log('ALL VERIFICATION CHECKS PASSED:', {
  records: demo.length,
  qualityScore: qr.qualityScore,
  outliersDetected: qr.outlierCount,
  models: trained.map((m) => ({ alg: m.algorithm, rmse: m.metrics.rmse, r2: m.metrics.r2 })),
  providerCategories: providers.length,
  tempDemandCorr: corr.r,
});
