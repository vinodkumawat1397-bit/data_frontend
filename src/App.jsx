import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Layout from './components/Layout';
import UploadPage from './pages/UploadPage';
import PreviewPage from './pages/PreviewPage';
import DashboardPage from './pages/DashboardPage';
import CleaningPage from './pages/CleaningPage';
import EDAPage from './pages/EDAPage';
import StatisticsPage from './pages/StatisticsPage';
import HypothesesPage from './pages/HypothesesPage';
import HypothesisTestingPage from './pages/HypothesisTestingPage';
import MachineLearningPage from './pages/MachineLearningPage';
import ModelEvaluationPage from './pages/ModelEvaluationPage';
import AIScientistPage from './pages/AIScientistPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Navigate to="/upload" replace />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/preview" element={<PreviewPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/cleaning" element={<CleaningPage />} />
            <Route path="/eda" element={<EDAPage />} />
            <Route path="/statistics" element={<StatisticsPage />} />
            <Route path="/hypotheses" element={<HypothesesPage />} />
            <Route path="/hypothesis-testing" element={<HypothesisTestingPage />} />
            <Route path="/machine-learning" element={<MachineLearningPage />} />
            <Route path="/model-evaluation" element={<ModelEvaluationPage />} />
            <Route path="/ai-scientist" element={<AIScientistPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}
