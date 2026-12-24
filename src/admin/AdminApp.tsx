import { useEffect, useState } from "react";
import {
  AdminAuthError,
  AdminPlayerInfo,
  clearAdminSession,
  fetchMaintenanceState,
  fetchPlayerInfo,
  getAdminSession,
  saveAdminSession,
  setMaintenanceMode,
  setPlayerBan,
  setPlayerNeutralized,
} from "../lib/adminApi";
import { AdminLogin } from "./AdminLogin";
import { AdminTickets } from "./AdminTickets";

type AdminSection = "tickets" | "players" | "server";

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
      <h2 className="section-title">Технический перерыв</h2>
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

function PlayersControls({ accessToken, onAuthLost }: { accessToken: string; onAuthLost: () => void }) {
  const [playerNumber, setPlayerNumber] = useState("");
  const [player, setPlayer] = useState<AdminPlayerInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlayer = async (num: number) => {
    setBusy(true);
    setError(null);
    try {
      setPlayer(await fetchPlayerInfo(accessToken, num));
    } catch (err) {
      if (err instanceof AdminAuthError) {
        onAuthLost();
        return;
      }
      setPlayer(null);
      setError(err instanceof Error ? err.message : "Не удалось найти игрока.");
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (fn: (token: string, num: number) => Promise<void>, num: number) => {
    setBusy(true);
    setError(null);
    try {
      await fn(accessToken, num);
      await loadPlayer(num);
    } catch (err) {
      if (err instanceof AdminAuthError) {
        onAuthLost();
        return;
      }
      setError(err instanceof Error ? err.message : "Не удалось выполнить действие.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <h2 className="section-title">Игроки</h2>
      <p className="hint">Введите ID игрока, чтобы управлять его доступом.</p>
      <div className="admin-player-lookup">
        <input
          type="number"
          min={10}
          className="text-input"
          placeholder="ID игрока (от 10)"
          value={playerNumber}
          onChange={(event) => setPlayerNumber(event.target.value)}
        />
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || playerNumber.trim() === ""}
          onClick={() => loadPlayer(Number(playerNumber))}
        >
          Найти
        </button>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {player && (
        <div className="admin-player-card">
          <p className="list-title">
            ID {player.playerNumber} · {player.nickname ?? "Без ника"}
          </p>
          <p className="hint">
            Статус: {player.isBanned ? "заблокирован" : player.isNeutralized ? "нейтрализован" : "активен"}
          </p>
          <div className="admin-ticket-actions">
            <button
              type="button"
              className={`btn ${player.isBanned ? "btn-secondary" : "btn-danger"}`}
              disabled={busy}
              onClick={() => {
                if (window.confirm(player.isBanned ? `Разблокировать игрока ID ${player.playerNumber}?` : `Заблокировать игрока ID ${player.playerNumber}?`)) {
                  runAction((token, num) => setPlayerBan(token, num, !player.isBanned), player.playerNumber);
                }
              }}
            >
              {player.isBanned ? "Разбанить" : "Забанить"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => {
                if (window.confirm(player.isNeutralized ? `Снять нейтрализацию с игрока ID ${player.playerNumber}?` : `Нейтрализовать игрока ID ${player.playerNumber}? Игрок не сможет ничего делать на сайте.`)) {
                  runAction((token, num) => setPlayerNeutralized(token, num, !player.isNeutralized), player.playerNumber);
                }
              }}
            >
              {player.isNeutralized ? "Убрать нейтрализацию" : "Нейтрализовать"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function AdminDashboard({ accessToken, onAuthLost }: { accessToken: string; onAuthLost: () => void }) {
  const [section, setSection] = useState<AdminSection | null>(null);

  return (
    <div className="admin-page">
      <div className="admin-header">
        <div>
          <h1 className="page-title">Админ-панель</h1>
          <p className="page-subtitle">
            {section === null ? "Выберите раздел" : section === "tickets" ? "Тикеты" : section === "players" ? "Игроки" : "Сервер"}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onAuthLost}>
          Выйти
        </button>
      </div>

      {section === null ? (
        <div className="admin-menu">
          <button type="button" className="btn admin-menu-item" onClick={() => setSection("tickets")}>
            Тикеты
          </button>
          <button type="button" className="btn admin-menu-item" onClick={() => setSection("players")}>
            Игроки
          </button>
          <button type="button" className="btn admin-menu-item" onClick={() => setSection("server")}>
            Сервер
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-secondary admin-back" onClick={() => setSection(null)}>
          ← Назад в меню
        </button>
      )}

      {section === "tickets" && (
        <section className="panel">
          <h2 className="section-title">Тикеты игроков</h2>
          <AdminTickets accessToken={accessToken} onAuthLost={onAuthLost} />
        </section>
      )}
      {section === "players" && <PlayersControls accessToken={accessToken} onAuthLost={onAuthLost} />}
      {section === "server" && <MaintenanceControls accessToken={accessToken} onAuthLost={onAuthLost} />}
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
