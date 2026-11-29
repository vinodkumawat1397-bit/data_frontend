import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Cpu, Layers, Play, Sliders, Sparkles } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

export default function MachineLearningPage() {
  const { activeDatasetId, activeDataset, notify, markStepDone } = useApp();
  const navigate = useNavigate();

  const [problemType, setProblemType] = useState('classification');
  const [targetCol, setTargetCol] = useState('');
  const [featureCols, setFeatureCols] = useState([]);
  const [algorithm, setAlgorithm] = useState('random_forest');
  const [testSize, setTestSize] = useState(0.2);
  const [randomState, setRandomState] = useState(42);
  const [stratify, setStratify] = useState(true);
  const [cvFolds, setCvFolds] = useState(5);
  const [paramN, setParamN] = useState(120);
  const [paramDepth, setParamDepth] = useState('');
  const [nClusters, setNClusters] = useState(3);

  const [recommendation, setRecommendation] = useState(null);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const allCols = activeDataset?.schema_metadata?.columns || [];

  const loadModels = useCallback(async () => {
    if (!activeDatasetId) return;
    try {
      const res = await api.get(`/ml/dataset/${activeDatasetId}`);
      setModels(res.data.models || []);
    } catch {
      // ignore initial
    }
  }, [activeDatasetId]);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  useEffect(() => {
    if (allCols.length > 0 && featureCols.length === 0) {
      const last = allCols[allCols.length - 1].name;
      setTargetCol(last);
      setFeatureCols(allCols.filter((c) => c.name !== last).map((c) => c.name));
    }
  }, [allCols]);

  const handleTargetChange = async (col) => {
    setTargetCol(col);
    setFeatureCols(allCols.filter((c) => c.name !== col).map((c) => c.name));
    if (!col) {
      setProblemType('clustering');
      setAlgorithm('kmeans');
      return;
    }
    try {
      const res = await api.post('/ml/detect-problem-type', { dataset_id: activeDatasetId, target_column: col });
      const pt = res.data.problem_type;
      setProblemType(pt);
      setAlgorithm(pt === 'classification' ? 'random_forest' : 'random_forest_regressor');
      const recRes = await api.post('/ml/recommend-models', {
        dataset_id: activeDatasetId,
        problem_type: pt,
        target_column: col,
      });
      setRecommendation(recRes.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleRecommend = async () => {
    setError('');
    try {
      const res = await api.post('/ml/recommend-models', {
        dataset_id: activeDatasetId,
        problem_type: problemType,
        target_column: ['clustering', 'dimensionality_reduction'].includes(problemType) ? null : targetCol,
        feature_columns: featureCols,
      });
      setRecommendation(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const toggleFeature = (name) => {
    setFeatureCols((prev) => (prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]));
  };

  const buildHyperparams = () => {
    const p = {};
    if (['random_forest', 'random_forest_regressor', 'gradient_boosting', 'gradient_boosting_regressor'].includes(algorithm)) {
      p.n_estimators = Number(paramN);
    }
    if (paramDepth) p.max_depth = Number(paramDepth);
    if (['kmeans', 'agglomerative'].includes(algorithm)) p.n_clusters = Number(nClusters);
    return p;
  };

  const trainSingle = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/ml/train', {
        dataset_id: activeDatasetId,
        algorithm,
        problem_type: problemType,
        target_column: ['clustering', 'dimensionality_reduction'].includes(problemType) ? null : targetCol,
        feature_columns: featureCols,
        test_size: Number(testSize),
        random_state: Number(randomState),
        stratify,
        cv_folds: Number(cvFolds),
        hyperparameters: buildHyperparams(),
      });
      notify('success', 'Model Trained', `${res.data.display_name} finished in ${res.data.training_duration_sec}s`);
      markStepDone('ml');
      await loadModels();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const compareAll = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/ml/compare', {
        dataset_id: activeDatasetId,
        problem_type: problemType,
        target_column: ['clustering', 'dimensionality_reduction'].includes(problemType) ? null : targetCol,
        feature_columns: featureCols,
        test_size: Number(testSize),
        random_state: Number(randomState),
        stratify,
        cv_folds: Number(cvFolds),
      });
      notify('success', 'Model Comparison Complete', `Trained ${res.data.models.length} models.`);
      markStepDone('ml');
      await loadModels();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const tuneSelected = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/ml/tune', {
        dataset_id: activeDatasetId,
        algorithm,
        problem_type: problemType,
        target_column: targetCol,
        feature_columns: featureCols,
        search_type: 'grid',
        cv_folds: 3,
        test_size: Number(testSize),
        random_state: Number(randomState),
      });
      notify('success', 'Hyperparameter Tuning Complete', `Best CV score: ${res.data.best_cv_score}`);
      markStepDone('ml');
      await loadModels();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (!activeDatasetId) return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;

  const algosByType = {
    classification: [
      ['logistic_regression', 'Logistic Regression'],
      ['decision_tree', 'Decision Tree'],
      ['random_forest', 'Random Forest'],
      ['knn', 'K-Nearest Neighbors'],
      ['svm', 'Support Vector Machine'],
      ['naive_bayes', 'Naive Bayes'],
      ['gradient_boosting', 'Gradient Boosting'],
      ['hist_gradient_boosting', 'HistGradientBoosting'],
    ],
    regression: [
      ['linear_regression', 'Linear Regression'],
      ['ridge', 'Ridge Regression'],
      ['lasso', 'Lasso Regression'],
      ['decision_tree_regressor', 'Decision Tree Regressor'],
      ['random_forest_regressor', 'Random Forest Regressor'],
      ['svr', 'Support Vector Regression'],
      ['gradient_boosting_regressor', 'Gradient Boosting Regressor'],
      ['hist_gradient_boosting_regressor', 'HistGradientBoosting Regressor'],
    ],
    clustering: [
      ['kmeans', 'K-Means Clustering'],
      ['agglomerative', 'Agglomerative Clustering'],
      ['dbscan', 'DBSCAN'],
    ],
    dimensionality_reduction: [['pca', 'PCA']],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Machine Learning Studio</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Leakage-free Scikit-learn pipelines with automated problem detection, model recommendations, CV, and hyperparameter tuning.
          </p>
        </div>
        {models.length > 0 && (
          <button onClick={() => navigate(`/model-evaluation?modelId=${models[0].id}`)} className="btn-secondary">
            <Award className="h-4 w-4 text-indigo-600" /> Open Model Evaluation
          </button>
        )}
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Target & Feature Selector */}
        <div className="card-surface p-5 space-y-4">
          <h3 className="text-base font-semibold">1. Problem & Features</h3>
          <div>
            <label className="block text-xs font-medium text-slate-500">Problem Type</label>
            <select
              value={problemType}
              onChange={(e) => {
                const pt = e.target.value;
                setProblemType(pt);
                setAlgorithm(algosByType[pt][0][0]);
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="classification">Classification (Supervised)</option>
              <option value="regression">Regression (Supervised)</option>
              <option value="clustering">Clustering (Unsupervised)</option>
              <option value="dimensionality_reduction">Dimensionality Reduction (PCA)</option>
            </select>
          </div>

          {!['clustering', 'dimensionality_reduction'].includes(problemType) && (
            <div>
              <label className="block text-xs font-medium text-slate-500">Target Variable</label>
              <select
                value={targetCol}
                onChange={(e) => handleTargetChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Select target...</option>
                {allCols.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>)}
              </select>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500">Input Features ({featureCols.length})</span>
              <button
                onClick={() => setFeatureCols(allCols.filter((c) => c.name !== targetCol).map((c) => c.name))}
                className="text-indigo-600 hover:underline"
              >
                Select All
              </button>
            </div>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-800">
              {allCols.filter((c) => c.name !== targetCol).map((c) => (
                <label key={c.name} className="flex cursor-pointer items-center justify-between rounded px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={featureCols.includes(c.name)} onChange={() => toggleFeature(c.name)} />
                    <span>{c.name}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{c.kind}</span>
                </label>
              ))}
            </div>
          </div>

          <button onClick={handleRecommend} className="btn-secondary w-full text-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Inspect & Recommend Models
          </button>
        </div>

        {/* Right: Split, Hyperparameters & Training Controls */}
        <div className="card-surface p-5 space-y-4 lg:col-span-2">
          <h3 className="text-base font-semibold">2. Pipeline, Split & Algorithm Configuration</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-500">Algorithm</label>
              <select value={algorithm} onChange={(e) => setAlgorithm(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {(algosByType[problemType] || []).map(([val, lbl]) => (
                  <option key={val} value={val}>{lbl}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Train / Test Split ({Math.round((1 - testSize) * 100)}% Train / {Math.round(testSize * 100)}% Test)
              </label>
              <input
                type="range"
                min={0.1}
                max={0.4}
                step={0.05}
                value={testSize}
                onChange={(e) => setTestSize(Number(e.target.value))}
                className="mt-2.5 w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">Random Seed</label>
              <input type="number" value={randomState} onChange={(e) => setRandomState(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">CV Folds</label>
              <input type="number" min={2} max={10} value={cvFolds} onChange={(e) => setCvFolds(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            {['kmeans', 'agglomerative'].includes(algorithm) ? (
              <div>
                <label className="block text-xs font-medium text-slate-500">Clusters (k)</label>
                <input type="number" min={2} max={12} value={nClusters} onChange={(e) => setNClusters(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-500">n_estimators (Trees)</label>
                <input type="number" min={10} max={500} value={paramN} onChange={(e) => setParamN(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-500">max_depth (Optional)</label>
              <input type="number" min={1} max={50} placeholder="None" value={paramDepth} onChange={(e) => setParamDepth(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
          </div>

          {problemType === 'classification' && (
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={stratify} onChange={(e) => setStratify(e.target.checked)} />
              Use stratified train-test splitting
            </label>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button onClick={trainSingle} disabled={loading} className="btn-primary">
              <Play className="h-4 w-4" /> Train Selected Model
            </button>
            <button onClick={compareAll} disabled={loading} className="btn-secondary">
              <Layers className="h-4 w-4" /> Compare Baseline Models
            </button>
            {['classification', 'regression'].includes(problemType) && (
              <button onClick={tuneSelected} disabled={loading} className="btn-secondary">
                <Sliders className="h-4 w-4" /> Tune Hyperparameters (GridSearchCV)
              </button>
            )}
          </div>

          {recommendation && (
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/70">
              <div className="font-semibold">Automatic Recommendation Engine</div>
              <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                {recommendation.preprocessing_plan.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {recommendation.recommendations.slice(0, 5).map((r) => (
                  <button
                    key={r.algorithm}
                    onClick={() => setAlgorithm(r.algorithm)}
                    title={r.why}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                      algorithm === r.algorithm ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {loading && <LoadingSpinner label="Fitting leakage-free Scikit-learn pipeline..." />}

      {/* Model Comparison Table */}
      <div className="card-surface p-5">
        <div className="mb-3 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-indigo-600" />
          <h3 className="text-base font-semibold">Trained Models & Comparison ({models.length})</h3>
        </div>
        {models.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">Train or compare models above to populate the leaderboard.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 text-left">Model</th>
                  <th className="px-3 py-2 text-left">Problem</th>
                  <th className="px-3 py-2 text-left">Target</th>
                  <th className="px-3 py-2 text-left">Duration</th>
                  <th className="px-3 py-2 text-left">Test Metrics</th>
                  <th className="px-3 py-2 text-left">CV Mean</th>
                  <th className="px-3 py-2 text-left">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {models.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2 font-semibold">{m.display_name}</td>
                    <td className="px-3 py-2 capitalize">{m.problem_type.replace('_', ' ')}</td>
                    <td className="px-3 py-2">{m.target_column || 'Unsupervised'}</td>
                    <td className="px-3 py-2 font-mono">{m.training_duration_sec}s</td>
                    <td className="px-3 py-2 font-mono">{JSON.stringify(m.evaluation?.metrics)}</td>
                    <td className="px-3 py-2 font-mono">
                      {m.evaluation?.cv_metrics ? `${m.evaluation.cv_metrics.mean} (±${m.evaluation.cv_metrics.std})` : '-'}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        onClick={() => navigate(`/model-evaluation?modelId=${m.id}`)}
                        className="font-semibold text-indigo-600 hover:underline"
                      >
                        Evaluate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
