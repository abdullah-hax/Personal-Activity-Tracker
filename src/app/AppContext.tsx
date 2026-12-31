import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppService, AppState } from '../application/AppService';
import { errorMessage } from '../domain/errors';

interface AppContextValue {
  app: AppService;
  state: AppState;
  refresh: () => Promise<void>;
  /** Runs an action, refreshes state, and shows any error in the banner instead of crashing. */
  act: (fn: () => Promise<void>) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppContext not provided');
  return ctx;
}

export function AppProvider({ app, children }: { app: AppService; children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const errorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      setState(await app.getState());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [app]);

  useEffect(() => {
    void refresh();
    // Keep the displayed day current across local midnight (PRD §6).
    const timer = setInterval(() => void refresh(), 30_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const act = useCallback(
    async (fn: () => Promise<void>) => {
      try {
        await fn();
        await refresh();
        return true;
      } catch (err) {
        setError(errorMessage(err));
        if (errorTimer.current) clearTimeout(errorTimer.current);
        errorTimer.current = setTimeout(() => setError(null), 5000);
        await refresh();
        return false;
      }
    },
    [refresh],
  );

  if (!state) {
    return <div className="app-loading">{error ? `Could not load data: ${error}` : 'Loading…'}</div>;
  }

  return (
    <AppContext.Provider value={{ app, state, refresh, act }}>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      {children}
    </AppContext.Provider>
  );
}
