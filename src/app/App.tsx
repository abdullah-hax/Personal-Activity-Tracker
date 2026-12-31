import { useState } from 'react';
import { AppProvider } from './AppContext';
import { HomeScreen } from '../features/home/HomeScreen';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { ReportsScreen } from '../features/reports/ReportsScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import type { AppService } from '../application/AppService';

type Tab = 'home' | 'history' | 'reports' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'history', label: 'History' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
];

export function App({ app }: { app: AppService }) {
  const [tab, setTab] = useState<Tab>('home');
  return (
    <AppProvider app={app}>
      <div className="app-shell">
        <main className="app-main">
          {tab === 'home' && <HomeScreen />}
          {tab === 'history' && <HistoryScreen onBackHome={() => setTab('home')} />}
          {tab === 'reports' && <ReportsScreen />}
          {tab === 'settings' && <SettingsScreen />}
        </main>
        <nav className="tab-bar" aria-label="Main navigation">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? 'tab active' : 'tab'}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>
    </AppProvider>
  );
}
