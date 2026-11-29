import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Download,
  History,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import PlotlyChart from '../components/PlotlyChart';
import { ConfirmModal, EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

export default function CleaningPage() {
  const { activeDatasetId, activeDataset, refreshDatasets, notify, markStepDone } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('missing');
  const [missingCols, setMissingCols] = useState([]);
  const [selectedCols, setSelectedCols] = useState([]);
  const [strategy, setStrategy] = useState('median');
  const [constantVal, setConstantVal] = useState('');
  const [dupInfo, setDupInfo] = useState(null);
  const [dupKeep, setDupKeep] = useState('first');
  const [outlierCol, setOutlierCol] = useState('');
  const [outlierMethod, setOutlierMethod] = useState('iqr');
  const [outlierThreshold, setOutlierThreshold] = useState(1.5);
  const [outlierResult, setOutlierResult] = useState(null);
  const [transformOp, setTransformOp] = useState('standard');
  const [transformCols, setTransformCols] = useState([]);
  const [transformParamA, setTransformParamA] = useState('');
  const [transformParamB, setTransformParamB] = useState('');
  const [transformParamC, setTransformParamC] = useState('sum');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', danger: false, onConfirm: null });

  const allCols = activeDataset?.schema_metadata?.columns || [];
  const numCols = allCols.filter((c) => c.kind === 'numerical');

  const loadCleaningState = useCallback(async () => {
    if (!activeDatasetId) return;
    setLoading(true);
    setError('');
    try {
      const [missRes, histRes, dupRes] = await Promise.all([
        api.get(`/cleaning/missing-analysis/${activeDatasetId}`),
        api.get('/cleaning/history', { params: { dataset_id: activeDatasetId } }),
        api.post('/cleaning/remove-duplicates', { dataset_id: activeDatasetId, action: 'preview', keep: 'first', confirm: false }),
      ]);
      setMissingCols(missRes.data.columns || []);
      setHistory(histRes.data.history || []);
      setDupInfo(dupRes.data);
      if (!outlierCol && numCols.length > 0) setOutlierCol(numCols[0].name);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeDatasetId]);

  useEffect(() => {
    loadCleaningState();
  }, [loadCleaningState]);

  const askConfirm = (title, message, onConfirm, danger = false) => {
    setConfirmModal({
      open: true,
      title,
      message,
      danger,
      onConfirm: async () => {
        setConfirmModal((m) => ({ ...m, open: false }));
        await onConfirm();
      },
    });
  };

  const toggleCol = (list, setList, name) => {
    setList((prev) => (prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]));
  };

  const applyMissingTreatment = () => {
    if (selectedCols.length === 0) {
      setError('Select at least one column first.');
      return;
    }
    askConfirm(
      'Apply Missing Value Treatment',
      `Create a new cleaned dataset version applying '${strategy}' to: ${selectedCols.join(', ')}? The original dataset remains preserved.`,
      async () => {
        setLoading(true);
        setError('');
        try {
          const res = await api.post('/cleaning/missing-values', {
            dataset_id: activeDatasetId,
            columns: selectedCols,
            strategy,
            constant_value: strategy === 'constant' ? constantVal : null,
            confirm: true,
          });
          notify('success', 'Cleaned Version Created', res.data.summary);
          markStepDone('cleaning');
          setSelectedCols([]);
          await refreshDatasets();
          await loadCleaningState();
        } catch (err) {
          setError(extractErrorMessage(err));
        } finally {
          setLoading(false);
        }
      }
    );
  };

  const removeDuplicates = () => {
    askConfirm(
      'Remove Duplicate Rows',
      `Remove duplicate rows (keeping '${dupKeep}')? Original version stays intact for Undo/Reset.`,
      async () => {
        setLoading(true);
        setError('');
        try {
          const res = await api.post('/cleaning/remove-duplicates', {
            dataset_id: activeDatasetId,
            action: 'remove',
            keep: dupKeep,
            confirm: true,
          });
          notify('success', 'Duplicates Removed', res.data.summary);
          markStepDone('cleaning');
          await refreshDatasets();
          await loadCleaningState();
        } catch (err) {
          setError(extractErrorMessage(err));
        } finally {
          setLoading(false);
        }
      },
      true
    );
  };

  const runOutliers = async (treatment = 'inspect') => {
    if (!outlierCol) {
      setError('Select a numerical column for outlier detection.');
      return;
    }
    const exec = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.post('/cleaning/outliers', {
          dataset_id: activeDatasetId,
          columns: [outlierCol],
          method: outlierMethod,
          threshold: Number(outlierThreshold),
          treatment,
          confirm: true,
        });
        setOutlierResult(res.data);
        if (treatment !== 'inspect') {
          notify('success', 'Outlier Treatment Applied', res.data.summary);
          markStepDone('cleaning');
          await refreshDatasets();
          await loadCleaningState();
        }
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    if (treatment === 'inspect') {
      await exec();
    } else {
      askConfirm(
        `Apply Outlier Treatment (${treatment})`,
        `Confirm applying '${treatment}' on '${outlierCol}' using ${outlierMethod.toUpperCase()}?`,
        exec,
        treatment === 'filter'
      );
    }
  };

  const runTransform = () => {
    const params = {};
    if (transformOp === 'cast_type') params.target_type = transformParamA || 'float';
    if (transformOp === 'rename') {
      params.old_name = transformCols[0];
      params.new_name = transformParamA;
    }
    if (transformOp === 'derive_column') {
      params.new_name = transformParamA;
      params.derive_op = transformParamC;
      params.col_a = transformCols[0];
      params.col_b = transformParamB;
    }

    askConfirm(
      'Apply Data Transformation',
      `Confirm applying '${transformOp}' transformation to create a new dataset version?`,
      async () => {
        setLoading(true);
        setError('');
        try {
          const res = await api.post('/cleaning/transform', {
            dataset_id: activeDatasetId,
            operation: transformOp,
            columns: transformCols,
            params,
            confirm: true,
          });
          notify('success', 'Transformation Complete', res.data.summary);
          markStepDone('cleaning');
          setTransformCols([]);
          await refreshDatasets();
          await loadCleaningState();
        } catch (err) {
          setError(extractErrorMessage(err));
        } finally {
          setLoading(false);
        }
      },
      transformOp === 'drop_columns'
    );
  };

  const handleUndoRedoReset = async (endpoint, confirmNeeded = false) => {
    const exec = async () => {
      setLoading(true);
      setError('');
      try {
        await api.post(`/cleaning/${endpoint}`, { dataset_id: activeDatasetId, confirm: true });
        notify('info', `Cleaning ${endpoint.toUpperCase()}`, 'Active dataset version updated.');
        await refreshDatasets();
        await loadCleaningState();
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    if (confirmNeeded) {
      askConfirm('Reset to Original Dataset', 'Revert active dataset pointer back to the original uploaded version?', exec, true);
    } else {
      await exec();
    }
  };

  if (!activeDatasetId) {
    return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Data Cleaning & Versioning Studio</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Non-destructive cleaning workspace: every operation creates a tracked version while preserving the original data.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => handleUndoRedoReset('undo')} className="btn-secondary">
            <Undo2 className="h-4 w-4" /> Undo
          </button>
          <button onClick={() => handleUndoRedoReset('redo')} className="btn-secondary">
            <Redo2 className="h-4 w-4" /> Redo
          </button>
          <button onClick={() => handleUndoRedoReset('reset', true)} className="btn-secondary text-rose-600 dark:text-rose-400">
            <RotateCcw className="h-4 w-4" /> Reset Original
          </button>
          <a
            href={`/api/cleaning/download/${activeDatasetId}?fmt=csv`}
            className="btn-primary"
          >
            <Download className="h-4 w-4" /> Download Cleaned CSV
          </a>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl bg-white p-2 shadow-sm dark:bg-slate-900">
        {[
          { id: 'missing', label: 'Missing Values' },
          { id: 'duplicates', label: `Duplicates (${dupInfo?.duplicate_count ?? 0})` },
          { id: 'outliers', label: 'Outlier Detection' },
          { id: 'transform', label: 'Transformations' },
          { id: 'history', label: `History (${history.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <LoadingSpinner label="Updating dataset version..." />}

      {/* MISSING VALUES TAB */}
      {tab === 'missing' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="card-surface overflow-x-auto p-5 lg:col-span-2">
            <h3 className="mb-3 text-base font-semibold">Missing Value Diagnostics</h3>
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 text-left">Select</th>
                  <th className="px-3 py-2 text-left">Column</th>
                  <th className="px-3 py-2 text-left">Kind / Type</th>
                  <th className="px-3 py-2 text-left">Missing</th>
                  <th className="px-3 py-2 text-left">Suggested Treatment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {missingCols.map((c) => (
                  <tr key={c.column} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selectedCols.includes(c.column)}
                        onChange={() => toggleCol(selectedCols, setSelectedCols, c.column)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                    </td>
                    <td className="px-3 py-2 font-semibold">{c.column}</td>
                    <td className="px-3 py-2 text-slate-500">{c.kind} ({c.dtype})</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${
                        c.missing_count > 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}>
                        {c.missing_count} ({c.missing_pct}%)
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{c.suggested_treatment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-surface p-5 space-y-4">
            <h3 className="text-base font-semibold">Apply Treatment</h3>
            <p className="text-xs text-slate-500">
              Selected columns: <strong>{selectedCols.length > 0 ? selectedCols.join(', ') : 'None'}</strong>
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-500">Cleaning Strategy</label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="mean">Mean Imputation (Numerical)</option>
                <option value="median">Median Imputation (Numerical)</option>
                <option value="mode">Mode Imputation (Any)</option>
                <option value="constant">Constant / Custom Value</option>
                <option value="ffill">Forward Fill (ffill)</option>
                <option value="bfill">Backward Fill (bfill)</option>
                <option value="drop_rows">Remove Rows with Missing Values</option>
                <option value="drop_columns">Remove Selected Columns</option>
              </select>
            </div>
            {strategy === 'constant' && (
              <div>
                <label className="block text-xs font-medium text-slate-500">Custom / Constant Value</label>
                <input
                  value={constantVal}
                  onChange={(e) => setConstantVal(e.target.value)}
                  placeholder="Enter replacement value..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
            <button onClick={applyMissingTreatment} className="btn-primary w-full">
              <Sparkles className="h-4 w-4" /> Apply Missing Value Treatment
            </button>
          </div>
        </div>
      )}

      {/* DUPLICATES TAB */}
      {tab === 'duplicates' && (
        <div className="card-surface p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold">Duplicate Row Detection</h3>
              <p className="text-xs text-slate-500">
                Detected <strong>{dupInfo?.duplicate_count ?? 0}</strong> duplicate rows in the active version.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={dupKeep}
                onChange={(e) => setDupKeep(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="first">Keep First Occurrence</option>
                <option value="last">Keep Last Occurrence</option>
                <option value="none">Drop All Copies</option>
              </select>
              <button
                onClick={removeDuplicates}
                disabled={!dupInfo || dupInfo.duplicate_count === 0}
                className="btn-primary bg-rose-600 hover:bg-rose-700"
              >
                <Trash2 className="h-4 w-4" /> Remove Duplicates
              </button>
            </div>
          </div>

          {dupInfo?.preview_rows?.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {Object.keys(dupInfo.preview_rows[0]).map((k) => (
                      <th key={k} className="px-3 py-2 text-left font-semibold">{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dupInfo.preview_rows.map((r, i) => (
                    <tr key={i}>
                      {Object.values(r).map((v, j) => (
                        <td key={j} className="whitespace-nowrap px-3 py-2">{String(v ?? 'null')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-emerald-600">No duplicate rows found in the current dataset version.</p>
          )}
        </div>
      )}

      {/* OUTLIERS TAB */}
      {tab === 'outliers' && (
        <div className="space-y-6">
          <div className="card-surface p-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-500">Numerical Column</label>
                <select
                  value={outlierCol}
                  onChange={(e) => setOutlierCol(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500">Detection Method</label>
                <select
                  value={outlierMethod}
                  onChange={(e) => {
                    setOutlierMethod(e.target.value);
                    setOutlierThreshold(e.target.value === 'zscore' ? 3.0 : 1.5);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="iqr">IQR Fence (1.5 × IQR)</option>
                  <option value="zscore">Z-Score (|z| &gt; threshold)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500">Threshold</label>
                <input
                  type="number"
                  step="0.1"
                  value={outlierThreshold}
                  onChange={(e) => setOutlierThreshold(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="flex items-end gap-2">
                <button onClick={() => runOutliers('inspect')} className="btn-primary w-full">
                  Inspect Outliers
                </button>
              </div>
            </div>
          </div>

          {outlierResult?.columns_report?.[0] && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="card-surface p-5">
                <h3 className="text-sm font-semibold">Boxplot — {outlierResult.columns_report[0].column}</h3>
                <PlotlyChart
                  data={[
                    {
                      type: 'box',
                      y: outlierResult.columns_report[0].boxplot_values,
                      name: outlierResult.columns_report[0].column,
                      boxpoints: 'outliers',
                      marker: { color: '#6366f1' },
                    },
                  ]}
                  layout={{ title: 'Outlier Distribution' }}
                />
              </div>
              <div className="card-surface p-5 space-y-4">
                <h3 className="text-base font-semibold">Statistical Outlier Diagnostics</h3>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  {outlierResult.columns_report[0].scientific_note}
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                    Flagged Outliers: <strong>{outlierResult.columns_report[0].outlier_count} ({outlierResult.columns_report[0].outlier_pct}%)</strong>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                    Fence Bounds: <strong>[{outlierResult.columns_report[0].lower_bound}, {outlierResult.columns_report[0].upper_bound}]</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button onClick={() => runOutliers('cap')} className="btn-secondary">Winsorize / Cap to Bounds</button>
                  <button onClick={() => runOutliers('log_transform')} className="btn-secondary">Log1p Transform</button>
                  <button onClick={() => runOutliers('filter')} className="btn-secondary text-rose-600">Filter Outlier Rows</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TRANSFORMATIONS TAB */}
      {tab === 'transform' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="card-surface p-5">
            <h3 className="mb-3 text-sm font-semibold">Select Target Columns</h3>
            <div className="max-h-80 space-y-1.5 overflow-y-auto">
              {allCols.map((c) => (
                <label key={c.name} className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={transformCols.includes(c.name)}
                      onChange={() => toggleCol(transformCols, setTransformCols, c.name)}
                    />
                    <span className="font-medium">{c.name}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{c.kind}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="card-surface p-5 space-y-4 lg:col-span-2">
            <h3 className="text-base font-semibold">Feature Transformation & Engineering</h3>
            <div>
              <label className="block text-xs font-medium text-slate-500">Operation</label>
              <select
                value={transformOp}
                onChange={(e) => setTransformOp(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="standard">Standard Scaling (Z-score)</option>
                <option value="minmax">Min-Max Scaling [0, 1]</option>
                <option value="log">Log1p Transformation</option>
                <option value="sqrt">Square-Root Transformation</option>
                <option value="onehot">One-Hot Encoding</option>
                <option value="label_encode">Label Encoding</option>
                <option value="cast_type">Data Type Conversion</option>
                <option value="datetime_extract">Extract Date/Time Components</option>
                <option value="rename">Rename Selected Column</option>
                <option value="drop_columns">Delete Selected Columns</option>
                <option value="derive_column">Create Safe Derived Column</option>
              </select>
            </div>

            {transformOp === 'cast_type' && (
              <div>
                <label className="block text-xs font-medium text-slate-500">Target Type</label>
                <select
                  value={transformParamA}
                  onChange={(e) => setTransformParamA(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="float">Float (numeric)</option>
                  <option value="int">Integer</option>
                  <option value="string">String</option>
                  <option value="datetime">DateTime</option>
                </select>
              </div>
            )}

            {transformOp === 'rename' && (
              <div>
                <label className="block text-xs font-medium text-slate-500">New Name (for first selected column)</label>
                <input
                  value={transformParamA}
                  onChange={(e) => setTransformParamA(e.target.value)}
                  placeholder="new_column_name"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            {transformOp === 'derive_column' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500">New Column Name</label>
                  <input
                    value={transformParamA}
                    onChange={(e) => setTransformParamA(e.target.value)}
                    placeholder="derived_metric"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">Operation (on 1st selected col)</label>
                  <select
                    value={transformParamC}
                    onChange={(e) => setTransformParamC(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="sum">Col A + Col B</option>
                    <option value="difference">Col A - Col B</option>
                    <option value="product">Col A × Col B</option>
                    <option value="ratio">Col A / Col B</option>
                    <option value="zscore">Z-score(Col A)</option>
                    <option value="bin_quartiles">Quartile Bins(Col A)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500">Second Column (Col B)</label>
                  <select
                    value={transformParamB}
                    onChange={(e) => setTransformParamB(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">Select Col B...</option>
                    {numCols.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              </div>
            )}

            <button onClick={runTransform} className="btn-primary">
              <Wand2 className="h-4 w-4" /> Execute Transformation
            </button>
          </div>
        </div>
      )}

      {/* HISTORY TAB */}
      {tab === 'history' && (
        <div className="card-surface p-5">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-semibold">Cleaning & Transformation Audit Log</h3>
          </div>
          {history.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No cleaning operations recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2 text-left">Operation</th>
                    <th className="px-3 py-2 text-left">Columns</th>
                    <th className="px-3 py-2 text-left">Rows / Cols</th>
                    <th className="px-3 py-2 text-left">Summary</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-left">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="px-3 py-2 font-mono font-semibold">{h.operation_type}</td>
                      <td className="px-3 py-2">{h.columns_affected.join(', ')}</td>
                      <td className="px-3 py-2">{h.rows_before}→{h.rows_after} rows, {h.cols_before}→{h.cols_after} cols</td>
                      <td className="px-3 py-2">{h.summary}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          h.is_undone ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {h.is_undone ? 'Undone' : 'Active'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-400">{new Date(h.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmModal.open}
        title={confirmModal.title}
        message={confirmModal.message}
        danger={confirmModal.danger}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((m) => ({ ...m, open: false }))}
      />
    </div>
  );
}
