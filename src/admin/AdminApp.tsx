import { useEffect, useState } from "react";
import {
  AdminAuthError,
  clearAdminSession,
  fetchMaintenanceState,
  getAdminSession,
  saveAdminSession,
  setMaintenanceMode,
} from "../lib/adminApi";
import { AdminLogin } from "./AdminLogin";
import { AdminTickets } from "./AdminTickets";

function MaintenanceControls({ accessToken, onAuthLost }: { accessToken: string; onAuthLost: () => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMaintenanceState(accessToken)
      .then(setEnabled)
      .catch((err: unknown) => {
        if (err instanceof AdminAuthError) onAuthLost();
        else setError(err instanceof Error ? err.message : "Не удалось узнать состояние техперерыва.");
      });
  }, [accessToken, onAuthLost]);

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      setEnabled(await setMaintenanceMode(accessToken, !(enabled ?? false)));
    } catch (err) {
      if (err instanceof AdminAuthError) onAuthLost();
      else setError(err instanceof Error ? err.message : "Не удалось изменить режим.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <h2 className="section-title">Доступ к сайту</h2>
      <button
        type="button"
        className={`btn btn-block ${enabled ? "btn-danger" : "btn-primary"}`}
        disabled={busy || enabled === null}
        onClick={toggle}
      >
        {busy ? "Применяем..." : enabled ? "Отключить техперерыв" : "Включить техперерыв"}
      </button>
      {enabled && <p className="hint" role="status">Сайт закрыт для игроков.</p>}
      {error && <p className="error-text" role="alert">{error}</p>}
    </section>
  );
}

function AdminDashboard({ accessToken, onAuthLost }: { accessToken: string; onAuthLost: () => void }) {
  return (
    <div className="admin-page">
      <div className="admin-header">
        <div>
          <h1 className="page-title">Админ-панель</h1>
          <p className="page-subtitle">Управление сайтом и тикетами игроков</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onAuthLost}>
          Выйти
        </button>
      </div>
      <MaintenanceControls accessToken={accessToken} onAuthLost={onAuthLost} />
      <section className="panel">
        <h2 className="section-title">Тикеты игроков</h2>
        <AdminTickets accessToken={accessToken} onAuthLost={onAuthLost} />
      </section>
    </div>
  );
}

export function AdminApp() {
  const [accessToken, setAccessToken] = useState<string | null>(getAdminSession);

  const handleSignedIn = (token: string) => {
    saveAdminSession(token);
    setAccessToken(token);
  };

  const handleAuthLost = () => {
    clearAdminSession();
    setAccessToken(null);
  };

  return accessToken ? (
    <AdminDashboard accessToken={accessToken} onAuthLost={handleAuthLost} />
  ) : (
    <AdminLogin onSignedIn={handleSignedIn} />
  );
}
