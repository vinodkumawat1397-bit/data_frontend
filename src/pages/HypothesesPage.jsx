import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Edit3,
  FlaskConical,
  Lightbulb,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

const EXAMPLE_QUESTIONS = [
  'Does study time affect examination performance?',
  'Is there a relationship between advertising expenditure and sales?',
  'Do different customer groups have different average spending?',
  'Does age have a significant relationship with income?',
];

export default function HypothesesPage() {
  const { activeDatasetId, activeDataset, notify, markStepDone } = useApp();
  const navigate = useNavigate();

  const [question, setQuestion] = useState('');
  const [maxHyps, setMaxHyps] = useState(4);
  const [hypotheses, setHypotheses] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState({
    title: '',
    research_question: '',
    independent_variable: '',
    dependent_variable: '',
    null_hypothesis: '',
    alternative_hypothesis: '',
    suggested_test: 'independent_t',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const cols = activeDataset?.schema_metadata?.columns || [];

  const loadHypotheses = useCallback(async () => {
    if (!activeDatasetId) return;
    try {
      const res = await api.get(`/hypotheses/${activeDatasetId}`);
      setHypotheses(res.data.hypotheses || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [activeDatasetId]);

  useEffect(() => {
    loadHypotheses();
  }, [loadHypotheses]);

  const generate = async (autoGenerate = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/hypotheses/generate', {
        dataset_id: activeDatasetId,
        research_question: autoGenerate ? null : question,
        auto_generate: autoGenerate,
        max_hypotheses: Number(maxHyps),
      });
      notify('success', 'Hypotheses Generated', `${res.data.hypotheses.length} candidate hypotheses saved to library.`);
      markStepDone('hypotheses');
      await loadHypotheses();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/hypotheses/${id}`, { status });
      await loadHypotheses();
      notify('info', `Hypothesis ${status}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const saveEdit = async (id) => {
    try {
      await api.put(`/hypotheses/${id}`, editDraft);
      setEditingId(null);
      await loadHypotheses();
      notify('success', 'Hypothesis Updated');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const removeHypothesis = async (id) => {
    try {
      await api.delete(`/hypotheses/${id}`);
      await loadHypotheses();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const createManual = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/hypotheses/save', {
        dataset_id: activeDatasetId,
        ...manual,
        relevant_columns: [manual.independent_variable, manual.dependent_variable].filter(Boolean),
        status: 'accepted',
        source: 'manual',
      });
      setShowManual(false);
      setManual({
        title: '',
        research_question: '',
        independent_variable: '',
        dependent_variable: '',
        null_hypothesis: '',
        alternative_hypothesis: '',
        suggested_test: 'independent_t',
      });
      markStepDone('hypotheses');
      await loadHypotheses();
      notify('success', 'Custom Hypothesis Saved');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (!activeDatasetId) return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">AI Hypothesis Generator</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate testable scientific hypotheses grounded in dataset schema, statistics, and correlations.
          </p>
        </div>
        <button onClick={() => setShowManual((v) => !v)} className="btn-secondary">
          <Plus className="h-4 w-4" /> Add Custom Hypothesis
        </button>
      </div>

      <ErrorBanner message={error} />

      {/* Generator Card */}
      <div className="card-surface p-6 space-y-4">
        <label className="block text-sm font-semibold">What do you want to investigate in your dataset?</label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., Does study time affect examination performance?"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
          />
          <select
            value={maxHyps}
            onChange={(e) => setMaxHyps(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value={3}>3 Hypotheses</option>
            <option value={5}>5 Hypotheses</option>
            <option value={7}>7 Hypotheses</option>
          </select>
          <button onClick={() => generate(false)} disabled={loading || !question.trim()} className="btn-primary">
            <Lightbulb className="h-4 w-4" /> Generate from Question
          </button>
          <button onClick={() => generate(true)} disabled={loading} className="btn-secondary border-indigo-200 text-indigo-700 dark:border-indigo-800 dark:text-indigo-300">
            <Sparkles className="h-4 w-4" /> Generate Hypotheses Automatically
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => setQuestion(q)}
              className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Manual Hypothesis Form */}
      {showManual && (
        <form onSubmit={createManual} className="card-surface p-6 space-y-4">
          <h3 className="text-base font-semibold">Create Custom Hypothesis</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <input required placeholder="Hypothesis Title" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={manual.suggested_test} onChange={(e) => setManual({ ...manual, suggested_test: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="independent_t">Independent Samples t-test</option>
              <option value="paired_t">Paired Samples t-test</option>
              <option value="oneway_anova">One-Way ANOVA</option>
              <option value="mann_whitney">Mann-Whitney U</option>
              <option value="kruskal">Kruskal-Wallis</option>
              <option value="pearson">Pearson Correlation</option>
              <option value="spearman">Spearman Correlation</option>
              <option value="chi_square">Chi-Square Independence</option>
            </select>
            <select required value={manual.independent_variable} onChange={(e) => setManual({ ...manual, independent_variable: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Independent Variable...</option>
              {cols.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>)}
            </select>
            <select required value={manual.dependent_variable} onChange={(e) => setManual({ ...manual, dependent_variable: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="">Dependent Variable...</option>
              {cols.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>)}
            </select>
            <input required placeholder="Research Question" value={manual.research_question} onChange={(e) => setManual({ ...manual, research_question: e.target.value })} className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input required placeholder="H0: Null Hypothesis" value={manual.null_hypothesis} onChange={(e) => setManual({ ...manual, null_hypothesis: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input required placeholder="H1: Alternative Hypothesis" value={manual.alternative_hypothesis} onChange={(e) => setManual({ ...manual, alternative_hypothesis: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowManual(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save to Library</button>
          </div>
        </form>
      )}

      {loading && <LoadingSpinner label="Gemini is formulating ranked testable hypotheses..." />}

      {/* Hypothesis Library */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Hypothesis Library ({hypotheses.length})</h2>
        {hypotheses.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-slate-500">
            No saved hypotheses yet. Ask a research question above, auto-generate with Gemini, or add one manually.
          </div>
        ) : (
          hypotheses.map((h) => (
            <div key={h.id} className="card-surface p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      h.status === 'tested' ? 'bg-emerald-100 text-emerald-800' :
                      h.status === 'accepted' ? 'bg-indigo-100 text-indigo-800' :
                      h.status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {h.status}
                    </span>
                    <span className="text-xs text-slate-400">Relevance: {Math.round(h.relevance_score * 100)}%</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] dark:bg-slate-800">{h.suggested_test}</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold">{h.title}</h3>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button onClick={() => updateStatus(h.id, 'accepted')} className="btn-secondary px-2.5 py-1.5 text-xs text-emerald-600"><Check className="h-3.5 w-3.5" /> Accept</button>
                  <button onClick={() => { setEditingId(h.id); setEditDraft({ title: h.title, null_hypothesis: h.null_hypothesis, alternative_hypothesis: h.alternative_hypothesis }); }} className="btn-secondary px-2.5 py-1.5 text-xs"><Edit3 className="h-3.5 w-3.5" /> Edit</button>
                  <button onClick={() => updateStatus(h.id, 'rejected')} className="btn-secondary px-2.5 py-1.5 text-xs text-rose-600"><X className="h-3.5 w-3.5" /> Reject</button>
                  <button onClick={() => removeHypothesis(h.id)} className="btn-secondary px-2.5 py-1.5 text-xs"><Trash2 className="h-3.5 w-3.5" /></button>
                  <button onClick={() => navigate(`/hypothesis-testing?hypothesisId=${h.id}`)} className="btn-primary px-3 py-1.5 text-xs">
                    <FlaskConical className="h-3.5 w-3.5" /> Send to Testing
                  </button>
                </div>
              </div>

              {editingId === h.id ? (
                <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                  <input value={editDraft.title || ''} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} className="w-full rounded-lg border px-3 py-1.5 text-xs dark:bg-slate-900" />
                  <input value={editDraft.null_hypothesis || ''} onChange={(e) => setEditDraft({ ...editDraft, null_hypothesis: e.target.value })} className="w-full rounded-lg border px-3 py-1.5 text-xs dark:bg-slate-900" />
                  <input value={editDraft.alternative_hypothesis || ''} onChange={(e) => setEditDraft({ ...editDraft, alternative_hypothesis: e.target.value })} className="w-full rounded-lg border px-3 py-1.5 text-xs dark:bg-slate-900" />
                  <div className="flex gap-2">
                    <button onClick={() => saveEdit(h.id)} className="btn-primary px-3 py-1 text-xs">Save</button>
                    <button onClick={() => setEditingId(null)} className="btn-secondary px-3 py-1 text-xs">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <div><strong>Research Question:</strong> {h.research_question}</div>
                    <div className="mt-1"><strong>Variables:</strong> {h.independent_variable || '-'} → {h.dependent_variable || '-'}</div>
                    {h.test_rationale && <div className="mt-1 text-slate-500"><strong>Rationale:</strong> {h.test_rationale}</div>}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <div><strong>H0:</strong> {h.null_hypothesis}</div>
                    <div className="mt-1"><strong>H1:</strong> {h.alternative_hypothesis}</div>
                    {h.limitations && <div className="mt-1 text-amber-700 dark:text-amber-300"><strong>Limitations:</strong> {h.limitations}</div>}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
