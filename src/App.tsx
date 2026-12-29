import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppProvider } from './context/AppContext.tsx';
import { Layout } from './components/Layout.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { OverviewPage } from './components/OverviewPage.tsx';
import { DataManagerPage } from './components/DataManagerPage.tsx';
import { MLStudioPage } from './components/MLStudioPage.tsx';
import { ForecastingPage } from './components/ForecastingPage.tsx';
import { CompetitionPage } from './components/CompetitionPage.tsx';
import { IraqMapPage } from './components/IraqMapPage.tsx';
import { ResearchLabPage } from './components/ResearchLabPage.tsx';
import { ReportsPage } from './components/ReportsPage.tsx';
import { AlertsPage } from './components/AlertsPage.tsx';
import { AdminPage } from './components/AdminPage.tsx';
import type { NavSectionId } from './i18n/translations.ts';

function WorkspaceRouter() {
  const [activeNav, setActiveNav] = useState<NavSectionId>('overview');

  return (
    <Layout activeNav={activeNav} onSelectNav={setActiveNav}>
      {activeNav === 'overview' && <OverviewPage onNavigate={setActiveNav} />}
      {activeNav === 'data' && <DataManagerPage />}
      {activeNav === 'ml' && <MLStudioPage />}
      {activeNav === 'forecast' && <ForecastingPage />}
      {activeNav === 'competition' && <CompetitionPage />}
      {activeNav === 'geography' && <IraqMapPage />}
      {activeNav === 'research' && <ResearchLabPage />}
      {activeNav === 'reports' && <ReportsPage />}
      {activeNav === 'alerts' && <AlertsPage />}
      {activeNav === 'admin' && <AdminPage />}
      <AuthModal />
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
