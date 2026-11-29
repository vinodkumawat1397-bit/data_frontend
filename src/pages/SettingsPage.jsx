import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Moon, Server, Sun, Trash2, AlertCircle } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { ConfirmModal, ErrorBanner } from '../components/UIStates';

export default function SettingsPage() {
  const { datasets, refreshDatasets, selectDataset, aiStatus, refreshAiStatus, darkMode, setDarkMode, notify } = useApp();
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    api.get('/health').then((r) => setHealth(r.data)).catch((err) => setError(extractErrorMessage(err)));
    refreshAiStatus();
  }, [refreshAiStatus]);

  const deleteDataset = async (id) => {
    try {
      await api.delete(`/datasets/${id}`);
      notify('info', 'Dataset Deleted');
      await refreshDatasets();
      if (datasets[0]?.id === id) await selectDataset('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setConfirmDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Platform Settings & Diagnostics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Inspect backend configuration, Gemini AI readiness, appearance preferences, and manage stored datasets.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-semibold">
            <KeyRound className="h-5 w-5 text-indigo-600" /> Gemini AI Integration Status
          </div>
          <div className={`flex items-start gap-3 rounded-xl p-4 text-xs ${
            aiStatus.configured ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
          }`}>
            {aiStatus.configured ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />}
            <div>
              <div className="font-semibold">{aiStatus.message}</div>
              <div className="mt-1">Active Model: <code>{aiStatus.model}</code></div>
              {!aiStatus.configured && (
                <p className="mt-2">
                  For security, API keys are never entered or stored in the browser. Set <code>GEMINI_API_KEY</code> in <code>backend/.env</code> and restart Uvicorn.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
            <div>
              <div className="text-sm font-semibold">Interface Theme</div>
              <div className="text-xs text-slate-500">Switch between light analytics workspace and dark mode.</div>
            </div>
            <button onClick={() => setDarkMode(!darkMode)} className="btn-secondary">
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-semibold">
            <Server className="h-5 w-5 text-indigo-600" /> Backend System Health
          </div>
          {health ? (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">Status: <strong className="text-emerald-600">{health.status}</strong></div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">Version: <strong>{health.version}</strong></div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">Max Upload: <strong>{health.max_upload_size_mb} MB</strong></div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">Swagger Docs: <a href="http://127.0.0.1:8000/docs" target="_blank" rel="noreferrer" className="text-indigo-600 underline">/docs</a></div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Checking backend...</p>
          )}
        </div>
      </div>

      <div className="card-surface p-6">
        <h3 className="mb-3 text-base font-semibold">Session Datasets ({datasets.length})</h3>
        {datasets.length === 0 ? (
          <p className="text-xs text-slate-400">No datasets uploaded in this session.</p>
        ) : (
          <div className="space-y-2">
            {datasets.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-xs dark:bg-slate-800">
                <div>
                  <span className="font-semibold">{d.name}</span>
                  <span className="ml-2 text-slate-500">({d.row_count} rows × {d.column_count} cols • {d.file_format.toUpperCase()})</span>
                </div>
                <button onClick={() => setConfirmDelete(d)} className="btn-secondary px-2.5 py-1.5 text-xs text-rose-600">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Delete Dataset"
        message={`Permanently delete '${confirmDelete?.name}' and all associated versions, tests, models, and reports?`}
        confirmLabel="Delete Permanently"
        danger
        onConfirm={() => deleteDataset(confirmDelete.id)}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
