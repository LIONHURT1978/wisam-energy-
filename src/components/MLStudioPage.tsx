import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Play, Award } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ALGORITHM_LABELS, tr } from '../i18n/translations.ts';
import type { AlgorithmType } from '../types/index.ts';

export const MLStudioPage: React.FC = () => {
  const {
    language,
    records,
    models,
    bestModel,
    selectedModelId,
    setSelectedModelId,
    trainAlgorithm,
    showToast,
    isBusy,
  } = useApp();

  const [algorithm, setAlgorithm] = useState<AlgorithmType>('xgboost');
  const [trainRatio, setTrainRatio] = useState(0.7);
  const [valRatio, setValRatio] = useState(0.15);
  const [nEstimators, setNEstimators] = useState(50);
  const [maxDepth, setMaxDepth] = useState(5);
  const [learningRate, setLearningRate] = useState(0.12);
  const [ridgeLambda, setRidgeLambda] = useState(1.0);
  const [notes, setNotes] = useState('');

  const activeModel = models.find((m) => m.id === selectedModelId) ?? bestModel ?? models[0];

  const handleTrain = async () => {
    try {
      await trainAlgorithm({
        algorithm,
        trainRatio,
        valRatio,
        nEstimators,
        maxDepth,
        learningRate,
        ridgeLambda,
        notes,
      });
    } catch (err) {
      showToast('error', (err as Error).message);
    }
  };

  const handleTrainAllThree = async () => {
    const algos: AlgorithmType[] = ['random_forest', 'xgboost', 'linear_regression'];
    for (const alg of algos) {
      try {
        await trainAlgorithm({
          algorithm: alg,
          trainRatio,
          valRatio,
          nEstimators: alg === 'xgboost' ? 50 : 32,
          maxDepth: alg === 'xgboost' ? 4 : 6,
          learningRate,
          ridgeLambda,
        });
      } catch (err) {
        showToast('error', (err as Error).message);
        break;
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {tr(language, 'مختبر خوارزميات تعلم الآلة', 'Machine Learning Training Studio')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              language,
              'تدريب مستقل بتقسيم زمني صارم (Train / Val / Test) لمنع تسرب البيانات وحساب MAE · MSE · RMSE · MAPE · R².',
              'Chronological leakage-free pipelines computing MAE · MSE · RMSE · zero-safe MAPE · R² and expanding time-series CV.'
            )}
          </p>
        </div>
        <button
          onClick={handleTrainAllThree}
          disabled={isBusy || records.length < 24}
          className="px-4 py-2 bg-[#0b1e2d] hover:bg-[#132d42] disabled:opacity-40 text-white text-xs font-medium rounded-lg cursor-pointer"
        >
          {tr(language, 'تدريب ومقارنة الخوارزميات الثلاث', 'Train & Compare All 3')}
        </button>
      </div>

      {/* Training Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div className="lg:col-span-2">
            <label className="block text-slate-600 mb-1">{tr(language, 'الخوارزمية', 'Algorithm')}</label>
            <select
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value as AlgorithmType)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="random_forest">{ALGORITHM_LABELS.random_forest[language]}</option>
              <option value="xgboost">{ALGORITHM_LABELS.xgboost[language]}</option>
              <option value="linear_regression">{ALGORITHM_LABELS.linear_regression[language]}</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'نسبة التدريب', 'Train Ratio')}</label>
            <input
              type="number"
              step="0.05"
              min="0.5"
              max="0.8"
              value={trainRatio}
              onChange={(e) => setTrainRatio(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-slate-600 mb-1">{tr(language, 'نسبة التحقق', 'Val Ratio')}</label>
            <input
              type="number"
              step="0.05"
              min="0.1"
              max="0.25"
              value={valRatio}
              onChange={(e) => setValRatio(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>

          {algorithm !== 'linear_regression' ? (
            <>
              <div>
                <label className="block text-slate-600 mb-1">n_estimators</label>
                <input
                  type="number"
                  min="10"
                  max="120"
                  value={nEstimators}
                  onChange={(e) => setNEstimators(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">max_depth</label>
                <input
                  type="number"
                  min="2"
                  max="12"
                  value={maxDepth}
                  onChange={(e) => setMaxDepth(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
            </>
          ) : (
            <div className="lg:col-span-2">
              <label className="block text-slate-600 mb-1">Ridge Regularization (lambda)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={ridgeLambda}
                onChange={(e) => setRidgeLambda(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {algorithm === 'xgboost' ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600">learning_rate:</span>
              <input
                type="number"
                step="0.02"
                min="0.02"
                max="0.5"
                value={learningRate}
                onChange={(e) => setLearningRate(Number(e.target.value))}
                className="w-20 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          ) : (
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr(language, 'ملاحظات التجربة (اختياري)...', 'Experiment notes (optional)...')}
              className="flex-1 max-w-sm px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          )}

          <button
            onClick={handleTrain}
            disabled={isBusy || records.length < 24}
            className="flex items-center gap-2 px-5 py-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-medium rounded-lg cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{tr(language, 'بدء التدريب الزمني', 'Run Chronological Training')}</span>
          </button>
        </div>

        {records.length < 24 && (
          <div className="text-xs text-amber-700 pt-1">
            {tr(
              language,
              `يتطلب التدريب 24 سجلاً زمنياً على الأقل (المتوفر حالياً: ${records.length}).`,
              `At least 24 valid chronological records are required to train (available: ${records.length}).`
            )}
          </div>
        )}
      </section>

      {/* Model Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900">
            {tr(language, 'جدول مقارنة النماذج وتجارب التدريب', 'Model Comparison & Experiment Registry')}
          </span>
          {bestModel && (
            <span className="flex items-center gap-1.5 text-teal-700 font-medium">
              <Award className="w-3.5 h-3.5" />
              <span>{tr(language, 'الأفضل تلقائياً:', 'Auto-Best:')} {bestModel.algorithm} (RMSE {bestModel.metrics.rmse})</span>
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 text-start font-medium">{tr(language, 'الخوارزمية / الإصدار', 'Algorithm / Version')}</th>
                <th className="py-2.5 px-3 text-end font-medium">MAE</th>
                <th className="py-2.5 px-3 text-end font-medium">MSE</th>
                <th className="py-2.5 px-3 text-end font-medium">RMSE</th>
                <th className="py-2.5 px-3 text-end font-medium">MAPE %</th>
                <th className="py-2.5 px-3 text-end font-medium">R²</th>
                <th className="py-2.5 px-3 text-end font-medium">CV RMSE</th>
                <th className="py-2.5 px-3 text-start font-medium">{tr(language, 'فترة الاختبار', 'Test Period')}</th>
                <th className="py-2.5 px-3 text-center font-medium">{tr(language, 'اعتماد', 'Select')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {models.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    {tr(language, 'لم يتم تدريب أي نموذج بعد.', 'No trained models yet.')}
                  </td>
                </tr>
              ) : (
                models.map((m) => {
                  const isBest = bestModel?.id === m.id;
                  const isSel = selectedModelId === m.id;
                  return (
                    <tr key={m.id} className={isSel ? 'bg-teal-50/40' : 'hover:bg-slate-50/60'}>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {ALGORITHM_LABELS[m.algorithm][language]}
                        <span className="text-slate-400 font-mono ms-2">{m.modelVersion}</span>
                        {isBest && <span className="text-teal-700 ms-2 font-medium">· Best</span>}
                      </td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{m.metrics.mae}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{m.metrics.mse}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums font-semibold">{m.metrics.rmse}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{m.metrics.mape}%</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{m.metrics.r2}</td>
                      <td className="py-2.5 px-3 text-end font-mono tabular-nums">{m.cvMeanRmse ?? '—'}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">{m.testPeriod}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => setSelectedModelId(m.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                            isSel ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {isSel ? tr(language, 'معتمد', 'Active') : tr(language, 'اختيار', 'Use')}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Diagnostics for Selected Model */}
      {activeModel && activeModel.testPredictions.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              {tr(language, 'مقارنة الفعلي مقابل المتوقع (مجموعة الاختبار)', 'Actual vs Predicted (Chronological Test Set)')}
            </h3>
            <p className="text-xs text-slate-500 mb-4 font-mono">
              {ALGORITHM_LABELS[activeModel.algorithm][language]} · R²={activeModel.metrics.r2} · RMSE={activeModel.metrics.rmse}
            </p>
            <div className="h-[260px]" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeModel.testPredictions}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="timestamp" tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(v) => String(v).slice(5, 10)} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="actual" name="Actual kWh" stroke="#0b1e2d" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="predicted" name="Predicted kWh" stroke="#0d9488" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              {activeModel.algorithm === 'linear_regression'
                ? tr(language, 'تحليل أهمية ومعاملات المتغيرات', 'Feature Weights & Standardized Coefficients')
                : tr(language, 'أهمية المتغيرات (Feature Importance)', 'Feature Importance')}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {tr(language, 'أعلى 8 متغيرات مؤثرة في التنبؤ الزمني', 'Top 8 predictors influencing chronological demand')}
            </p>
            <div className="h-[260px]" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeModel.featureImportance.slice(0, 8)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey={language === 'ar' ? 'labelAr' : 'labelEn'}
                    width={130}
                    tick={{ fontSize: 10, fill: '#334155' }}
                  />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="importance" name="Importance" fill="#0d9488" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
