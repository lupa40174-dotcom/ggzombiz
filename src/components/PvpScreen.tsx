import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, Swords, Trophy, Users } from "lucide-react";
import {
  GameState,
  PvpDuel,
  PvpDrop,
  PvpLobby,
  fetchState,
  pvpCancelDuel,
  pvpConfirmDuel,
  pvpCreateDuel,
  pvpFetchDuel,
  pvpFetchLobbies,
  pvpJoinLobby,
} from "../lib/gameApi";
import { GoldAmount } from "../components/GoldAmount";
import { CaseCover } from "../components/CaseCover";
import { ItemThumb } from "../components/ItemThumb";
import { RARITY_INFO } from "../lib/rarity";

type PvpScreenProps = {
  state: GameState;
  onUpdate: (state: GameState) => void;
  onBack: () => void;
};

const STAKE_PRESETS = [10, 50, 100, 500, 1000];
const PVP_CASE_KEYS = ["bomzh", "novichok", "reider", "farmer", "pervyi-general", "31-general", "syn-kuroko", "velikiy"];

function formatGold(amount: number): string {
  return amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

// Фазы матча на экране: лобби -> вскрытие кейса -> результат.
type RevealPhase = "idle" | "opening" | "result";

export function PvpScreen({ state, onUpdate, onBack }: PvpScreenProps) {
  const [duel, setDuel] = useState<PvpDuel | null>(null);
  const [lobbies, setLobbies] = useState<PvpLobby[]>([]);
  const [caseKey, setCaseKey] = useState<string>(PVP_CASE_KEYS[0]);
  const [stake, setStake] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<RevealPhase>("idle");
  const pollRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);

  useEffect(() => {
    if (duel) return;
    let alive = true;
    const refresh = () => {
      pvpFetchLobbies()
        .then((next) => {
          if (alive) setLobbies(next);
        })
        .catch(() => undefined);
    };
    refresh();
    pollRef.current = window.setInterval(refresh, 4000);
    return () => {
      alive = false;
      if (pollRef.current !== null) window.clearInterval(pollRef.current);
      pollRef.current = null;
    };
  }, [duel]);

  // Когда оба подтвердили, сервер сам разыгрывает дропы: показываем вскрытие кейса.
  useEffect(() => {
    if (!duel) return;
    if (prevStatusRef.current === "waiting" && duel.status === "finished") {
      setReveal("opening");
      const timer = window.setTimeout(() => {
        setReveal("result");
        // Голда меняется и у победителя, и при ничьей — подтягиваем свежий баланс.
        fetchState().then((fresh) => onUpdate(fresh)).catch(() => undefined);
      }, 2200);
      prevStatusRef.current = duel.status;
      return () => window.clearTimeout(timer);
    }
    prevStatusRef.current = duel.status;
    if (duel.status === "finished" && reveal === "idle") {
      setReveal("result");
      fetchState().then((fresh) => onUpdate(fresh)).catch(() => undefined);
    }
  }, [duel?.status]);

  useEffect(() => {
    if (!duel || duel.status === "finished") return;
    const interval = window.setInterval(() => {
      pvpFetchDuel(duel.duelId)
        .then(setDuel)
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [duel?.duelId, duel?.status]);

  const createDuel = async () => {
    const parsedStake = Number(stake);
    if (!Number.isFinite(parsedStake) || parsedStake < 10) {
      setError("Ставка — от 10 голды.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { duel: created } = await pvpCreateDuel(caseKey, Math.round(parsedStake * 100) / 100);
      if (created) setDuel(created);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось создать матч.");
    } finally {
      setBusy(false);
    }
  };

  const joinLobby = async (lobbyId: string) => {
    const lobby = lobbies.find((entry) => entry.duelId === lobbyId);
    if (lobby && lobby.stake > state.gold) {
      setError("Недостаточно голды для ставки в этом лобби.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const joined = await pvpJoinLobby(lobbyId);
      setDuel(joined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось присоединиться.");
    } finally {
      setBusy(false);
    }
  };

  const confirmStake = async () => {
    if (!duel) return;
    setBusy(true);
    setError(null);
    try {
      const { duel: confirmed, state: nextState } = await pvpConfirmDuel(duel.duelId);
      if (nextState) onUpdate(nextState);
      if (confirmed) setDuel(confirmed);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось подтвердить ставку.");
    } finally {
      setBusy(false);
    }
  };

  const cancelLobby = async () => {
    if (!duel) return;
    setBusy(true);
    setError(null);
    try {
      await pvpCancelDuel(duel.duelId);
      setDuel(null);
      setReveal("idle");
      prevStatusRef.current = null;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось выйти из лобби.");
    } finally {
      setBusy(false);
    }
  };

  if (duel) {
    return (
      <PvpDuelView
        state={state}
        duel={duel}
        busy={busy}
        error={error}
        reveal={reveal}
        onConfirm={confirmStake}
        onCancel={cancelLobby}
        onBack={() => {
          setDuel(null);
          setReveal("idle");
          prevStatusRef.current = null;
        }}
      />
    );
  }

  return (
    <section className="games-screen pvp-screen" aria-label="PvP режим">
      <button type="button" className="trial-back-button" onClick={onBack}>
        <ArrowLeft size={18} /> Игры
      </button>

      <div className="section-head">
        <div>
          <span className="eyebrow pixel-brand">PVP АРЕНА</span>
          <h1 className="section-title">Режим PvP</h1>
          <p className="hint">Два игрока открывают одинаковый кейс на равную ставку. Более дорогой дроп забирает весь банк. При равенстве ставки возвращаются.</p>
        </div>
        <span className="case-category-count"><Swords size={20} /></span>
      </div>

      {lobbies.length > 0 && (
        <section className="trial-start-panel pvp-setup-panel">
          <div>
            <span className="eyebrow">СВОБОДНЫЕ ЛОББИ</span>
            <h2>Присоединись к сопернику</h2>
            <p>Ставка спишется после твоего подтверждения — баланс должен покрывать ставку лобби.</p>
          </div>
          <div className="pvp-lobby-list">
            {lobbies.map((lobby) => (
              <div key={lobby.duelId} className="pvp-lobby-row">
                <span className="pvp-lobby-info">
                  <strong>{lobby.caseName}</strong>
                  <span>Ставка <GoldAmount amount={lobby.stake} /></span>
                </span>
                <button
                  type="button"
                  className="btn btn-primary pvp-join-button"
                  onClick={() => joinLobby(lobby.duelId)}
                  disabled={busy || lobby.stake > state.gold}
                >
                  <Users size={16} /> Войти
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="trial-start-panel pvp-setup-panel">
        <div>
          <span className="eyebrow">СВОЁ ЛОББИ</span>
          <h2>Выбери кейс и ставку</h2>
          <p>Ставка спишется только после подтверждения. Игра начнётся, когда подтвердят оба игрока.</p>
        </div>
        <div className="pvp-case-grid">
          {state.cases.filter((caseView) => PVP_CASE_KEYS.includes(caseView.key)).map((caseView) => (
            <button
              key={caseView.key}
              type="button"
              className={`pvp-case-option${caseKey === caseView.key ? " is-selected" : ""}`}
              onClick={() => setCaseKey(caseView.key)}
              aria-pressed={caseKey === caseView.key}
            >
              <CaseCover caseKey={caseView.key} />
              <span className="pvp-case-name">{caseView.name}</span>
              <span className="pvp-case-price"><GoldAmount amount={caseView.price} /></span>
            </button>
          ))}
        </div>
        <div className="pvp-stake-presets">
          {STAKE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`pvp-stake-chip${Number(stake) === preset ? " is-selected" : ""}`}
              onClick={() => setStake(String(preset))}
            >
              {formatGold(preset)}
            </button>
          ))}
        </div>
        <label className="trial-stake-field">
          <span>Своя сумма, голды</span>
          <input
            type="number"
            min="10"
            step="1"
            value={stake}
            onChange={(event) => setStake(event.target.value)}
            disabled={busy}
          />
        </label>
        {error && <p className="form-error trial-error">{error}</p>}
        <button type="button" className="btn btn-primary pvp-enter-button" onClick={createDuel} disabled={busy}>
          {busy ? <Loader2 className="spin" size={18} /> : <Swords size={18} />}
          {busy ? "Создаём лобби..." : "Создать лобби"}
        </button>
      </section>
    </section>
  );
}

type PvpDuelViewProps = {
  state: GameState;
  duel: PvpDuel;
  busy: boolean;
  error: string | null;
  reveal: RevealPhase;
  onConfirm: () => void;
  onCancel: () => void;
  onBack: () => void;
};

function PvpDuelView({ state, duel, busy, error, reveal, onConfirm, onCancel, onBack }: PvpDuelViewProps) {
  const me = duel.me;
  const opponent = duel.opponent;
  const iConfirmed = me?.confirmed ?? false;
  const opponentConfirmed = opponent?.confirmed ?? false;
  const waitingForOpponent = duel.status === "waiting" && (!opponent || !opponentConfirmed);
  const finished = duel.status === "finished";
  const pot = duel.stake * 2;
  const showResult = finished && reveal === "result";

  return (
    <section className="games-screen pvp-screen" aria-label="PvP матч">
      <button
        type="button"
        className="trial-back-button"
        onClick={finished ? onBack : onCancel}
        disabled={busy || (reveal === "opening")}
      >
        <ArrowLeft size={18} /> {finished ? "В меню" : "Выйти из лобби"}
      </button>

      <div className="trial-hero trial-difficulty-hero pvp-duel-hero">
        <div className="trial-hero-shade" />
        <div className="trial-hero-content">
          <span className="eyebrow pixel-brand">PVP БИТВА</span>
          <h1 className="hero-title">{duel.caseName}</h1>
          <p className="trial-hero-text">
            Ставка <GoldAmount amount={duel.stake} /> · Банк <GoldAmount amount={pot} />
          </p>
        </div>
      </div>

      {reveal === "opening" ? (
        <div className="pvp-opening" aria-live="polite">
          <div className="pvp-opening-cases">
            <div className="pvp-opening-case pvp-opening-case-me">
              <span className="pvp-opening-label">Твой кейс</span>
              <span className="pvp-opening-case-box">
                <CaseCover caseKey={duel.caseKey} />
                <span className="pvp-opening-shake" />
              </span>
            </div>
            <div className="pvp-opening-case pvp-opening-case-opponent">
              <span className="pvp-opening-label">Кейс соперника</span>
              <span className="pvp-opening-case-box">
                <CaseCover caseKey={duel.caseKey} />
                <span className="pvp-opening-shake" />
              </span>
            </div>
          </div>
          <p className="pvp-opening-text"><Loader2 className="spin" size={18} /> Открываем кейсы...</p>
        </div>
      ) : (
        <>
          <div className="pvp-sides">
            <PvpSideCard
              title="Ты"
              nickname={state.nickname}
              confirmed={iConfirmed}
              drop={showResult ? me?.drop ?? null : null}
              dropValue={showResult ? me?.dropValue ?? null : null}
              accent="me"
              finished={showResult}
            />
            <div className="pvp-vs" aria-hidden="true">
              {showResult ? <Trophy size={26} /> : <Swords size={26} />}
              <span>VS</span>
            </div>
            <PvpSideCard
              title="Соперник"
              nickname={opponent?.nickname ?? null}
              confirmed={opponentConfirmed}
              drop={showResult ? opponent?.drop ?? null : null}
              dropValue={showResult ? opponent?.dropValue ?? null : null}
              accent="opponent"
              finished={showResult}
            />
          </div>

          {!finished && (
            <section className="trial-start-panel pvp-status-panel" aria-live="polite">
              {!iConfirmed ? (
                <button type="button" className="btn btn-primary pvp-enter-button" onClick={onConfirm} disabled={busy}>
                  {busy ? "Списываем ставку..." : `Подтвердить ставку ${formatGold(duel.stake)} голды`}
                </button>
              ) : (
                <p className="pvp-status-line">
                  {waitingForOpponent
                    ? <><Loader2 className="spin" size={18} /> Ждём подтверждения соперника...</>
                    : <><Check size={18} /> Оба подтвердили. Открываем кейс...</>}
                </p>
              )}
              {error && <p className="form-error trial-error">{error}</p>}
            </section>
          )}

          {showResult && (
            <section className={`trial-result-card ${duel.isDraw ? "trial-result-loss" : duel.iWon ? "trial-result-win" : "trial-result-loss"}`} aria-live="polite">
              <span className="trial-result-icon">{duel.isDraw ? <Swords size={32} /> : duel.iWon ? <Trophy size={32} /> : <Check size={32} />}</span>
              <div>
                <span className="eyebrow">{duel.isDraw ? "НИЧЬЯ" : duel.iWon ? "ПОБЕДА" : "ПОРАЖЕНИЕ"}</span>
                <h2>
                  {duel.isDraw
                    ? "Ничья — ставки возвращены"
                    : duel.iWon
                      ? `Ты забрал банк ${formatGold(pot)} голды`
                      : "Соперник забрал банк"}
                </h2>
                <p>
                  {duel.isDraw
                    ? "Дропы равны по стоимости. Обе ставки вернулись на баланс."
                    : `Твой дроп: ${formatGold(me?.dropValue ?? 0)} · Дроп соперника: ${formatGold(opponent?.dropValue ?? 0)}.`}
                </p>
              </div>
              <button type="button" className="btn btn-primary" onClick={onBack}>
                Новый матч
              </button>
            </section>
          )}

          {error && !finished && <p className="form-error trial-error">{error}</p>}
        </>
      )}
    </section>
  );
}

type PvpSideCardProps = {
  title: string;
  nickname: string | null;
  confirmed: boolean;
  drop: PvpDrop | null;
  dropValue: number | null;
  accent: "me" | "opponent";
  finished: boolean;
};

function PvpSideCard({ title, nickname, confirmed, drop, dropValue, accent, finished }: PvpSideCardProps) {
  return (
    <div className={`pvp-side-card pvp-side-${accent}${confirmed ? " is-confirmed" : ""}`}>
      <span className="pvp-side-title">{title}</span>
      <strong className="pvp-side-nickname">{nickname ?? "Ожидание..."}</strong>
      <span className="pvp-side-status">
        {confirmed ? <Check size={14} /> : "—"} {confirmed ? "Готов" : "Не готов"}
      </span>
      {finished && drop && (
        <div className="pvp-side-drop">
          <ItemThumb imageKey={drop.imageKey} name={drop.name} rarity={drop.rarity} size="md" />
          <span className="pvp-side-drop-value">
            {drop.name} · {formatGold(dropValue ?? drop.value)} голды
          </span>
        </div>
      )}
      {finished && !drop && <span className="pvp-side-drop-empty">Дроп не получен</span>}
    </div>
  );
}
