import { useCallback, useEffect, useState } from "react";
import { AdminAuthError, banPlayer, cancelTicket, completeTicket, fetchAllTickets, neutralizePlayer, unbanPlayer, unneutralizePlayer } from "../lib/adminApi";
import { KIND_LABELS, STATUS_LABELS, formatTicketDetails } from "../lib/dealLabels";
import type { DealTicket } from "../lib/gameApi";
import { TicketAmount } from "../components/TicketAmount";

const POLL_INTERVAL_MS = 4000;

type AdminTicketsProps = {
  accessToken: string;
  onAuthLost: () => void;
};

export function AdminTickets({ accessToken, onAuthLost }: AdminTicketsProps) {
  const [tickets, setTickets] = useState<DealTicket[]>([]);
  const [neutralizedIds, setNeutralizedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ticketTab, setTicketTab] = useState<"active" | "completed">("active");

  const refresh = useCallback(async () => {
    try {
      setTickets(await fetchAllTickets(accessToken).then((result) => {
        setNeutralizedIds(result.neutralizedPlayerIds);
        return result.tickets;
      }));
      setError(null);
    } catch (err) {
      if (err instanceof AdminAuthError) {
        onAuthLost();
        return;
      }
      setError(err instanceof Error ? err.message : "Не удалось загрузить тикеты.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, onAuthLost]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const runAction = async (ticket: DealTicket, action: (token: string, id: string) => Promise<void>, question: string) => {
    if (!window.confirm(question)) return;
    setBusyId(ticket.id);
    setError(null);
    try {
      await action(accessToken, ticket.id);
      await refresh();
    } catch (err) {
      if (err instanceof AdminAuthError) {
        onAuthLost();
        return;
      }
      setError(err instanceof Error ? err.message : "Не удалось выполнить действие.");
    } finally {
      setBusyId(null);
    }
  };

  const visibleTickets = tickets.filter((ticket) => ticketTab === "active" ? ticket.status === "in_progress" : ticket.status !== "in_progress");

  const runNeutralize = async (ticket: DealTicket, neutralize: boolean) => {
    const question = neutralize
      ? `Нейтрализовать игрока из тикета №${ticket.number}? Открытие кейсов, контракты и создание тикетов станут недоступны.`
      : `Снять нейтрализацию с игрока из тикета №${ticket.number}?`;
    if (!window.confirm(question)) return;
    setBusyId(ticket.id);
    setError(null);
    try {
      await (neutralize ? neutralizePlayer : unneutralizePlayer)(accessToken, ticket.id);
      setNeutralizedIds((current) => {
        const next = neutralize ? [...current, ticket.player_id] : current.filter((id) => id !== ticket.player_id);
        return next;
      });
    } catch (err) {
      if (err instanceof AdminAuthError) {
        onAuthLost();
        return;
      }
      setError(err instanceof Error ? err.message : "Не удалось выполнить действие.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="admin-tickets">
      <div className="transaction-tabs" role="tablist" aria-label="Тикеты игроков">
        <button
          type="button"
          role="tab"
          aria-selected={ticketTab === "active"}
          className={`transaction-tab ${ticketTab === "active" ? "transaction-tab-active" : ""}`}
          onClick={() => setTicketTab("active")}
        >
          Активные
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={ticketTab === "completed"}
          className={`transaction-tab ${ticketTab === "completed" ? "transaction-tab-active" : ""}`}
          onClick={() => setTicketTab("completed")}
        >
          Завершенные
        </button>
      </div>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {loading && <p className="loading-text">Загрузка тикетов...</p>}
      {!loading && visibleTickets.length === 0 && <p className="empty-state">В этом разделе пока нет тикетов.</p>}

      <ul className="list">
        {visibleTickets.map((ticket) => {
          const status = STATUS_LABELS[ticket.status];
          const isOpen = ticket.status === "in_progress";
          const isBusy = busyId === ticket.id;
          return (
            <li key={ticket.id} className="list-row admin-ticket">
              <div>
                <p className="list-title">
                  Тикет №{ticket.number} · {KIND_LABELS[ticket.kind]} · <TicketAmount ticket={ticket} />
                  {ticket.is_premium && <span className="badge badge-premium">Премиум</span>}
                </p>
                <p className="hint">{formatTicketDetails(ticket)}</p>
              </div>
              <div className="admin-ticket-actions">
                <span className={`badge ${status.className}`}>{status.text}</span>
                {isOpen && (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isBusy}
                      onClick={() => runAction(ticket, completeTicket, `Завершить тикет №${ticket.number}?`)}
                    >
                      Завершить
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={isBusy}
                      onClick={() => runAction(ticket, cancelTicket, `Отменить тикет №${ticket.number}?`)}
                    >
                      Отменить
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={isBusy}
                  onClick={() => runNeutralize(ticket, !neutralizedIds.includes(ticket.player_id))}
                >
                  {neutralizedIds.includes(ticket.player_id) ? "Убрать нейтрализацию" : "Нейтрализовать"}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={isBusy}
                  onClick={() => runAction(ticket, banPlayer, `Заблокировать игрока из тикета №${ticket.number}?`)}
                >
                  Бан
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={isBusy}
                  onClick={() => runAction(ticket, unbanPlayer, `Разблокировать игрока из тикета №${ticket.number}?`)}
                >
                  Разбан
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
