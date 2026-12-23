import { useEffect, useState } from "react";
import {
  fetchTopRanked,
  fetchTopSpenders,
  SpendingEntry,
  subscribeToSpending,
} from "../lib/leaderboardApi";
import { supabase } from "../lib/supabaseClient";
import { GoldAmount } from "../components/GoldAmount";
import { PlayerProfileModal } from "../components/PlayerProfileModal";
import { RankVisual } from "../components/RankVisual";
import { RANK_META, computeRankIndex } from "../lib/ranks";

type LeaderboardTab = "spending" | "rank";

const LEADERBOARD_TABS: { key: LeaderboardTab; label: string }[] = [
  { key: "spending", label: "По тратам" },
  { key: "rank", label: "По рангу" },
];

export function LeaderboardScreen() {
  const [tab, setTab] = useState<LeaderboardTab>("spending");
  const [entries, setEntries] = useState<SpendingEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SpendingEntry | null>(null);

  const load = (activeTab: LeaderboardTab = tab) => {
    setError(null);
    setEntries(null);
    const loader = activeTab === "spending" ? fetchTopSpenders : fetchTopRanked;
    loader()
      .then(setEntries)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Не удалось загрузить таблицу лидеров."));
  };

  useEffect(() => {
    load();
    const channel = subscribeToSpending(load);
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const isSpendingTab = tab === "spending";

  return (
    <section className="leaderboard-screen">
      <div className="section-head">
        <div>
          <h1 className="page-title">Таблица лидеров</h1>
          <p className="page-subtitle">
            {isSpendingTab
              ? "Самые большие траты игроков в золоте. Обновляется в реальном времени."
              : "Игроки с самым большим опытом. Обновляется в реальном времени."}
          </p>
        </div>
        <span className="live-badge">
          <span className="live-dot" aria-hidden="true" />
          Онлайн
        </span>
      </div>

      <div className="transaction-tabs" role="tablist" aria-label="Разделы таблицы лидеров">
        {LEADERBOARD_TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`transaction-tab ${tab === key ? "transaction-tab-active" : ""}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="panel panel-error">
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={() => load()}>
            Попробовать снова
          </button>
        </div>
      )}

      {!error && !entries && <p className="loading-text">Загрузка таблицы лидеров...</p>}

      {entries && entries.length === 0 && (
        <div className="empty-state">
          <p>
            {isSpendingTab
              ? "Пока никто не тратил золото. Откройте первый кейс, и вы появитесь здесь."
              : "Пока нет игроков с рангом. Получите опыт, и вы появитесь здесь."}
          </p>
        </div>
      )}

      {entries && entries.length > 0 && (
        <ol className="leaderboard-list">
          {entries.map((entry, index) => {
            const rankIdx = computeRankIndex(entry.xp);
            const rank = RANK_META[rankIdx];
            const isVerschina = rank.name === "VERSHINA";
            const subNumeral = isVerschina ? null : ["I", "II", "III"][rankIdx % 3];
            return (
              <li key={entry.player_id}>
                <button
                  type="button"
                  className={`leaderboard-row ${index < 3 ? `leaderboard-top-${index + 1}` : ""}`}
                  onClick={() => setSelected(entry)}
                >
                  <span className="leaderboard-rank">{index + 1}</span>
                  <div className="leaderboard-player">
                    <span className="leaderboard-name">{entry.display_name}</span>
                    <span
                      className="leaderboard-rank-badge"
                      style={{ color: rank.color, borderColor: rank.color }}
                    >
                      <RankVisual rank={rank} size={18} className="leaderboard-rank-image" />
                      {subNumeral ?? "ВЕРШИНА"}
                    </span>
                  </div>
                  <span className="leaderboard-total">
                    {isSpendingTab ? <GoldAmount amount={entry.total_spent} /> : `${entry.xp} XP`}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {selected && <PlayerProfileModal entry={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
