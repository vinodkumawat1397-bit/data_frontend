import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, CheckCircle2, Info } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

export default function StatisticsPage() {
  const { activeDatasetId, activeDataset, markStepDone } = useApp();
  const navigate = useNavigate();

  const [category, setCategory] = useState('group_comparison');
  const [alpha, setAlpha] = useState(0.05);
  const [normCol, setNormCol] = useState('');
  const [normTest, setNormTest] = useState('shapiro');

  const [corrX, setCorrX] = useState('');
  const [corrY, setCorrY] = useState('');
  const [corrMethod, setCorrMethod] = useState('pearson');

  const [valCol, setValCol] = useState('');
  const [grpCol, setGrpCol] = useState('');
  const [secondValCol, setSecondValCol] = useState('');
  const [grpTest, setGrpTest] = useState('independent_t');
  const [correction, setCorrection] = useState('bonferroni');

  const [chiA, setChiA] = useState('');
  const [chiB, setChiB] = useState('');
  const [varTest, setVarTest] = useState('levene');

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!activeDatasetId) return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;

  const cols = activeDataset?.schema_metadata?.columns || [];
  const numCols = cols.filter((c) => c.kind === 'numerical');
  const catCols = cols.filter((c) => c.kind === 'categorical');

  const execute = async () => {
    setLoading(true);
    setError('');
    try {
      let res;
      if (category === 'normality') {
        res = await api.post('/statistics/normality', {
          dataset_id: activeDatasetId,
          column: normCol || numCols[0]?.name,
          test_type: normTest,
          alpha: Number(alpha),
        });
      } else if (category === 'correlation') {
        res = await api.post('/statistics/correlation', {
          dataset_id: activeDatasetId,
          column_x: corrX || numCols[0]?.name,
          column_y: corrY || numCols[1]?.name,
          method: corrMethod,
          alpha: Number(alpha),
        });
      } else if (category === 'group_comparison') {
        res = await api.post('/statistics/group-comparison', {
          dataset_id: activeDatasetId,
          value_column: valCol || numCols[0]?.name,
          group_column: grpCol || catCols[0]?.name,
          second_value_column: secondValCol || numCols[1]?.name,
          test_type: grpTest,
          alpha: Number(alpha),
          correction,
        });
      } else if (category === 'chi_square') {
        res = await api.post('/statistics/chi-square', {
          dataset_id: activeDatasetId,
          column_a: chiA || catCols[0]?.name,
          column_b: chiB || catCols[1]?.name,
          alpha: Number(alpha),
        });
      } else {
        res = await api.post('/statistics/variance', {
          dataset_id: activeDatasetId,
          value_column: valCol || numCols[0]?.name,
          group_column: grpCol || catCols[0]?.name,
          test_type: varTest,
          alpha: Number(alpha),
        });
      }
      setResult(res.data);
      markStepDone('statistics');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Statistical Analysis Suite</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Parametric & non-parametric inferential tests computed rigorously via SciPy and Statsmodels.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="card-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'group_comparison', label: 'Group Comparison' },
              { id: 'normality', label: 'Distribution / Normality' },
              { id: 'correlation', label: 'Correlation Test' },
              { id: 'chi_square', label: 'Chi-Square Independence' },
              { id: 'variance', label: 'Variance Homogeneity' },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => { setCategory(c.id); setResult(null); }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                  category === c.id ? 'bg-indigo-600 text-white' : 'btn-secondary'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="font-medium text-slate-500">Significance Level (α):</label>
            <select
              value={alpha}
              onChange={(e) => setAlpha(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value={0.01}>0.01 (99%)</option>
              <option value={0.05}>0.05 (95%)</option>
              <option value={0.10}>0.10 (90%)</option>
            </select>
          </div>
        </div>

        {/* Category Inputs */}
        {category === 'normality' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-500">Numerical Column</label>
              <select value={normCol || numCols[0]?.name || ''} onChange={(e) => setNormCol(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Normality Test</label>
              <select value={normTest} onChange={(e) => setNormTest(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="shapiro">Shapiro-Wilk Test</option>
                <option value="dagostino">D&apos;Agostino&apos;s K-squared Test</option>
                <option value="ks">Kolmogorov-Smirnov (Normal)</option>
              </select>
            </div>
            <div className="flex items-end"><button onClick={execute} className="btn-primary w-full">Run Test</button></div>
          </div>
        )}

        {category === 'correlation' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">Variable X</label>
              <select value={corrX || numCols[0]?.name || ''} onChange={(e) => setCorrX(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Variable Y</label>
              <select value={corrY || numCols[1]?.name || ''} onChange={(e) => setCorrY(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Method</label>
              <select value={corrMethod} onChange={(e) => setCorrMethod(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="pearson">Pearson r</option>
                <option value="spearman">Spearman ρ</option>
              </select>
            </div>
            <div className="flex items-end"><button onClick={execute} className="btn-primary w-full">Run Test</button></div>
          </div>
        )}

        {category === 'group_comparison' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
            <div>
              <label className="block text-xs font-medium text-slate-500">Statistical Test</label>
              <select value={grpTest} onChange={(e) => setGrpTest(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="independent_t">Independent Samples t-test</option>
                <option value="paired_t">Paired Samples t-test</option>
                <option value="oneway_anova">One-Way ANOVA</option>
                <option value="welch_anova">Welch&apos;s ANOVA</option>
                <option value="mann_whitney">Mann-Whitney U Test</option>
                <option value="wilcoxon">Wilcoxon Signed-Rank Test</option>
                <option value="kruskal">Kruskal-Wallis H Test</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Outcome Variable (Numerical)</label>
              <select value={valCol || numCols[0]?.name || ''} onChange={(e) => setValCol(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            {['paired_t', 'wilcoxon'].includes(grpTest) ? (
              <div>
                <label className="block text-xs font-medium text-slate-500">Second Paired Variable</label>
                <select value={secondValCol || numCols[1]?.name || ''} onChange={(e) => setSecondValCol(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-500">Grouping Variable</label>
                <select value={grpCol || catCols[0]?.name || ''} onChange={(e) => setGrpCol(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {catCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-500">Post-Hoc Correction</label>
              <select value={correction} onChange={(e) => setCorrection(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="bonferroni">Bonferroni</option>
                <option value="holm">Holm-Bonferroni</option>
                <option value="none">None</option>
              </select>
            </div>
            <div className="flex items-end"><button onClick={execute} className="btn-primary w-full">Execute Test</button></div>
          </div>
        )}

        {category === 'chi_square' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-500">Categorical Variable A</label>
              <select value={chiA || catCols[0]?.name || ''} onChange={(e) => setChiA(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {catCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Categorical Variable B</label>
              <select value={chiB || catCols[1]?.name || ''} onChange={(e) => setChiB(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {catCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex items-end"><button onClick={execute} className="btn-primary w-full">Run Chi-Square</button></div>
          </div>
        )}

        {category === 'variance' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-500">Test</label>
              <select value={varTest} onChange={(e) => setVarTest(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                <option value="levene">Levene&apos;s Test</option>
                <option value="bartlett">Bartlett&apos;s Test</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Value Column</label>
              <select value={valCol || numCols[0]?.name || ''} onChange={(e) => setValCol(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Grouping Column</label>
              <select value={grpCol || catCols[0]?.name || ''} onChange={(e) => setGrpCol(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                {catCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex items-end"><button onClick={execute} className="btn-primary w-full">Run Variance Test</button></div>
          </div>
        )}
      </div>

      {loading && <LoadingSpinner label="Computing statistical test..." />}

      {result && (
        <div className="card-surface p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Activity className="h-6 w-6 text-indigo-600" />
              <div>
                <h2 className="text-lg font-bold">{result.test_name}</h2>
                <p className="text-xs text-slate-500">Variables: {JSON.stringify(result.selected_variables)}</p>
              </div>
            </div>
            <span className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
              result.decision === 'Reject H0'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}>
              {result.decision} (α = {result.significance_level})
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div className="text-[11px] uppercase text-slate-400">Test Statistic</div>
              <div className="mt-1 text-xl font-bold font-mono">{result.test_statistic}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div className="text-[11px] uppercase text-slate-400">p-value</div>
              <div className="mt-1 text-xl font-bold font-mono">{result.p_value}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div className="text-[11px] uppercase text-slate-400">Effect Size</div>
              <div className="mt-1 text-sm font-bold">
                {result.effect_size ? `${result.effect_size.metric}: ${result.effect_size.value}` : 'N/A'}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <div className="text-[11px] uppercase text-slate-400">Confidence Interval</div>
              <div className="mt-1 text-sm font-bold font-mono">
                {result.confidence_interval ? `[${result.confidence_interval.lower}, ${result.confidence_interval.upper}] (${result.confidence_interval.level}%)` : 'N/A'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="font-semibold text-slate-500">H0 (Null Hypothesis)</div>
              <p className="mt-1 text-sm">{result.null_hypothesis}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="font-semibold text-slate-500">H1 (Alternative Hypothesis)</div>
              <p className="mt-1 text-sm">{result.alternative_hypothesis}</p>
            </div>
          </div>

          <div className="rounded-xl bg-indigo-50/70 p-4 text-sm text-slate-800 dark:bg-indigo-950/40 dark:text-slate-200">
            <div className="mb-1 flex items-center gap-2 font-semibold text-indigo-700 dark:text-indigo-300">
              <CheckCircle2 className="h-4 w-4" /> Statistical Conclusion
            </div>
            <p>{result.interpretation}</p>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
              <Info className="h-3.5 w-3.5" /> Assumptions & Limitations
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {(result.assumptions_and_limitations || []).map((a, i) => (
                <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/70">{a}</li>
              ))}
            </ul>
          </div>

          {result.multiple_comparisons?.length > 0 && (
            <div className="overflow-x-auto">
              <h4 className="mb-2 text-xs font-semibold uppercase text-slate-400">Post-Hoc Pairwise Comparisons</h4>
              <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                <thead><tr><th className="px-3 py-2 text-left">Group 1</th><th className="px-3 py-2 text-left">Group 2</th><th className="px-3 py-2 text-left">Raw p</th><th className="px-3 py-2 text-left">Adjusted p</th><th className="px-3 py-2 text-left">Significant</th></tr></thead>
                <tbody>
                  {result.multiple_comparisons.map((mc, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-1.5">{mc.group_1}</td>
                      <td className="px-3 py-1.5">{mc.group_2}</td>
                      <td className="px-3 py-1.5 font-mono">{mc.raw_p}</td>
                      <td className="px-3 py-1.5 font-mono">{mc.adjusted_p}</td>
                      <td className="px-3 py-1.5">{mc.significant ? 'Yes' : 'No'}</td>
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
