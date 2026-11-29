import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Columns,
  Copy,
  Database,
  HardDrive,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, ErrorBanner, KpiCard, LoadingSpinner } from '../components/UIStates';

export default function PreviewPage() {
  const { activeDatasetId, markStepDone } = useApp();
  const navigate = useNavigate();

  const [preview, setPreview] = useState(null);
  const [tab, setTab] = useState('paginated'); // paginated, head, tail
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [selectedColumn, setSelectedColumn] = useState('');
  const [colDetail, setColDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeDatasetId) return;
    let mounted = true;
    setLoading(true);
    setError('');
    api
      .get(`/datasets/${activeDatasetId}/preview`, {
        params: { page, page_size: pageSize, search: search || undefined, column: selectedColumn || undefined },
      })
      .then((res) => {
        if (mounted) {
          setPreview(res.data);
          markStepDone('preview');
        }
      })
      .catch((err) => {
        if (mounted) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [activeDatasetId, page, pageSize, search, selectedColumn, markStepDone]);

  const inspectColumn = async (colName) => {
    setSelectedColumn(colName);
    if (!colName || !activeDatasetId) {
      setColDetail(null);
      return;
    }
    try {
      const res = await api.get(`/datasets/${activeDatasetId}/columns`, { params: { column: colName } });
      setColDetail(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (!activeDatasetId) {
    return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;
  }

  const rowsToDisplay =
    tab === 'head' ? preview?.head_rows || [] :
    tab === 'tail' ? preview?.tail_rows || [] :
    preview?.rows || [];

  const totalPages = preview ? Math.max(1, Math.ceil(preview.filtered_rows / pageSize)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Data Preview & Variable Inspector</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Inspect records, data types, missingness, and individual column distributions before analysis.
          </p>
        </div>
        <button onClick={() => navigate('/dashboard')} className="btn-primary">
          Start Data Analysis <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <ErrorBanner message={error} />

      {loading && !preview ? (
        <LoadingSpinner label="Loading dataset preview..." />
      ) : preview ? (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <KpiCard label="Total Records" value={preview.total_rows.toLocaleString()} icon={Database} accent="indigo" />
            <KpiCard label="Total Columns" value={preview.total_columns} icon={Columns} accent="purple" />
            <KpiCard label="Missing Values" value={preview.missing_count.toLocaleString()} icon={AlertTriangle} accent="amber" />
            <KpiCard label="Duplicate Rows" value={preview.duplicate_count.toLocaleString()} icon={Copy} accent="rose" />
            <KpiCard label="Memory Usage" value={`${(preview.memory_usage_bytes / 1024).toFixed(1)} KB`} icon={HardDrive} accent="sky" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
            {/* Table Panel */}
            <div className="card-surface p-5 lg:col-span-3">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {[
                    { id: 'paginated', label: `All Rows (${preview.filtered_rows})` },
                    { id: 'head', label: 'First 10 Rows' },
                    { id: 'tail', label: 'Last 10 Rows' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        tab === t.id
                          ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder="Search records..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                  <thead className="bg-slate-50 dark:bg-slate-800/80">
                    <tr>
                      <th className="px-3 py-2.5 text-left font-semibold text-slate-400">#</th>
                      {preview.columns.map((c) => (
                        <th
                          key={c.name}
                          onClick={() => inspectColumn(c.name)}
                          className={`cursor-pointer whitespace-nowrap px-3 py-2.5 text-left transition hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 ${
                            selectedColumn === c.name ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : ''
                          }`}
                        >
                          <div className="font-semibold">{c.name}</div>
                          <div className="text-[10px] font-normal text-slate-400">{c.kind} • {c.dtype}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {rowsToDisplay.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 text-slate-400">
                          {tab === 'paginated' ? (page - 1) * pageSize + idx + 1 : idx + 1}
                        </td>
                        {preview.columns.map((c) => (
                          <td key={c.name} className="whitespace-nowrap px-3 py-2">
                            {row[c.name] === null || row[c.name] === undefined ? (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700 dark:bg-rose-950 dark:text-rose-300">null</span>
                            ) : (
                              String(row[c.name])
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {tab === 'paginated' && (
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>Page {page} of {totalPages} ({preview.filtered_rows} matching rows)</span>
                  <div className="flex gap-2">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </button>
                    <button
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Individual Variable Inspector */}
            <div className="card-surface p-5">
              <h3 className="text-sm font-semibold">Variable Inspector</h3>
              <p className="mt-0.5 text-xs text-slate-500">Click any column header or select below.</p>
              <select
                value={selectedColumn}
                onChange={(e) => inspectColumn(e.target.value)}
                className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">All columns</option>
                {preview.columns.map((c) => (
                  <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>
                ))}
              </select>

              {colDetail ? (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                    <div className="font-semibold text-indigo-600 dark:text-indigo-400">{colDetail.column.name}</div>
                    <div className="mt-1 space-y-1 text-slate-600 dark:text-slate-300">
                      <div>Kind: <strong>{colDetail.column.kind}</strong></div>
                      <div>Dtype: <strong>{colDetail.column.dtype}</strong></div>
                      <div>Unique values: <strong>{colDetail.column.unique_count}</strong></div>
                      <div>Missing: <strong>{colDetail.column.missing_count} ({colDetail.column.missing_pct}%)</strong></div>
                    </div>
                  </div>
                  {colDetail.summary_stats && Object.keys(colDetail.summary_stats).length > 0 && (
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                      <div className="mb-1 font-semibold">Numeric Summary</div>
                      {Object.entries(colDetail.summary_stats).map(([k, v]) => (
                        <div key={k} className="flex justify-between py-0.5">
                          <span className="capitalize text-slate-500">{k}</span>
                          <span className="font-mono font-medium">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div>
                    <div className="mb-1.5 font-semibold">Top Frequent Values</div>
                    <div className="max-h-48 space-y-1 overflow-y-auto">
                      {colDetail.top_values.map((tv, idx) => (
                        <div key={idx} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/50">
                          <span className="truncate pr-2">{String(tv.value)}</span>
                          <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">{tv.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-1.5">
                  {preview.columns.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => inspectColumn(c.name)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="truncate font-medium">{c.name}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">
                        {c.kind}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
