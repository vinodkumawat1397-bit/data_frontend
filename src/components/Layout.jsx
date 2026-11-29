import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Bot,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Database,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  TableProperties,
  UploadCloud,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ToastList } from './UIStates';

export const NAV_ITEMS = [
  { path: '/upload', label: 'Upload Dataset', icon: UploadCloud, step: 'upload' },
  { path: '/preview', label: 'Data Preview', icon: TableProperties, step: 'preview' },
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, step: 'dashboard' },
  { path: '/cleaning', label: 'Data Cleaning', icon: Sparkles, step: 'cleaning' },
  { path: '/eda', label: 'Exploratory Data Analysis', icon: BarChart3, step: 'eda' },
  { path: '/statistics', label: 'Statistical Analysis', icon: Activity, step: 'statistics' },
  { path: '/hypotheses', label: 'Hypothesis Generation', icon: Lightbulb, step: 'hypotheses' },
  { path: '/hypothesis-testing', label: 'Hypothesis Testing', icon: FlaskConical, step: 'hypothesis_testing' },
  { path: '/machine-learning', label: 'Machine Learning', icon: Cpu, step: 'ml' },
  { path: '/model-evaluation', label: 'Model Evaluation', icon: Award, step: 'evaluation' },
  { path: '/ai-scientist', label: 'AI Data Scientist', icon: Bot, step: 'ai_chat' },
  { path: '/reports', label: 'Reports & Export', icon: FileText, step: 'reports' },
  { path: '/settings', label: 'Settings', icon: Settings, step: null },
];

export default function Layout({ children }) {
  const {
    datasets,
    activeDataset,
    selectDataset,
    aiStatus,
    darkMode,
    setDarkMode,
    notifications,
    dismissNotification,
    completedSteps,
  } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const location = useLocation();

  const currentNav = NAV_ITEMS.find((n) => n.path === location.pathname) || NAV_ITEMS[0];

  const workflowSteps = NAV_ITEMS.filter((n) => n.step && n.step !== 'ai_chat');
  const doneCount = workflowSteps.filter((w) => completedSteps[w.step]).length;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/60 lg:hidden"
        />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col bg-[#0b132b] text-slate-200 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ width: '272px' }}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">SciPulse AI</div>
              <div className="text-[11px] text-slate-400">EDA • Stats • ML Studio</div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="text-slate-400 lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Workflow Progress Bar */}
        <div className="border-b border-slate-800/80 px-5 py-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Workflow Progress</span>
            <span className="text-indigo-400">{doneCount}/{workflowSteps.length}</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all"
              style={{ width: `${Math.round((doneCount / workflowSteps.length) * 100)}%` }}
            />
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isDone = item.step && completedSteps[item.step];
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/40'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`
                }
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
                {isDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-4 text-xs text-slate-400">
          <div className="flex items-center justify-between">
            <span>Gemini AI</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              aiStatus.configured ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
            }`}>
              <span className={`h-1.5 w-1.5 rounded-full ${aiStatus.configured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {aiStatus.configured ? 'Connected' : 'Key Required'}
            </span>
          </div>
          <div className="mt-1 truncate text-[11px] text-slate-500">Model: {aiStatus.model}</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5 text-sm">
              <span className="hidden text-slate-400 sm:inline">Workspace</span>
              <ChevronRight className="hidden h-4 w-4 text-slate-400 sm:inline" />
              <span className="font-semibold text-slate-900 dark:text-white">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Active Dataset Switcher & Status Indicator */}
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800">
              <Database className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              {datasets.length > 0 ? (
                <select
                  value={activeDataset?.id || ''}
                  onChange={(e) => selectDataset(e.target.value)}
                  className="max-w-[180px] bg-transparent text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100"
                >
                  {datasets.map((d) => (
                    <option key={d.id} value={d.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                      {d.name} ({d.row_count}×{d.column_count})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">No dataset loaded</span>
              )}
              {activeDataset && (
                <span className="hidden rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 md:inline">
                  {activeDataset.missing_count} missing
                </span>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="card-surface absolute right-0 mt-2 w-80 p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span>Recent Activity</span>
                    <button onClick={() => setNotifOpen(false)} className="text-slate-400">Close</button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">No notifications yet.</p>
                  ) : (
                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <div key={n.id} className="rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800/70">
                          <div className="flex justify-between font-semibold">
                            <span>{n.title}</span>
                            <span className="text-[10px] text-slate-400">{n.ts}</span>
                          </div>
                          {n.message && <p className="mt-0.5 text-slate-500 dark:text-slate-400">{n.message}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Toggle light/dark mode"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>

      <ToastList notifications={notifications} onDismiss={dismissNotification} />
    </div>
  );
}
