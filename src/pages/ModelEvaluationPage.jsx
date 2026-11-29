import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { AlertTriangle, Award, Sparkles } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import PlotlyChart from '../components/PlotlyChart';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

export default function ModelEvaluationPage() {
  const { activeDatasetId, notify, markStepDone } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [models, setModels] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('modelId') || '');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeDatasetId) return;
    api
      .get(`/ml/dataset/${activeDatasetId}`)
      .then((res) => {
        const list = res.data.models || [];
        setModels(list);
        const initialId = searchParams.get('modelId') || list[0]?.id || '';
        setSelectedId(initialId);
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, [activeDatasetId, searchParams]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    setLoading(true);
    setError('');
    api
      .get(`/ml/evaluate/${selectedId}`)
      .then((res) => {
        setDetail(res.data);
        markStepDone('evaluation');
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [selectedId, markStepDone]);

  const handleInterpretModel = async () => {
    if (!detail) return;
    setAiLoading(true);
    setError('');
    try {
      const res = await api.post('/ai/interpret-model', { model_id: detail.id });
      setDetail((prev) => ({
        ...prev,
        evaluation: { ...prev.evaluation, ai_interpretation: res.data.ai_interpretation },
      }));
      notify('success', 'Model Evaluation Explained by Gemini');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  if (!activeDatasetId) return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;

  if (models.length === 0 && !loading) {
    return (
      <EmptyState
        title="No Trained Models Yet"
        description="Train at least one machine learning model in the Machine Learning workspace first."
        actionLabel="Go to Machine Learning"
        onAction={() => navigate('/machine-learning')}
      />
    );
  }

  const ev = detail?.evaluation;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Model Evaluation & Explainability</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Inspect out-of-sample test metrics, confusion matrix, ROC curve, residual diagnostics, permutation importance, and Gemini analysis.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.display_name} ({m.problem_type})
              </option>
            ))}
          </select>
          <button onClick={handleInterpretModel} disabled={aiLoading || !detail} className="btn-primary">
            <Sparkles className="h-4 w-4" />
            {aiLoading ? 'Analyzing...' : 'Interpret with Gemini AI'}
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading && <LoadingSpinner label="Loading evaluation diagnostics..." />}

      {detail && ev && (
        <div className="space-y-6">
          {/* Warnings */}
          {detail.warnings?.length > 0 && (
            <div className="space-y-2">
              {detail.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            {Object.entries(ev.metrics || {}).map(([k, v]) => (
              <div key={k} className="card-surface p-4">
                <div className="text-[11px] font-medium uppercase text-slate-400">{k.replace(/_/g, ' ')}</div>
                <div className="mt-1 text-2xl font-bold font-mono">{v === null ? 'N/A' : String(v)}</div>
              </div>
            ))}
            {ev.cv_metrics && (
              <div className="card-surface p-4">
                <div className="text-[11px] font-medium uppercase text-slate-400">{ev.cv_metrics.folds}-Fold CV ({ev.cv_metrics.metric})</div>
                <div className="mt-1 text-xl font-bold font-mono">{ev.cv_metrics.mean} ± {ev.cv_metrics.std}</div>
              </div>
            )}
          </div>

          {/* Train vs Test Comparison */}
          <div className="card-surface p-4 text-xs text-slate-600 dark:text-slate-300">
            <Award className="mr-2 inline h-4 w-4 text-indigo-600" />
            <strong>Train Metrics:</strong> {JSON.stringify(ev.train_metrics)} | <strong>Test Metrics:</strong> {JSON.stringify(ev.metrics)}
          </div>

          {/* Visualizations */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Classification Confusion Matrix */}
            {ev.confusion_matrix && (
              <div className="card-surface p-5">
                <h3 className="text-sm font-semibold">Confusion Matrix</h3>
                <PlotlyChart
                  data={[{
                    type: 'heatmap',
                    z: ev.confusion_matrix.matrix,
                    x: ev.confusion_matrix.labels,
                    y: ev.confusion_matrix.labels,
                    colorscale: 'Blues',
                    text: ev.confusion_matrix.matrix.map((row) => row.map(String)),
                    texttemplate: '%{text}',
                  }]}
                  layout={{ title: 'Predicted vs Actual', xaxis: { title: 'Predicted' }, yaxis: { title: 'Actual' } }}
                />
              </div>
            )}

            {/* ROC Curve */}
            {ev.roc_curve && (
              <div className="card-surface p-5">
                <h3 className="text-sm font-semibold">ROC Curve (AUC = {ev.roc_curve.auc})</h3>
                <PlotlyChart
                  data={[
                    { type: 'scatter', mode: 'lines', x: ev.roc_curve.fpr, y: ev.roc_curve.tpr, name: 'ROC', line: { color: '#6366f1', width: 2.5 } },
                    { type: 'scatter', mode: 'lines', x: [0, 1], y: [0, 1], name: 'Random', line: { dash: 'dash', color: '#94a3b8' } },
                  ]}
                  layout={{ title: 'Receiver Operating Characteristic', xaxis: { title: 'False Positive Rate' }, yaxis: { title: 'True Positive Rate' } }}
                />
              </div>
            )}

            {/* Regression Actual vs Predicted */}
            {detail.problem_type === 'regression' && ev.residual_data && (
              <>
                <div className="card-surface p-5">
                  <h3 className="text-sm font-semibold">Actual vs Predicted</h3>
                  <PlotlyChart
                    data={[{ type: 'scatter', mode: 'markers', x: ev.residual_data.actual, y: ev.residual_data.predicted, marker: { color: '#6366f1', opacity: 0.75 } }]}
                    layout={{ title: 'Actual vs Predicted Values', xaxis: { title: 'Actual' }, yaxis: { title: 'Predicted' } }}
                  />
                </div>
                <div className="card-surface p-5">
                  <h3 className="text-sm font-semibold">Residual Plot</h3>
                  <PlotlyChart
                    data={[{ type: 'scatter', mode: 'markers', x: ev.residual_data.predicted, y: ev.residual_data.residual, marker: { color: '#ec4899', opacity: 0.75 } }]}
                    layout={{ title: 'Residuals vs Predicted', xaxis: { title: 'Predicted' }, yaxis: { title: 'Residual' } }}
                  />
                </div>
              </>
            )}

            {/* Clustering / PCA 2D Projection */}
            {['clustering', 'dimensionality_reduction'].includes(detail.problem_type) && ev.residual_data?.projection && (
              <div className="card-surface p-5 lg:col-span-2">
                <h3 className="text-sm font-semibold">2D Component / Cluster Projection</h3>
                <PlotlyChart
                  style={{ height: 400 }}
                  data={[{
                    type: 'scatter',
                    mode: 'markers',
                    x: ev.residual_data.projection.map((p) => p.x),
                    y: ev.residual_data.projection.map((p) => p.y),
                    marker: {
                      color: ev.residual_data.projection.map((p) => p.cluster ?? 0),
                      colorscale: 'Viridis',
                      size: 8,
                    },
                  }]}
                  layout={{ title: 'Latent Space Projection', xaxis: { title: 'Component 1' }, yaxis: { title: 'Component 2' } }}
                />
              </div>
            )}

            {/* Feature Importance */}
            {ev.feature_importance?.length > 0 && (
              <div className="card-surface p-5 lg:col-span-2">
                <h3 className="text-sm font-semibold">Permutation Feature Importance (Hold-out Test Set)</h3>
                <PlotlyChart
                  style={{ height: 360 }}
                  data={[{
                    type: 'bar',
                    orientation: 'h',
                    y: ev.feature_importance.slice(0, 15).map((f) => f.feature).reverse(),
                    x: ev.feature_importance.slice(0, 15).map((f) => f.permutation_importance).reverse(),
                    marker: { color: '#6366f1' },
                  }]}
                  layout={{ title: 'Top Feature Importances', margin: { l: 160, t: 40, r: 24, b: 40 } }}
                />
              </div>
            )}
          </div>

          {/* Gemini AI Model Interpretation */}
          {ev.ai_interpretation && (
            <div className="card-surface border-indigo-200 p-6 dark:border-indigo-900">
              <div className="mb-2 flex items-center gap-2 text-base font-semibold text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-5 w-5" /> Gemini AI Model Interpretation
              </div>
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{ev.ai_interpretation}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
