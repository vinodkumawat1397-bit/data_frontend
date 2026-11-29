import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  AlertTriangle,
  Calendar,
  Columns,
  Copy,
  Database,
  HardDrive,
  Hash,
  Sparkles,
  Tag,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import PlotlyChart from '../components/PlotlyChart';
import { EmptyState, ErrorBanner, KpiCard, LoadingSpinner } from '../components/UIStates';

export default function DashboardPage() {
  const { activeDatasetId, activeDataset, notifications, notify, markStepDone } = useApp();
  const navigate = useNavigate();

  const [eda, setEda] = useState(null);
  const [aiInsights, setAiInsights] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeDatasetId) return;
    let mounted = true;
    setLoading(true);
    setError('');
    setAiInsights(activeDataset?.ai_summary || '');
    api
      .get(`/eda/overview/${activeDatasetId}`)
      .then((res) => {
        if (mounted) {
          setEda(res.data);
          markStepDone('dashboard');
        }
      })
      .catch((err) => {
        if (mounted) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [activeDatasetId, activeDataset?.ai_summary, markStepDone]);

  const generateInsights = async () => {
    setAiLoading(true);
    setError('');
    try {
      const res = await api.post('/ai/dataset-insights', { dataset_id: activeDatasetId, eda_summary: eda });
      setAiInsights(res.data.insights);
      notify('success', 'AI Overview Generated', 'Gemini analyzed your computed dataset metrics.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  if (!activeDatasetId) {
    return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;
  }

  if (loading && !eda) return <LoadingSpinner label="Computing dataset KPIs and interactive visualizations..." />;

  const ov = eda?.overview;
  const corr = eda?.correlation;
  const numDist = eda?.primary_numerical_distribution;
  const catDist = eda?.primary_categorical_frequency;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Analytics Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live dataset health, structural distribution, correlations, and AI research summary.
          </p>
        </div>
        <button onClick={generateInsights} disabled={aiLoading || !eda} className="btn-primary">
          <Sparkles className="h-4 w-4" />
          {aiLoading ? 'Generating Gemini Summary...' : 'Generate AI Dataset Overview'}
        </button>
      </div>

      <ErrorBanner message={error} />

      {ov && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KpiCard label="Total Rows" value={ov.total_rows.toLocaleString()} icon={Database} accent="indigo" />
          <KpiCard label="Total Columns" value={ov.total_columns} icon={Columns} accent="purple" />
          <KpiCard label="Missing Values" value={ov.missing_values.toLocaleString()} icon={AlertTriangle} accent="amber" />
          <KpiCard label="Duplicate Records" value={ov.duplicate_records.toLocaleString()} icon={Copy} accent="rose" />
          <KpiCard label="Numerical Columns" value={ov.numerical_columns} icon={Hash} accent="sky" />
          <KpiCard label="Categorical Columns" value={ov.categorical_columns} icon={Tag} accent="emerald" />
          <KpiCard label="Date/Time Columns" value={ov.datetime_columns} icon={Calendar} accent="indigo" />
          <KpiCard label="Memory Usage" value={`${(ov.memory_usage_bytes / 1024).toFixed(1)} KB`} icon={HardDrive} accent="purple" />
        </div>
      )}

      {/* AI Overview + Quality Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card-surface p-5 lg:col-span-2">
          <div className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            <span>AI-Generated Dataset Overview</span>
          </div>
          {aiInsights ? (
            <div className="prose prose-sm mt-3 max-w-none dark:prose-invert">
              <ReactMarkdown>{aiInsights}</ReactMarkdown>
            </div>
          ) : (
            <div className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              Click <strong>Generate AI Dataset Overview</strong> to have Gemini interpret your computed EDA summary, distributions, and quality flags.
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <h3 className="text-base font-semibold">Recommended Next Steps & Activity</h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            {(eda?.suggested_next_steps || []).map((step, i) => (
              <li key={i} className="rounded-lg bg-indigo-50/70 px-3 py-2 dark:bg-indigo-950/30">
                {step}
              </li>
            ))}
          </ul>
          <h4 className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">Recent Operations</h4>
          <div className="mt-2 space-y-1.5 text-xs">
            {notifications.slice(0, 4).map((n) => (
              <div key={n.id} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60">
                <span className="truncate font-medium">{n.title}</span>
                <span className="text-slate-400">{n.ts}</span>
              </div>
            ))}
            {notifications.length === 0 && <p className="text-slate-400">Dataset ready for exploration.</p>}
          </div>
        </div>
      </div>

      {/* Automatic Visualizations Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Data Type Distribution */}
        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold">Data Type Distribution</h3>
          {eda?.type_distribution && (
            <PlotlyChart
              data={[
                {
                  type: 'pie',
                  hole: 0.45,
                  labels: eda.type_distribution.map((d) => d.type),
                  values: eda.type_distribution.map((d) => d.count),
                  marker: { colors: ['#6366f1', '#10b981', '#f59e0b'] },
                },
              ]}
              layout={{ title: 'Column Types' }}
            />
          )}
        </div>

        {/* Missing Values Chart */}
        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold">Missing Values by Column</h3>
          {eda?.missing_chart?.length > 0 ? (
            <PlotlyChart
              data={[
                {
                  type: 'bar',
                  x: eda.missing_chart.map((m) => m.column),
                  y: eda.missing_chart.map((m) => m.missing_count),
                  marker: { color: '#f59e0b' },
                },
              ]}
              layout={{ title: 'Missing Cell Counts', yaxis: { title: 'Count' } }}
            />
          ) : (
            <div className="flex h-[320px] items-center justify-center text-sm text-emerald-600">
              No missing values detected across any column.
            </div>
          )}
        </div>

        {/* Numerical Distribution */}
        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold">
            Numerical Distribution {numDist ? `— ${numDist.column}` : ''}
          </h3>
          {numDist ? (
            <PlotlyChart
              data={[
                {
                  type: 'histogram',
                  x: numDist.values,
                  nbinsx: 25,
                  marker: { color: '#6366f1', opacity: 0.85 },
                },
              ]}
              layout={{ title: `Histogram of ${numDist.column}`, xaxis: { title: numDist.column }, yaxis: { title: 'Frequency' } }}
            />
          ) : (
            <div className="flex h-[320px] items-center justify-center text-sm text-slate-400">No numerical columns available.</div>
          )}
        </div>

        {/* Categorical Variable Frequency */}
        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold">
            Categorical Frequency {catDist ? `— ${catDist.column}` : ''}
          </h3>
          {catDist ? (
            <PlotlyChart
              data={[
                {
                  type: 'bar',
                  x: catDist.frequency_table.map((f) => f.category),
                  y: catDist.frequency_table.map((f) => f.count),
                  marker: { color: '#8b5cf6' },
                },
              ]}
              layout={{ title: `Top Categories in ${catDist.column}`, yaxis: { title: 'Count' } }}
            />
          ) : (
            <div className="flex h-[320px] items-center justify-center text-sm text-slate-400">No categorical columns available.</div>
          )}
        </div>
      </div>

      {/* Correlation Heatmap */}
      {corr?.columns?.length >= 2 && (
        <div className="card-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold">Correlation Heatmap (Pearson)</h3>
            <span className="text-xs text-slate-500">Correlation does not imply causation</span>
          </div>
          <PlotlyChart
            style={{ height: 420 }}
            data={[
              {
                type: 'heatmap',
                z: corr.matrix,
                x: corr.columns,
                y: corr.columns,
                colorscale: 'RdBu',
                zmin: -1,
                zmax: 1,
                reversescale: true,
              },
            ]}
            layout={{ title: 'Numerical Feature Correlation Matrix' }}
          />
        </div>
      )}
    </div>
  );
}
