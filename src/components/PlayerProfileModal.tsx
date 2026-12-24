import { useEffect, useState } from "react";
import { SpendingEntry } from "../lib/leaderboardApi";
import { fetchPlayerStats, PlayerStats } from "../lib/playerProfileApi";
import { computeRankIndex, RANK_META, RANK_THRESHOLDS } from "../lib/ranks";
import type { NicknameEmoji } from "../lib/gameApi";
import { RARITY_INFO } from "../lib/rarity";
import { getCaseCover, CASE_NAMES } from "../lib/items";
import { GoldAmount } from "./GoldAmount";
import { ItemThumb } from "./ItemThumb";
import { UserRound } from "lucide-react";

type PlayerProfileModalProps = {
  entry: SpendingEntry;
  onClose: () => void;
};

type ProfileFrameOption = {
  key: "bronze" | "silver" | "gold" | "elite_gold" | "diamond" | "platinum" | "titanium" | "ruby" | "malachite" | "galactic";
  image: string;
};

const PROFILE_FRAME_IMAGES: ProfileFrameOption[] = [
  { key: "bronze", image: "/0437207E-06EB-4524-872C-468E871FF243.png" },
  { key: "silver", image: "/5D554142-6192-4F37-A9E7-5DA7267C8775.png" },
  { key: "gold", image: "/6151E5DE-168C-482A-A3CA-5A6083C00BE5.png" },
  { key: "elite_gold", image: "/118E2BA8-5B32-4F55-A364-6AC73E8D2613.png" },
  { key: "diamond", image: "/E1B44D33-BFE0-4C06-8903-6E232F32AED3 copy.png" },
  { key: "platinum", image: "/B1983553-42E9-4DC7-976D-5987AC93C291.png" },
  { key: "titanium", image: "/DEF35B67-A42A-48F8-8423-B48D9BD6F499.png" },
  { key: "ruby", image: "/4C61547F-B9CD-411C-84C1-46B03E525CD4.png" },
  { key: "malachite", image: "/4ED52057-F81E-426A-8BB4-4FC3604DDFED.png" },
  { key: "galactic", image: "/06C784B3-29EE-4A28-8E76-E82FB44FA70C.svg" },
];

const NICKNAME_EMOJI_IMAGES: Record<NicknameEmoji, string> = {
  star: "/profile-emojis/star.png",
  crown: "/profile-emojis/crown.png",
  cat: "/profile-emojis/cat.png",
  duck: "/profile-emojis/duck.png",
  diamond: "/profile-emojis/diamond.png",
  neutralized: "/profile-emojis/neutralized.svg",
};

export function PlayerProfileModal({ entry, onClose }: PlayerProfileModalProps) {
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const rankIndex = computeRankIndex(entry.xp);
  const rank = RANK_META[rankIndex];
  const isMaxRank = rankIndex === RANK_META.length - 1;
  const currentThreshold = RANK_THRESHOLDS[rankIndex];
  const nextThreshold = RANK_THRESHOLDS[rankIndex + 1];
  const progressPct = isMaxRank ? 100 : ((entry.xp - currentThreshold) / (nextThreshold - currentThreshold)) * 100;
  const favoriteCaseName = stats?.favorite_case_key
    ? CASE_NAMES[stats.favorite_case_key] ?? null
    : null;

  const load = () => {
    setLoading(true);
    setError(null);
    fetchPlayerStats(entry.player_id)
      .then(setStats)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Не удалось загрузить профиль игрока."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [entry.player_id]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-profile-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="profile-modal-head">
          <h2 id="player-profile-title" className="section-title profile-modal-title">
            {entry.display_name}
            {stats?.nickname_emoji && (
              <img src={NICKNAME_EMOJI_IMAGES[stats.nickname_emoji]} alt="" className="rank-nickname-emoji" />
            )}
          </h2>
          <span className="leaderboard-rank-badge" style={{ color: rank.color, borderColor: rank.color }}>
            {rank.name}
          </span>
        </div>

        <div className="profile-modal-identity">
          <div className="profile-avatar-button profile-avatar-static">
            {stats?.avatar_data ? (
              <img src={stats.avatar_data} alt="" className="profile-avatar-image" />
            ) : (
              <UserRound size={34} aria-hidden="true" />
            )}
            {stats?.profile_frame && (
              <img
                src={PROFILE_FRAME_IMAGES.find((frame) => frame.key === stats.profile_frame)?.image}
                alt=""
                className="profile-avatar-frame"
              />
            )}
          </div>
          {favoriteCaseName && (
            <div className="profile-favorite-case">
              <span className="stat-label">Любимый кейс</span>
              <img src={getCaseCover(stats!.favorite_case_key!)} alt="" className="profile-favorite-case-cover" />
              <span className="item-name">{favoriteCaseName}</span>
            </div>
          )}
        </div>

        <div className="profile-xp">
          <div className="rank-progress-bar">
            <div className="rank-progress-fill" style={{ width: `${progressPct}%`, background: rank.gradient }} />
          </div>
          <span className="rank-xp-text">
            {isMaxRank ? `${entry.xp} XP` : `${entry.xp} / ${nextThreshold} XP`}
          </span>
        </div>

        {loading && <p className="loading-text">Загрузка профиля...</p>}

        {error && (
          <div className="panel panel-error">
            <p>{error}</p>
            <button type="button" className="btn btn-secondary" onClick={load}>
              Попробовать снова
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="profile-stats-grid">
              <div className="profile-stat">
                <span className="stat-label">Потрачено голды</span>
                <GoldAmount amount={entry.total_spent} />
              </div>
              <div className="profile-stat">
                <span className="stat-label">Пополнено голды</span>
                <GoldAmount amount={stats?.total_deposited ?? 0} />
              </div>
            </div>

            <div className="profile-best-drop">
              <span className="stat-label">Самый дорогой дроп</span>
              {stats?.best_drop_name && stats.best_drop_value !== null ? (
                <div className="profile-best-drop-body">
                  <ItemThumb
                    imageKey={stats.best_drop_image_key}
                    name={stats.best_drop_name}
                    rarity={stats.best_drop_rarity ?? undefined}
                    size="md"
                  />
                  <div className="profile-best-drop-info">
                    <span className="item-name">{stats.best_drop_name}</span>
                    {stats.best_drop_rarity && (
                      <span className="rarity-label" style={{ color: RARITY_INFO[stats.best_drop_rarity].color }}>
                        {RARITY_INFO[stats.best_drop_rarity].label}
                      </span>
                    )}
                    <GoldAmount amount={stats.best_drop_value} />
                  </div>
                </div>
              ) : (
                <p className="hint">Пока ничего не выпадало.</p>
              )}
            </div>
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
