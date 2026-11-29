import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage, getSessionId } from '../api/client';

const AppContext = createContext(null);

const ACTIVE_DATASET_KEY = 'scipulse_active_dataset_id';

export function AppProvider({ children }) {
  const [sessionId] = useState(() => getSessionId());
  const [datasets, setDatasets] = useState([]);
  const [activeDatasetId, setActiveDatasetId] = useState(() => localStorage.getItem(ACTIVE_DATASET_KEY) || '');
  const [activeDataset, setActiveDataset] = useState(null);
  const [aiStatus, setAiStatus] = useState({ configured: false, model: 'gemini-2.5-flash', message: '' });
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('scipulse_theme') === 'dark');
  const [notifications, setNotifications] = useState([]);
  const [completedSteps, setCompletedSteps] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('scipulse_workflow_steps') || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('scipulse_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('scipulse_theme', 'light');
    }
  }, [darkMode]);

  const notify = useCallback((type, title, message = '') => {
    const id = Date.now() + Math.random();
    setNotifications((prev) => [{ id, type, title, message, ts: new Date().toLocaleTimeString() }, ...prev].slice(0, 20));
  }, []);

  const dismissNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const markStepDone = useCallback((stepKey) => {
    setCompletedSteps((prev) => {
      const next = { ...prev, [stepKey]: true };
      localStorage.setItem('scipulse_workflow_steps', JSON.stringify(next));
      return next;
    });
  }, []);

  const refreshAiStatus = useCallback(async () => {
    try {
      const res = await api.get('/ai/status');
      setAiStatus(res.data);
    } catch {
      // ignore if backend temporarily unreachable
    }
  }, []);

  const refreshDatasets = useCallback(async () => {
    try {
      const res = await api.get('/datasets', { params: { session_id: sessionId } });
      const list = res.data.datasets || [];
      setDatasets(list);
      if (activeDatasetId) {
        const found = list.find((d) => d.id === activeDatasetId);
        if (found) {
          setActiveDataset(found);
        } else if (list.length > 0) {
          setActiveDatasetId(list[0].id);
          setActiveDataset(list[0]);
          localStorage.setItem(ACTIVE_DATASET_KEY, list[0].id);
        } else {
          setActiveDatasetId('');
          setActiveDataset(null);
          localStorage.removeItem(ACTIVE_DATASET_KEY);
        }
      } else if (list.length > 0) {
        setActiveDatasetId(list[0].id);
        setActiveDataset(list[0]);
        localStorage.setItem(ACTIVE_DATASET_KEY, list[0].id);
      }
    } catch (err) {
      notify('error', 'Failed to fetch datasets', extractErrorMessage(err));
    }
  }, [sessionId, activeDatasetId, notify]);

  const selectDataset = useCallback(async (datasetOrId) => {
    if (!datasetOrId) {
      setActiveDatasetId('');
      setActiveDataset(null);
      localStorage.removeItem(ACTIVE_DATASET_KEY);
      return;
    }
    const id = typeof datasetOrId === 'string' ? datasetOrId : datasetOrId.id;
    setActiveDatasetId(id);
    localStorage.setItem(ACTIVE_DATASET_KEY, id);
    if (typeof datasetOrId === 'object') {
      setActiveDataset(datasetOrId);
    } else {
      try {
        const res = await api.get(`/datasets/${id}`);
        setActiveDataset(res.data);
      } catch (err) {
        notify('error', 'Dataset Load Failed', extractErrorMessage(err));
      }
    }
    await refreshDatasets();
  }, [notify, refreshDatasets]);

  useEffect(() => {
    refreshAiStatus();
    refreshDatasets();
  }, [refreshAiStatus, refreshDatasets]);

  return (
    <AppContext.Provider
      value={{
        sessionId,
        datasets,
        activeDatasetId,
        activeDataset,
        setActiveDataset,
        selectDataset,
        refreshDatasets,
        aiStatus,
        refreshAiStatus,
        darkMode,
        setDarkMode,
        notifications,
        notify,
        dismissNotification,
        completedSteps,
        markStepDone,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
