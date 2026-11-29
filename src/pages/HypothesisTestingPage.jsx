import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { CheckCircle2, Download, FlaskConical, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

export default function HypothesisTestingPage() {
  const { activeDatasetId, activeDataset, notify, markStepDone } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [hypotheses, setHypotheses] = useState([]);
  const [selectedHypId, setSelectedHypId] = useState(searchParams.get('hypothesisId') || '');
  const [indepVar, setIndepVar] = useState('');
  const [depVar, setDepVar] = useState('');
  const [testName, setTestName] = useState('independent_t');
  const [alpha, setAlpha] = useState(0.05);
  const [paired, setPaired] = useState(false);
  const [includeAi, setIncludeAi] = useState(true);

  const [recommendation, setRecommendation] = useState(null);
  const [assumptions, setAssumptions] = useState([]);
  const [result, setResult] = useState(null);
  const [pastResults, setPastResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const cols = activeDataset?.schema_metadata?.columns || [];

  const loadData = useCallback(async () => {
    if (!activeDatasetId) return;
    try {
      const [hRes, rRes] = await Promise.all([
        api.get(`/hypotheses/${activeDatasetId}`),
        api.get(`/hypothesis-testing/dataset/${activeDatasetId}`),
      ]);
      const hList = hRes.data.hypotheses || [];
      setHypotheses(hList);
      setPastResults(rRes.data.results || []);
      const targetId = searchParams.get('hypothesisId') || selectedHypId;
      if (targetId) {
        const match = hList.find((h) => h.id === targetId);
        if (match) {
          setSelectedHypId(match.id);
          setIndepVar(match.independent_variable || '');
          setDepVar(match.dependent_variable || '');
          if (match.suggested_test) setTestName(match.suggested_test);
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [activeDatasetId, searchParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onSelectHypothesis = (id) => {
    setSelectedHypId(id);
    const match = hypotheses.find((h) => h.id === id);
    if (match) {
      setIndepVar(match.independent_variable || '');
      setDepVar(match.dependent_variable || '');
      if (match.suggested_test) setTestName(match.suggested_test);
    }
  };

  const handleRecommend = async () => {
    setError('');
    try {
      const res = await api.post('/hypothesis-testing/recommend-test', {
        dataset_id: activeDatasetId,
        hypothesis_id: selectedHypId || null,
        independent_variable: indepVar,
        dependent_variable: depVar,
        paired,
      });
      setRecommendation(res.data);
      setTestName(res.data.recommended_test);
      notify('info', 'Test Recommended', `Suggested: ${res.data.recommended_test}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleValidateAssumptions = async () => {
    setError('');
    try {
      const res = await api.post('/hypothesis-testing/validate-assumptions', {
        dataset_id: activeDatasetId,
        test_name: testName,
        independent_variable: indepVar,
        dependent_variable: depVar,
        alpha: Number(alpha),
      });
      setAssumptions(res.data.assumption_checks || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleExecuteTest = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/hypothesis-testing/execute', {
        dataset_id: activeDatasetId,
        hypothesis_id: selectedHypId || null,
        test_name: testName,
        independent_variable: indepVar,
        dependent_variable: depVar,
        alpha: Number(alpha),
        include_ai_interpretation: includeAi,
      });
      setResult(res.data);
      setAssumptions(res.data.assumption_checks || []);
      markStepDone('hypothesis_testing');
      notify('success', 'Hypothesis Test Executed', `${res.data.test_name}: ${res.data.decision}`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const exportResultJson = (resObj) => {
    const blob = new Blob([JSON.stringify(resObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hypothesis_test_${resObj.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeDatasetId) return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hypothesis Testing Engine</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Recommend tests, validate statistical assumptions, compute SciPy/Statsmodels p-values & effect sizes, and review Gemini explanations.
        </p>
      </div>

      <ErrorBanner message={error} />

      {/* Workflow Configuration */}
      <div className="card-surface p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-500">Step 1: Saved Hypothesis (Optional)</label>
            <select value={selectedHypId} onChange={(e) => onSelectHypothesis(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Custom variable selection</option>
              {hypotheses.map((h) => <option key={h.id} value={h.id}>{h.title} ({h.status})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">Step 2a: Independent / Grouping Variable</label>
            <select value={indepVar} onChange={(e) => setIndepVar(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Select column...</option>
              {cols.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">Step 2b: Dependent / Outcome Variable</label>
            <select value={depVar} onChange={(e) => setDepVar(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Select column...</option>
              {cols.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-500">Step 3: Statistical Test</label>
            <select value={testName} onChange={(e) => setTestName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="independent_t">Independent Samples t-test</option>
              <option value="paired_t">Paired Samples t-test</option>
              <option value="oneway_anova">One-Way ANOVA</option>
              <option value="welch_anova">Welch&apos;s ANOVA</option>
              <option value="mann_whitney">Mann-Whitney U Test</option>
              <option value="wilcoxon">Wilcoxon Signed-Rank Test</option>
              <option value="kruskal">Kruskal-Wallis H Test</option>
              <option value="pearson">Pearson Correlation</option>
              <option value="spearman">Spearman Correlation</option>
              <option value="chi_square">Chi-Square Independence</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">Significance Level (α)</label>
            <select value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value={0.01}>0.01</option>
              <option value={0.05}>0.05</option>
              <option value={0.10}>0.10</option>
            </select>
          </div>
          <div className="flex items-end gap-4">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={paired} onChange={(e) => setPaired(e.target.checked)} />
              Paired samples
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={includeAi} onChange={(e) => setIncludeAi(e.target.checked)} />
              Gemini explanation
            </label>
          </div>
          <div className="flex items-end gap-2">
            <button onClick={handleRecommend} className="btn-secondary text-xs">Recommend</button>
            <button onClick={handleValidateAssumptions} className="btn-secondary text-xs">Check Assumptions</button>
            <button onClick={handleExecuteTest} disabled={loading} className="btn-primary text-xs">
              <FlaskConical className="h-4 w-4" /> Execute
            </button>
          </div>
        </div>

        {recommendation && (
          <div className="rounded-xl bg-indigo-50/70 p-3 text-xs dark:bg-indigo-950/40">
            <strong>Recommended: {recommendation.recommended_test}</strong> — {recommendation.rationale.join(' ')}{' '}
            {recommendation.alternatives?.length > 0 && `(Alternatives: ${recommendation.alternatives.join(', ')})`}
          </div>
        )}

        {assumptions.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <ShieldCheck className="h-4 w-4 text-indigo-600" /> Assumption Validation Checks
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {assumptions.map((a, idx) => (
                <div key={idx} className={`rounded-xl border p-3 text-xs ${
                  a.passed ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30' : 'border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30'
                }`}>
                  <div className="flex items-center gap-1.5 font-semibold">
                    {a.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5 text-amber-600" />}
                    {a.assumption}
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{a.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {loading && <LoadingSpinner label="Running hypothesis test and interpretation..." />}

      {/* Result Dashboard */}
      {result && (
        <div className="card-surface p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold">{result.test_name}</h2>
              <p className="text-xs text-slate-500">{result.variables.independent} vs {result.variables.dependent}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                result.decision === 'Reject H0' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }`}>
                {result.decision} (α = {result.significance_level})
              </span>
              <button onClick={() => exportResultJson(result)} className="btn-secondary text-xs">
                <Download className="h-3.5 w-3.5" /> Export Result
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="text-[10px] uppercase text-slate-400">Test Statistic</div><div className="mt-1 text-lg font-bold font-mono">{result.test_statistic}</div></div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="text-[10px] uppercase text-slate-400">p-value</div><div className="mt-1 text-lg font-bold font-mono">{result.p_value}</div></div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="text-[10px] uppercase text-slate-400">Effect Size</div><div className="mt-1 text-sm font-bold">{result.effect_size ? `${result.effect_size.metric}: ${result.effect_size.value}` : 'N/A'}</div></div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><div className="text-[10px] uppercase text-slate-400">Confidence Interval</div><div className="mt-1 text-sm font-bold font-mono">{result.confidence_interval ? `[${result.confidence_interval.lower}, ${result.confidence_interval.upper}]` : 'N/A'}</div></div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
            <div><strong>H0:</strong> {result.null_hypothesis}</div>
            <div className="mt-1"><strong>H1:</strong> {result.alternative_hypothesis}</div>
            <div className="mt-3 font-semibold text-indigo-700 dark:text-indigo-300">{result.statistical_conclusion}</div>
          </div>

          {result.ai_interpretation && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900 dark:bg-indigo-950/30">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase text-indigo-700 dark:text-indigo-300">
                <Sparkles className="h-4 w-4" /> Plain-English Gemini Interpretation
              </div>
              <div className="prose prose-sm max-w-none dark:prose-invert">
                <ReactMarkdown>{result.ai_interpretation}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Past Results */}
      {pastResults.length > 0 && (
        <div className="card-surface p-5">
          <h3 className="mb-3 text-base font-semibold">Saved Hypothesis Test Results ({pastResults.length})</h3>
          <div className="space-y-2 text-xs">
            {pastResults.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5 dark:bg-slate-800">
                <div>
                  <strong>{r.test_name}</strong> ({r.variables.independent} vs {r.variables.dependent})
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono">p = {r.p_value}</span>
                  <span className="font-semibold">{r.decision}</span>
                  <button onClick={() => setResult(r)} className="text-indigo-600 underline">View</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
