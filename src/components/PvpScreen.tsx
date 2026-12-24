import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, Swords, Trophy } from "lucide-react";
import {
  GameState,
  PvpDuel,
  PvpDrop,
  pvpCancelDuel,
  pvpConfirmDuel,
  pvpCreateDuel,
  pvpFetchDuel,
} from "../lib/gameApi";
import { GoldAmount } from "../components/GoldAmount";
import { ItemThumb } from "../components/ItemThumb";
import { CaseCover } from "../components/CaseCover";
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

function pickableCases(state: GameState) {
  return state.cases.filter((caseView) => PVP_CASE_KEYS.includes(caseView.key));
}

export function PvpScreen({ state, onUpdate, onBack }: PvpScreenProps) {
  const [duel, setDuel] = useState<PvpDuel | null>(null);
  const [caseKey, setCaseKey] = useState<string>(PVP_CASE_KEYS[0]);
  const [stake, setStake] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  const selectedCase = state.cases.find((caseView) => caseView.key === caseKey) ?? null;

  useEffect(() => {
    if (!duel || duel.status === "finished") return;
    pollRef.current = window.setInterval(() => {
      pvpFetchDuel(duel.duelId)
        .then(setDuel)
        .catch(() => undefined);
    }, 3000);
    return () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current);
      pollRef.current = null;
    };
  }, [duel?.duelId, duel?.status]);

  const enterDuel = (next: PvpDuel | null) => {
    setDuel(next);
  };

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
      if (created) enterDuel(created);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось создать матч.");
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
      enterDuel(null);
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
        onConfirm={confirmStake}
        onCancel={cancelLobby}
        onBack={() => enterDuel(null)}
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

      <section className="trial-start-panel pvp-setup-panel">
        <div>
          <span className="eyebrow">ШАГ 1 · КЕЙС</span>
          <h2>Выбери кейс битвы</h2>
        </div>
        <div className="pvp-case-grid">
          {pickableCases(state).map((caseView) => (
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
        {selectedCase && (
          <p className="hint pvp-case-hint">
            В матче оба игрока открывают кейс «{selectedCase.name}». Дроп сравнивается по стоимости в голде.
          </p>
        )}
      </section>

      <section className="trial-start-panel pvp-setup-panel">
        <div>
          <span className="eyebrow">ШАГ 2 · СТАВКА</span>
          <h2>Выбери сумму и подтверди</h2>
          <p>Ставка спишется только после твоего подтверждения. Игра начнётся, когда подтвердят оба игрока.</p>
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
          {busy ? "Ищем соперника..." : "Подтвердить и найти соперника"}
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
  onConfirm: () => void;
  onCancel: () => void;
  onBack: () => void;
};

function PvpDuelView({ state, duel, busy, error, onConfirm, onCancel, onBack }: PvpDuelViewProps) {
  const me = duel.me;
  const opponent = duel.opponent;
  const iConfirmed = me?.confirmed ?? false;
  const opponentConfirmed = opponent?.confirmed ?? false;
  const waitingForOpponent = duel.status === "waiting" && (!opponent || !opponentConfirmed);
  const finished = duel.status === "finished";
  const pot = duel.stake * 2;

  return (
    <section className="games-screen pvp-screen" aria-label="PvP матч">
      <button type="button" className="trial-back-button" onClick={finished ? onBack : onCancel} disabled={busy && !finished}>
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

      <div className="pvp-sides">
        <PvpSideCard
          title="Ты"
          nickname={state.nickname}
          confirmed={iConfirmed}
          paid={iConfirmed}
          drop={me?.drop ?? null}
          accent="me"
          finished={finished}
        />
        <div className="pvp-vs" aria-hidden="true">
          {finished ? <Trophy size={26} /> : <Swords size={26} />}
          <span>VS</span>
        </div>
        <PvpSideCard
          title="Соперник"
          nickname={opponent?.nickname ?? null}
          confirmed={opponentConfirmed}
          paid={opponent?.confirmed ?? false}
          drop={opponent?.drop ?? null}
          accent="opponent"
          finished={finished}
        />
      </div>

      {!finished && (
        <section className="trial-start-panel pvp-status-panel" aria-live="polite">
          {waitingForOpponent ? (
            <p className="pvp-status-line"><Loader2 className="spin" size={18} /> Ждём соперника...</p>
          ) : !iConfirmed ? (
            <button type="button" className="btn btn-primary pvp-enter-button" onClick={onConfirm} disabled={busy}>
              {busy ? "Списываем ставку..." : `Подтвердить ставку ${formatGold(duel.stake)} голды`}
            </button>
          ) : (
            <p className="pvp-status-line"><Check size={18} /> Ставка подтверждена. Открытие сразу после подтверждения соперника.</p>
          )}
          {error && <p className="form-error trial-error">{error}</p>}
        </section>
      )}

      {finished && (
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
    </section>
  );
}

type PvpSideCardProps = {
  title: string;
  nickname: string | null;
  confirmed: boolean;
  paid: boolean;
  drop: PvpDrop | null;
  accent: "me" | "opponent";
  finished: boolean;
};

function PvpSideCard({ title, nickname, confirmed, paid, drop, accent, finished }: PvpSideCardProps) {
  return (
    <div className={`pvp-side-card pvp-side-${accent}${confirmed ? " is-confirmed" : ""}`}>
      <span className="pvp-side-title">{title}</span>
      <strong className="pvp-side-nickname">{nickname ?? "Ожидание..."}</strong>
      <span className="pvp-side-status">
        {paid ? <Check size={14} /> : confirmed ? <Check size={14} /> : "—"} {paid || confirmed ? "Готов" : "Не готов"}
      </span>
      {finished && drop && (
        <div className="pvp-side-drop">
          <ItemThumb imageKey={drop.imageKey} name={drop.name} rarity={drop.rarity} size="md" />
          <span className="pvp-side-drop-value" style={{ borderColor: RARITY_INFO[drop.rarity]?.color }}>
            {drop.name} · {formatGold(drop.value)} голды
          </span>
        </div>
      )}
      {finished && !drop && <span className="pvp-side-drop-empty">Дроп не получен</span>}
    </div>
  );
}
