import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Sparkles } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import PlotlyChart from '../components/PlotlyChart';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

export default function EDAPage() {
  const { activeDatasetId, activeDataset, notify, markStepDone } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('report');
  const [overview, setOverview] = useState(null);
  const [uniCol, setUniCol] = useState('');
  const [uniChart, setUniChart] = useState('auto');
  const [uniBins, setUniBins] = useState(25);
  const [uniData, setUniData] = useState(null);

  const [biX, setBiX] = useState('');
  const [biY, setBiY] = useState('');
  const [biColor, setBiColor] = useState('');
  const [biChart, setBiChart] = useState('auto');
  const [biData, setBiData] = useState(null);

  const [corrMethod, setCorrMethod] = useState('pearson');
  const [corrData, setCorrData] = useState(null);

  const [multiType, setMultiType] = useState('pca');
  const [multiGroup, setMultiGroup] = useState('');
  const [multiData, setMultiData] = useState(null);

  const [aiInsights, setAiInsights] = useState('');
  const [chartAi, setChartAi] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');

  const cols = activeDataset?.schema_metadata?.columns || [];
  const numCols = cols.filter((c) => c.kind === 'numerical');
  const catCols = cols.filter((c) => c.kind === 'categorical');

  useEffect(() => {
    if (!activeDatasetId) return;
    setLoading(true);
    setError('');
    api
      .get(`/eda/overview/${activeDatasetId}`)
      .then((res) => {
        setOverview(res.data);
        setCorrData(res.data.correlation);
        markStepDone('eda');
        if (cols.length > 0 && !uniCol) setUniCol(cols[0].name);
        if (numCols.length >= 2 && !biX) {
          setBiX(numCols[0].name);
          setBiY(numCols[1].name);
        } else if (cols.length >= 2 && !biX) {
          setBiX(cols[0].name);
          setBiY(cols[1].name);
        }
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [activeDatasetId]);

  const runUnivariate = async () => {
    if (!uniCol) return;
    setLoading(true);
    setError('');
    setChartAi('');
    try {
      const res = await api.post('/eda/univariate', {
        dataset_id: activeDatasetId,
        column: uniCol,
        chart_type: uniChart,
        bins: Number(uniBins),
      });
      setUniData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const runBivariate = async () => {
    if (!biX || !biY) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/eda/bivariate', {
        dataset_id: activeDatasetId,
        x_column: biX,
        y_column: biY,
        chart_type: biChart,
        color_by: biColor || null,
      });
      setBiData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const runCorrelation = async (method) => {
    setCorrMethod(method);
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/eda/correlation', { dataset_id: activeDatasetId, method });
      setCorrData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const runMultivariate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/eda/multivariate', {
        dataset_id: activeDatasetId,
        analysis_type: multiType,
        group_by: multiGroup || null,
        n_components: 2,
      });
      setMultiData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleAiInsights = async () => {
    setAiLoading(true);
    setError('');
    try {
      const res = await api.post('/ai/dataset-insights', { dataset_id: activeDatasetId, eda_summary: overview });
      setAiInsights(res.data.insights);
      notify('success', 'AI EDA Insights Ready');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleInterpretChart = async (title, type, statsObj) => {
    setAiLoading(true);
    setError('');
    try {
      const res = await api.post('/ai/interpret-chart', {
        dataset_id: activeDatasetId,
        chart_title: title,
        chart_type: type,
        summary_stats: statsObj,
      });
      setChartAi(res.data.explanation);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  if (!activeDatasetId) return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;

  const renderUnivariatePlot = () => {
    if (!uniData) return null;
    if (uniData.kind === 'numerical') {
      const ct = uniData.chart_type;
      if (ct === 'boxplot') {
        return <PlotlyChart data={[{ type: 'box', y: uniData.values, name: uniData.column, boxpoints: 'outliers', marker: { color: '#6366f1' } }]} layout={{ title: `Boxplot: ${uniData.column}` }} />;
      }
      if (ct === 'violin') {
        return <PlotlyChart data={[{ type: 'violin', y: uniData.values, name: uniData.column, box: { visible: true }, marker: { color: '#8b5cf6' } }]} layout={{ title: `Violin Plot: ${uniData.column}` }} />;
      }
      if (ct === 'kde' && uniData.kde?.x?.length > 0) {
        return (
          <PlotlyChart
            data={[
              { type: 'histogram', x: uniData.values, histnorm: 'probability density', nbinsx: Number(uniBins), name: 'Histogram', opacity: 0.55, marker: { color: '#6366f1' } },
              { type: 'scatter', mode: 'lines', x: uniData.kde.x, y: uniData.kde.y, name: 'KDE', line: { color: '#ec4899', width: 2.5 } },
            ]}
            layout={{ title: `KDE & Density: ${uniData.column}` }}
          />
        );
      }
      return <PlotlyChart data={[{ type: 'histogram', x: uniData.values, nbinsx: Number(uniBins), marker: { color: '#6366f1' } }]} layout={{ title: `Histogram: ${uniData.column}`, xaxis: { title: uniData.column } }} />;
    }
    if (uniData.chart_type === 'pie') {
      return (
        <PlotlyChart
          data={[{ type: 'pie', labels: uniData.frequency_table.map((f) => f.category), values: uniData.frequency_table.map((f) => f.count) }]}
          layout={{ title: `Category Share: ${uniData.column}` }}
        />
      );
    }
    return (
      <PlotlyChart
        data={[{ type: 'bar', x: uniData.frequency_table.map((f) => f.category), y: uniData.frequency_table.map((f) => f.count), marker: { color: '#8b5cf6' } }]}
        layout={{ title: `Frequency Bar Chart: ${uniData.column}` }}
      />
    );
  };

  const renderBivariatePlot = () => {
    if (!biData) return null;
    const recs = biData.records || [];
    if (biData.chart_type === 'scatter' || biData.chart_type === 'line') {
      const mode = biData.chart_type === 'line' ? 'lines+markers' : 'markers';
      if (biColor) {
        const groups = {};
        recs.forEach((r) => {
          const g = String(r[biColor] ?? 'Missing');
          if (!groups[g]) groups[g] = { x: [], y: [] };
          groups[g].x.push(r[biData.x_column]);
          groups[g].y.push(r[biData.y_column]);
        });
        const traces = Object.entries(groups).slice(0, 12).map(([name, pts]) => ({
          type: 'scatter', mode, name, x: pts.x, y: pts.y,
        }));
        return <PlotlyChart style={{ height: 400 }} data={traces} layout={{ title: `${biData.y_column} vs ${biData.x_column}`, xaxis: { title: biData.x_column }, yaxis: { title: biData.y_column } }} />;
      }
      return (
        <PlotlyChart
          style={{ height: 400 }}
          data={[{ type: 'scatter', mode, x: recs.map((r) => r[biData.x_column]), y: recs.map((r) => r[biData.y_column]), marker: { color: '#6366f1', opacity: 0.75 } }]}
          layout={{ title: `${biData.y_column} vs ${biData.x_column}`, xaxis: { title: biData.x_column }, yaxis: { title: biData.y_column } }}
        />
      );
    }
    if (biData.chart_type === 'boxplot') {
      return (
        <PlotlyChart
          style={{ height: 400 }}
          data={[{ type: 'box', x: recs.map((r) => String(r[biData.x_column])), y: recs.map((r) => r[biData.y_column]), marker: { color: '#6366f1' } }]}
          layout={{ title: `${biData.y_column} by ${biData.x_column}` }}
        />
      );
    }
    if (biData.crosstab) {
      return (
        <PlotlyChart
          style={{ height: 400 }}
          data={[{ type: 'heatmap', z: biData.crosstab.values, x: biData.crosstab.columns, y: biData.crosstab.rows, colorscale: 'Indigo' }]}
          layout={{ title: `Cross-Tabulation: ${biData.x_column} vs ${biData.y_column}` }}
        />
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Exploratory Data Analysis (EDA)</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Descriptive statistics, univariate & bivariate plots, correlation matrices, PCA, and AI insights.
          </p>
        </div>
        <button onClick={handleAiInsights} disabled={aiLoading || !overview} className="btn-primary">
          <Sparkles className="h-4 w-4" />
          {aiLoading ? 'Generating AI Insights...' : 'Generate AI Insights'}
        </button>
      </div>

      <ErrorBanner message={error} />

      <div className="flex flex-wrap gap-2 rounded-2xl bg-white p-2 shadow-sm dark:bg-slate-900">
        {[
          { id: 'report', label: 'Automated EDA Report' },
          { id: 'descriptive', label: 'Descriptive Statistics' },
          { id: 'univariate', label: 'Univariate Analysis' },
          { id: 'bivariate', label: 'Bivariate Analysis' },
          { id: 'correlation', label: 'Correlation Analysis' },
          { id: 'multivariate', label: 'Multivariate & PCA' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === t.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <LoadingSpinner label="Running statistical computations..." />}

      {/* AUTOMATED REPORT */}
      {tab === 'report' && overview && (
        <div className="space-y-6">
          {aiInsights && (
            <div className="card-surface border-indigo-200 p-6 dark:border-indigo-900">
              <div className="mb-2 flex items-center gap-2 text-base font-semibold text-indigo-600 dark:text-indigo-400">
                <Sparkles className="h-5 w-5" /> Gemini AI EDA Interpretation
              </div>
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{aiInsights}</ReactMarkdown>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card-surface p-5">
              <h3 className="text-base font-semibold">Data Quality & Anomalies</h3>
              <ul className="mt-3 space-y-2 text-xs">
                {overview.quality_warnings.length > 0 ? overview.quality_warnings.map((w, i) => (
                  <li key={i} className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">{w}</li>
                )) : (
                  <li className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">No major data quality issues detected.</li>
                )}
              </ul>
              <h4 className="mt-4 text-xs font-semibold uppercase text-slate-400">Potential Outliers (IQR)</h4>
              <div className="mt-2 space-y-1.5 text-xs">
                {overview.potential_outliers.map((o) => (
                  <div key={o.column} className="flex justify-between rounded bg-slate-50 px-3 py-1.5 dark:bg-slate-800">
                    <span>{o.column}</span>
                    <span className="font-semibold">{o.outlier_count} ({o.outlier_pct}%)</span>
                  </div>
                ))}
                {overview.potential_outliers.length === 0 && <p className="text-slate-400">No IQR outliers flagged.</p>}
              </div>
            </div>

            <div className="card-surface p-5">
              <h3 className="text-base font-semibold">Top Correlations & Skewed Distributions</h3>
              <div className="mt-3 space-y-2 text-xs">
                {(overview.correlation?.top_pairs || []).slice(0, 6).map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                    <span><strong>{p.var1}</strong> vs <strong>{p.var2}</strong></span>
                    <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      r = {p.coefficient} (p = {p.p_value})
                    </span>
                  </div>
                ))}
              </div>
              <h4 className="mt-4 text-xs font-semibold uppercase text-slate-400">Skewed Variables (|skew| &gt; 1.0)</h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {overview.skewed_columns.map((s) => (
                  <span key={s.column} className="rounded-full bg-purple-100 px-2.5 py-1 text-xs font-medium text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                    {s.column}: {s.skewness}
                  </span>
                ))}
                {overview.skewed_columns.length === 0 && <span className="text-xs text-slate-400">No strongly skewed numerical variables.</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DESCRIPTIVE STATS */}
      {tab === 'descriptive' && overview && (
        <div className="space-y-6">
          <div className="card-surface overflow-x-auto p-5">
            <h3 className="mb-3 text-base font-semibold">Numerical Variables Summary</h3>
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  {['Column', 'Count', 'Mean', 'Median', 'Mode', 'Std', 'Var', 'Min', '25%', '50%', '75%', 'Max', 'Range', 'Skew', 'Kurt'].map((h) => (
                    <th key={h} className="px-2.5 py-2 text-left font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.descriptive_statistics.numerical.map((s) => (
                  <tr key={s.column}>
                    <td className="px-2.5 py-2 font-semibold">{s.column}</td>
                    <td className="px-2.5 py-2">{s.count}</td>
                    <td className="px-2.5 py-2 font-mono">{s.mean}</td>
                    <td className="px-2.5 py-2 font-mono">{s.median}</td>
                    <td className="px-2.5 py-2 font-mono">{s.mode}</td>
                    <td className="px-2.5 py-2 font-mono">{s.std}</td>
                    <td className="px-2.5 py-2 font-mono">{s.variance}</td>
                    <td className="px-2.5 py-2 font-mono">{s.min}</td>
                    <td className="px-2.5 py-2 font-mono">{s.q25}</td>
                    <td className="px-2.5 py-2 font-mono">{s.q50}</td>
                    <td className="px-2.5 py-2 font-mono">{s.q75}</td>
                    <td className="px-2.5 py-2 font-mono">{s.max}</td>
                    <td className="px-2.5 py-2 font-mono">{s.range}</td>
                    <td className="px-2.5 py-2 font-mono">{s.skewness}</td>
                    <td className="px-2.5 py-2 font-mono">{s.kurtosis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-surface overflow-x-auto p-5">
            <h3 className="mb-3 text-base font-semibold">Categorical Variables Summary</h3>
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 text-left">Column</th>
                  <th className="px-3 py-2 text-left">Count</th>
                  <th className="px-3 py-2 text-left">Missing</th>
                  <th className="px-3 py-2 text-left">Unique</th>
                  <th className="px-3 py-2 text-left">Most Frequent</th>
                  <th className="px-3 py-2 text-left">Top Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.descriptive_statistics.categorical.map((c) => (
                  <tr key={c.column}>
                    <td className="px-3 py-2 font-semibold">{c.column}</td>
                    <td className="px-3 py-2">{c.count}</td>
                    <td className="px-3 py-2">{c.missing}</td>
                    <td className="px-3 py-2">{c.unique_values}</td>
                    <td className="px-3 py-2">{c.most_frequent}</td>
                    <td className="px-3 py-2">{c.most_frequent_count} ({c.most_frequent_pct}%)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* UNIVARIATE */}
      {tab === 'univariate' && (
        <div className="space-y-6">
          <div className="card-surface grid grid-cols-1 gap-4 p-5 md:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">Variable</label>
              <select value={uniCol} onChange={(e) => setUniCol(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {cols.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Chart Type</label>
              <select value={uniChart} onChange={(e) => setUniChart(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="auto">Auto</option>
                <option value="histogram">Histogram</option>
                <option value="kde">KDE + Histogram</option>
                <option value="boxplot">Boxplot</option>
                <option value="violin">Violin Plot</option>
                <option value="bar">Bar Chart</option>
                <option value="pie">Pie Chart</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Bins</label>
              <input type="number" min={5} max={150} value={uniBins} onChange={(e) => setUniBins(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <div className="flex items-end">
              <button onClick={runUnivariate} className="btn-primary w-full">Plot Univariate</button>
            </div>
          </div>

          {uniData && (
            <div className="card-surface p-5 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-semibold">Univariate Visualization — {uniData.column}</h3>
                <button
                  onClick={() => handleInterpretChart(`Univariate ${uniData.chart_type} of ${uniData.column}`, uniData.chart_type, uniData.summary)}
                  className="btn-secondary text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Explain Chart with Gemini
                </button>
              </div>
              {renderUnivariatePlot()}
              {chartAi && (
                <div className="rounded-xl bg-indigo-50/70 p-4 text-xs dark:bg-indigo-950/40">
                  <ReactMarkdown>{chartAi}</ReactMarkdown>
                </div>
              )}
              {uniData.frequency_table && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                    <thead><tr><th className="px-3 py-2 text-left">Category</th><th className="px-3 py-2 text-left">Count</th><th className="px-3 py-2 text-left">%</th></tr></thead>
                    <tbody>
                      {uniData.frequency_table.map((f) => (
                        <tr key={f.category}><td className="px-3 py-1.5">{f.category}</td><td className="px-3 py-1.5">{f.count}</td><td className="px-3 py-1.5">{f.percentage}%</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* BIVARIATE */}
      {tab === 'bivariate' && (
        <div className="space-y-6">
          <div className="card-surface grid grid-cols-1 gap-4 p-5 md:grid-cols-5">
            <div>
              <label className="block text-xs font-medium text-slate-500">X Variable</label>
              <select value={biX} onChange={(e) => setBiX(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {cols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Y Variable</label>
              <select value={biY} onChange={(e) => setBiY(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {cols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Color / Group By</label>
              <select value={biColor} onChange={(e) => setBiColor(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="">None</option>
                {catCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Chart Type</label>
              <select value={biChart} onChange={(e) => setBiChart(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="auto">Auto</option>
                <option value="scatter">Scatter Plot</option>
                <option value="line">Line Chart</option>
                <option value="boxplot">Boxplot by Category</option>
                <option value="grouped_bar">Cross-Tab Heatmap</option>
              </select>
            </div>
            <div className="flex items-end">
              <button onClick={runBivariate} className="btn-primary w-full">Analyze Pair</button>
            </div>
          </div>

          {biData && (
            <div className="card-surface p-5 space-y-4">
              {renderBivariatePlot()}
              {biData.correlation && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
                  Pearson r = <strong>{biData.correlation.pearson_r}</strong> (p = {biData.correlation.pearson_p}) •{' '}
                  Spearman ρ = <strong>{biData.correlation.spearman_rho}</strong> (p = {biData.correlation.spearman_p}) • n = {biData.correlation.n}.{' '}
                  <span className="text-slate-500">{biData.correlation.note}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* CORRELATION */}
      {tab === 'correlation' && corrData && (
        <div className="card-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">Correlation Matrix & Significance</h3>
              <p className="text-xs text-slate-500">{corrData.scientific_note}</p>
            </div>
            <div className="flex gap-2">
              {['pearson', 'spearman', 'kendall'].map((m) => (
                <button
                  key={m}
                  onClick={() => runCorrelation(m)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize ${
                    corrMethod === m ? 'bg-indigo-600 text-white' : 'btn-secondary'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {corrData.columns.length >= 2 && (
            <PlotlyChart
              style={{ height: 420 }}
              data={[{ type: 'heatmap', z: corrData.matrix, x: corrData.columns, y: corrData.columns, colorscale: 'RdBu', zmin: -1, zmax: 1, reversescale: true }]}
              layout={{ title: `${corrMethod.toUpperCase()} Correlation Heatmap` }}
            />
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr><th className="px-3 py-2 text-left">Variable 1</th><th className="px-3 py-2 text-left">Variable 2</th><th className="px-3 py-2 text-left">Coefficient</th><th className="px-3 py-2 text-left">p-value</th><th className="px-3 py-2 text-left">Significant (α=0.05)</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {corrData.top_pairs.map((p, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 font-semibold">{p.var1}</td>
                    <td className="px-3 py-2 font-semibold">{p.var2}</td>
                    <td className="px-3 py-2 font-mono">{p.coefficient}</td>
                    <td className="px-3 py-2 font-mono">{p.p_value}</td>
                    <td className="px-3 py-2">{p.significant_at_05 ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MULTIVARIATE */}
      {tab === 'multivariate' && (
        <div className="space-y-6">
          <div className="card-surface grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-500">Multivariate Method</label>
              <select value={multiType} onChange={(e) => setMultiType(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="pca">PCA Projection (2D)</option>
                <option value="parallel">Parallel Coordinates</option>
                <option value="grouped_summary">Grouped Statistical Summary</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Group By (Optional / Required for Grouped Summary)</label>
              <select value={multiGroup} onChange={(e) => setMultiGroup(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="">None</option>
                {catCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <button onClick={runMultivariate} className="btn-primary w-full">Compute Multivariate View</button>
            </div>
          </div>

          {multiData?.analysis_type === 'pca' && (
            <div className="card-surface p-5 space-y-4">
              <h3 className="text-base font-semibold">
                PCA Scatter Plot (Explained Variance: PC1 {multiData.explained_variance_ratio[0]}%, PC2 {multiData.explained_variance_ratio[1] ?? 0}%)
              </h3>
              <PlotlyChart
                style={{ height: 420 }}
                data={[{
                  type: 'scatter',
                  mode: 'markers',
                  x: multiData.points.map((p) => p.PC1),
                  y: multiData.points.map((p) => p.PC2),
                  text: multiData.points.map((p) => p.group || ''),
                  marker: { color: '#6366f1', size: 7, opacity: 0.75 },
                }]}
                layout={{ title: 'PCA 2D Component Projection', xaxis: { title: 'PC1' }, yaxis: { title: 'PC2' } }}
              />
            </div>
          )}

          {multiData?.analysis_type === 'parallel' && multiData.records?.length > 0 && (
            <div className="card-surface p-5">
              <PlotlyChart
                style={{ height: 420 }}
                data={[{
                  type: 'parcoords',
                  dimensions: multiData.features.map((f) => ({
                    label: f,
                    values: multiData.records.map((r) => Number(r[f])),
                  })),
                }]}
                layout={{ title: 'Parallel Coordinates' }}
              />
            </div>
          )}

          {multiData?.analysis_type === 'grouped_summary' && (
            <div className="card-surface overflow-x-auto p-5">
              <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                <thead>
                  <tr>
                    {Object.keys(multiData.rows[0] || {}).map((k) => <th key={k} className="px-3 py-2 text-left">{k}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {multiData.rows.map((r, i) => (
                    <tr key={i}>
                      {Object.values(r).map((v, j) => <td key={j} className="px-3 py-1.5 font-mono">{String(v)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
