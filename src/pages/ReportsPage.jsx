import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates';

const ALL_SECTIONS = [
  ['cover', 'Cover Page'],
  ['executive_summary', 'Executive Summary'],
  ['dataset_description', 'Dataset Description'],
  ['data_quality', 'Data Quality Analysis'],
  ['cleaning_operations', 'Data Cleaning Operations'],
  ['eda', 'Exploratory Data Analysis'],
  ['descriptive_statistics', 'Descriptive Statistics'],
  ['visualizations', 'Visualizations Summary'],
  ['correlation_analysis', 'Correlation Analysis'],
  ['hypotheses', 'Generated Hypotheses'],
  ['hypothesis_testing', 'Hypothesis Testing Results'],
  ['ml_methodology', 'Machine Learning Methodology'],
  ['model_evaluation', 'Model Evaluation'],
  ['ai_interpretation', 'AI Interpretation'],
  ['conclusions', 'Conclusions'],
  ['limitations', 'Limitations'],
];

export default function ReportsPage() {
  const { activeDatasetId, activeDataset, notify, markStepDone } = useApp();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('pdf');
  const [sections, setSections] = useState(ALL_SECTIONS.map(([k]) => k));
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    if (!activeDatasetId) return;
    try {
      const res = await api.get(`/reports/dataset/${activeDatasetId}`);
      setReports(res.data.reports || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [activeDatasetId]);

  useEffect(() => {
    loadReports();
    if (activeDataset) setTitle(`Research Analysis Report — ${activeDataset.name}`);
  }, [loadReports, activeDataset]);

  const toggleSection = (key) => {
    setSections((prev) => (prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]));
  };

  const generateReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/reports/generate', {
        dataset_id: activeDatasetId,
        title: title || undefined,
        report_format: format,
        sections,
      });
      notify('success', 'Report Generated', `${res.data.report_format.toUpperCase()} report is ready to download.`);
      markStepDone('reports');
      await loadReports();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (!activeDatasetId) return <EmptyState actionLabel="Upload Dataset" onAction={() => navigate('/upload')} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Research Reports & Data Export</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Compile academic-grade PDF, HTML, Excel, JSON, or CSV exports from all completed analyses.
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/cleaning/download/${activeDatasetId}?fmt=csv`} className="btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" /> Active Dataset (CSV)
          </a>
          <a href={`/api/cleaning/download/${activeDatasetId}?fmt=xlsx`} className="btn-secondary text-xs">
            <FileSpreadsheet className="h-3.5 w-3.5" /> Active Dataset (XLSX)
          </a>
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card-surface p-6 space-y-4 lg:col-span-2">
          <h3 className="text-base font-semibold">Report Configuration</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-500">Report Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">Export Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="pdf">PDF Research Report (.pdf)</option>
                <option value="xlsx">Excel Multi-Sheet Workbook (.xlsx)</option>
                <option value="html">Standalone HTML Report (.html)</option>
                <option value="json">Structured JSON Bundle (.json)</option>
                <option value="csv">Cleaned Dataset CSV (.csv)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500">Include Report Sections ({sections.length}/{ALL_SECTIONS.length})</span>
              <button onClick={() => setSections(ALL_SECTIONS.map(([k]) => k))} className="text-indigo-600 hover:underline">
                Select All
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ALL_SECTIONS.map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs dark:bg-slate-800/70">
                  <input type="checkbox" checked={sections.includes(key)} onChange={() => toggleSection(key)} />
                  <span className="truncate">{label}</span>
                </label>
              ))}
            </div>
          </div>

          <button onClick={generateReport} disabled={loading} className="btn-primary">
            <FileText className="h-4 w-4" />
            {loading ? 'Generating Report...' : `Generate ${format.toUpperCase()} Report`}
          </button>
        </div>

        <div className="card-surface p-6">
          <h3 className="mb-3 text-base font-semibold">Generated Reports ({reports.length})</h3>
          {loading && <LoadingSpinner label="Building export..." />}
          {reports.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No reports generated for this dataset yet.</p>
          ) : (
            <div className="space-y-2.5">
              {reports.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-semibold">{r.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {r.report_format.toUpperCase()} • {(r.file_size_bytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <a href={r.download_url} className="btn-secondary shrink-0 px-2.5 py-1.5 text-xs">
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
