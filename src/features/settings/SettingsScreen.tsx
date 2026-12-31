import { useState } from 'react';
import { useApp } from '../../app/AppContext';
import { ConfirmDialog } from '../home/HomeScreen';
import { saveBackupFile } from './backupFiles';
import { errorMessage } from '../../domain/errors';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function SettingsScreen() {
  const { app, state, act } = useApp();
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const onExport = async () => {
    try {
      const json = await app.exportBackup();
      await saveBackupFile(json);
      setMessage('Backup exported.');
    } catch (err) {
      setMessage(`Export failed: ${errorMessage(err)}`);
    }
  };

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPendingImport(await file.text());
    } catch {
      setMessage('Could not read the file.');
    }
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Settings</h1>
      </header>

      <section className="settings-block">
        <label className="field">
          <span>First day of week</span>
          <select value={state.weekStartDay} onChange={(e) => void act(() => app.setWeekStartDay(Number(e.target.value)))}>
            {WEEKDAYS.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="settings-block">
        <h2>Backup</h2>
        <button type="button" onClick={() => void onExport()}>
          Export data
        </button>
        <label className="file-button">
          <span>Import data</span>
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              void onPickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {message && (
          <p className="note" role="status">
            {message}
          </p>
        )}
      </section>

      <section className="settings-block">
        <h2>About</h2>
        <p>Personal Activity Tracker</p>
        <p>Version {__APP_VERSION__}</p>
      </section>

      {pendingImport !== null && (
        <ConfirmDialog
          title="Replace all data?"
          message="Importing this file will replace all current categories, tasks, completion states and activity history. This cannot be undone."
          confirmLabel="Replace all data"
          onCancel={() => setPendingImport(null)}
          onConfirm={async () => {
            const json = pendingImport;
            setPendingImport(null);
            const ok = await act(async () => {
              await app.importBackup(json);
            });
            setMessage(ok ? 'Data imported.' : 'Import failed. Current data was not changed.');
          }}
        />
      )}
    </div>
  );
}
