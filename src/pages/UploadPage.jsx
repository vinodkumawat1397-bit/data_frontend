import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileText,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useApp } from '../context/AppContext';
import { ErrorBanner } from '../components/UIStates';

const FORMAT_BADGES = ['.csv', '.xlsx', '.xls', '.json', '.parquet', '.tsv', '.txt'];

const SAMPLES = [
  { key: 'student_performance', name: 'Student Performance', rows: '323 rows', desc: 'Study hours, attendance, test prep & exam scores' },
  { key: 'sales_analysis', name: 'Retail Sales & Ads', rows: '360 rows', desc: 'Regional revenue, ad spend, discounts & visits' },
  { key: 'customer_segmentation', name: 'Customer Segmentation', rows: '400 rows', desc: 'Income, spending score, tenure & churn' },
  { key: 'employee_salary', name: 'Employee Salary', rows: '300 rows', desc: 'Department, role level, experience & pay' },
  { key: 'healthcare_synthetic', name: 'Clinical Health Risk', rows: '420 rows', desc: 'Age, BMI, BP, cholesterol, glucose & risk' },
];

export default function UploadPage() {
  const { sessionId, selectDataset, notify, markStepDone } = useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [detectedExt, setDetectedExt] = useState('');
  const [excelSheets, setExcelSheets] = useState([]);
  const [sheetName, setSheetName] = useState('');
  const [delimiter, setDelimiter] = useState('');
  const [encoding, setEncoding] = useState('utf-8');
  const [headerRow, setHeaderRow] = useState(0);
  const [decimal, setDecimal] = useState('.');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [uploadedSummary, setUploadedSummary] = useState(null);

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
  };

  const handleFileChosen = async (file) => {
    if (!file) return;
    setError('');
    setUploadedSummary(null);
    const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
    if (!FORMAT_BADGES.includes(ext)) {
      setError(`Unsupported file format '${ext}'. Allowed: ${FORMAT_BADGES.join(', ')}`);
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setError('File exceeds maximum allowed upload size of 100 MB.');
      return;
    }

    setSelectedFile(file);
    setDetectedExt(ext);
    setExcelSheets([]);
    setSheetName('');

    if (ext === '.xlsx' || ext === '.xls') {
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await api.post('/datasets/inspect-sheets', fd);
        const sheets = res.data.sheets || [];
        setExcelSheets(sheets);
        if (sheets.length > 0) setSheetName(sheets[0]);
      } catch (err) {
        setError(extractErrorMessage(err));
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setProgress(15);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('session_id', sessionId);
      fd.append('encoding', encoding);
      fd.append('header_row', String(headerRow));
      fd.append('decimal', decimal);
      if (delimiter) fd.append('delimiter', delimiter);
      if (sheetName) fd.append('sheet_name', sheetName);

      const res = await api.post('/datasets/upload', fd, {
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      });
      setProgress(100);
      const { dataset, preview } = res.data;
      setUploadedSummary({ dataset, preview });
      await selectDataset(dataset);
      markStepDone('upload');
      notify('success', 'Dataset Uploaded', `${dataset.name} (${dataset.row_count} rows × ${dataset.column_count} cols) ready.`);
    } catch (err) {
      setError(extractErrorMessage(err));
      notify('error', 'Upload Failed', extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSample = async (sampleKey) => {
    setUploading(true);
    setError('');
    setProgress(40);
    try {
      const res = await api.post('/datasets/load-sample', { sample_key: sampleKey, session_id: sessionId });
      const dataset = res.data;
      const prevRes = await api.get(`/datasets/${dataset.id}/preview`, { params: { page: 1, page_size: 10 } });
      setProgress(100);
      setUploadedSummary({ dataset, preview: prevRes.data });
      await selectDataset(dataset);
      markStepDone('upload');
      notify('success', 'Sample Dataset Loaded', `${dataset.name} is now active.`);
    } catch (err) {
      setError(extractErrorMessage(err));
      notify('error', 'Failed to load sample', extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0b132b] via-indigo-950 to-purple-950 p-6 text-white shadow-lg lg:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              End-to-End Scientific Data Science Workspace
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Upload Your Dataset to Begin Intelligent Analysis
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Ingest structured data, clean anomalies, run automated EDA, execute SciPy/Statsmodels hypothesis tests,
              train leakage-free Scikit-learn pipelines, and generate publication-ready reports with Gemini AI interpretation.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {FORMAT_BADGES.map((fmt) => (
              <span key={fmt} className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-mono font-medium">
                {fmt}
              </span>
            ))}
          </div>
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Drag & Drop Zone + Parsing Options */}
        <div className="card-surface p-6 lg:col-span-2">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.[0]) handleFileChosen(e.dataTransfer.files[0]);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
                : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800/40'
            }`}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <UploadCloud className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
              Drag & drop your dataset file here
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Supports CSV, Excel (.xlsx/.xls), JSON, Parquet, TSV, and structured TXT up to 100 MB
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={FORMAT_BADGES.join(',')}
              className="hidden"
              onChange={(e) => handleFileChosen(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary mt-5"
            >
              Browse Files
            </button>
          </div>

          {selectedFile && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="h-6 w-6 text-indigo-600" />
                  <div>
                    <p className="text-sm font-semibold">{selectedFile.name}</p>
                    <p className="text-xs text-slate-500">
                      Format: {detectedExt.toUpperCase()} • Size: {formatBytes(selectedFile.size)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="btn-primary"
                >
                  {uploading ? 'Parsing & Validating...' : 'Upload & Parse Dataset'}
                </button>
              </div>

              {/* Parsing Configuration */}
              {(detectedExt === '.csv' || detectedExt === '.tsv' || detectedExt === '.txt') && (
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 dark:border-slate-700 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Delimiter</label>
                    <select
                      value={delimiter}
                      onChange={(e) => setDelimiter(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="">Auto-detect</option>
                      <option value=",">Comma (,)</option>
                      <option value=";">Semicolon (;)</option>
                      <option value="\t">Tab (\t)</option>
                      <option value="|">Pipe (|)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Encoding</label>
                    <select
                      value={encoding}
                      onChange={(e) => setEncoding(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="utf-8">UTF-8</option>
                      <option value="latin-1">Latin-1</option>
                      <option value="cp1252">Windows-1252</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Header Row Index</label>
                    <input
                      type="number"
                      min={0}
                      value={headerRow}
                      onChange={(e) => setHeaderRow(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">Decimal Separator</label>
                    <select
                      value={decimal}
                      onChange={(e) => setDecimal(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value=".">Dot (.)</option>
                      <option value=",">Comma (,)</option>
                    </select>
                  </div>
                </div>
              )}

              {excelSheets.length > 0 && (
                <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">
                  <label className="block text-xs font-medium text-slate-500">Select Excel Worksheet</label>
                  <select
                    value={sheetName}
                    onChange={(e) => setSheetName(e.target.value)}
                    className="mt-1 w-full max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {excelSheets.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {uploading && (
            <div className="mt-4">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>Processing dataset...</span>
                <span>{progress}%</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Sample Datasets */}
        <div className="card-surface p-6">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold">Load Sample Dataset</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Explore every workflow immediately with curated synthetic datasets.
          </p>
          <div className="mt-4 space-y-2.5">
            {SAMPLES.map((s) => (
              <button
                key={s.key}
                disabled={uploading}
                onClick={() => handleLoadSample(s.key)}
                className="w-full rounded-xl border border-slate-200 p-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-800 dark:hover:bg-indigo-950/30"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">{s.name}</span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {s.rows}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{s.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Automatic Dataset Summary + Preview after Upload */}
      {uploadedSummary && (
        <div className="card-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
              <div>
                <h3 className="text-lg font-semibold">{uploadedSummary.dataset.name}</h3>
                <p className="text-xs text-slate-500">
                  {uploadedSummary.dataset.row_count} rows • {uploadedSummary.dataset.column_count} columns •{' '}
                  {formatBytes(uploadedSummary.dataset.file_size_bytes)} •{' '}
                  {Object.entries(uploadedSummary.dataset.schema_metadata?.type_counts || {})
                    .map(([k, v]) => `${v} ${k}`)
                    .join(', ')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/preview')} className="btn-secondary">
                <FileText className="h-4 w-4" /> Full Data Preview
              </button>
              <button onClick={() => navigate('/dashboard')} className="btn-primary">
                Start Data Analysis <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/70">
                <tr>
                  {uploadedSummary.preview.columns.map((c) => (
                    <th key={c.name} className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-700 dark:text-slate-200">
                      <div>{c.name}</div>
                      <div className="text-[10px] font-normal text-slate-400">{c.kind} ({c.dtype})</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {uploadedSummary.preview.head_rows.slice(0, 8).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    {uploadedSummary.preview.columns.map((c) => (
                      <td key={c.name} className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">
                        {row[c.name] === null || row[c.name] === undefined ? (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700 dark:bg-rose-950 dark:text-rose-300">null</span>
                        ) : String(row[c.name])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
