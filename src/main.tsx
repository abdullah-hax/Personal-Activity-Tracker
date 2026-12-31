import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './app/App';
import { AppService } from './application/AppService';
import { Repository } from './data/repository';
import { runMigrations } from './data/migrate';
import { CapacitorSqliteDatabase } from './data/capacitorSqliteDatabase';

async function boot() {
  const root = createRoot(document.getElementById('root')!);
  try {
    const db = new CapacitorSqliteDatabase();
    await db.open();
    await runMigrations(db);
    const app = new AppService(new Repository(db));
    await app.initialize();
    root.render(
      <StrictMode>
        <App app={app} />
      </StrictMode>,
    );
  } catch (err) {
    // Initialization failures are shown visibly; the database is never reset silently.
    root.render(
      <div className="fatal-error" role="alert">
        <h1>Personal Activity Tracker could not start</h1>
        <p>{err instanceof Error ? err.message : String(err)}</p>
        <p>Your data has not been changed. Please restart the app; if this repeats, reinstall only after exporting a backup if possible.</p>
      </div>,
    );
  }
}

void boot();
