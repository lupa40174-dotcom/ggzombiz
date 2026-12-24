import { useState } from "react";
import { ArrowLeft, Castle, Check, ChevronRight, DoorOpen, Gamepad2, Lock, Skull, Sparkles, Swords } from "lucide-react";
import { GameState, TrialResult, pickTrialDoor, startTrial } from "../lib/gameApi";
import { PvpScreen } from "../components/PvpScreen";
import { GoldAmount } from "../components/GoldAmount";

type GamesScreenProps = {
  state: GameState;
  onUpdate: (state: GameState) => void;
};

type View = "list" | "difficulty" | "trial" | "pvp";
type DoorPhase = "opening" | "success" | "danger" | null;

const LEVELS = [
  { level: 1, multiplier: 1.1 },
  { level: 2, multiplier: 1.2 },
  { level: 3, multiplier: 1.3 },
  { level: 4, multiplier: 1.45 },
  { level: 5, multiplier: 1.6 },
];

const DIFFICULTIES = [
  { key: "palace", name: "Дворец", subtitle: "Лёгкая сложность", description: "Пять этажей, три двери и один опасный выбор на каждом шаге.", icon: Castle, accent: "gold", available: true },
  { key: "basement", name: "Подвал", subtitle: "Средняя сложность", description: "Новый маршрут испытаний скоро откроется.", icon: DoorOpen, accent: "ice", available: false },
  { key: "ruins", name: "Руины", subtitle: "Высокая сложность", description: "Новый маршрут испытаний скоро откроется.", icon: Gamepad2, accent: "void", available: false },
  { key: "nightmare", name: "Кошмар", subtitle: "Экстремальная сложность", description: "Новый маршрут испытаний скоро откроется.", icon: Skull, accent: "nightmare", available: false },
] as const;

function formatMultiplier(multiplier: number): string {
  return `x${multiplier.toFixed(2)}`;
}

function formatGold(amount: number): string {
  return amount.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

export function GamesScreen({ state, onUpdate }: GamesScreenProps) {
  const [view, setView] = useState<View>(state.trial?.status === "active" ? "trial" : "list");
  const [difficulty, setDifficulty] = useState<string | null>("palace");
  const [stake, setStake] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doorPhase, setDoorPhase] = useState<DoorPhase>(null);
  const [selectedDoor, setSelectedDoor] = useState<number | null>(null);
  const [lastResult, setLastResult] = useState<TrialResult | null>(null);

  const activeTrial = state.trial?.status === "active" ? state.trial : null;
  const currentLevel = activeTrial?.level ?? 1;
  const currentMultiplier = activeTrial?.multiplier ?? LEVELS[0].multiplier;
  const potentialPrize = activeTrial ? activeTrial.stake * currentMultiplier : Number(stake || 0) * LEVELS[0].multiplier;

  const goBack = () => {
    setError(null);
    setLastResult(null);
    setDoorPhase(null);
    setSelectedDoor(null);
    setView(view === "trial" ? "difficulty" : "list");
  };

  const beginTrial = async () => {
    const parsedStake = Number(stake);
    if (!Number.isFinite(parsedStake) || parsedStake < 1 || parsedStake > state.gold) {
      setError("Введите ставку от 1 голды и не больше вашего баланса.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const nextState = await startTrial(Math.round(parsedStake * 100) / 100);
      onUpdate(nextState);
      setLastResult(null);
      setView("trial");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось начать испытание.");
    } finally {
      setBusy(false);
    }
  };

  const chooseDoor = async (door: number) => {
    if (busy || !activeTrial) return;
    setBusy(true);
    setError(null);
    setSelectedDoor(door);
    setDoorPhase("opening");
    try {
      const response = await pickTrialDoor(door);
      onUpdate(response.state);
      setLastResult(response.result);
      setDoorPhase(response.result.correct ? "success" : "danger");
      if (response.result.correct && response.result.status === "active") {
        window.setTimeout(() => {
          setDoorPhase(null);
          setSelectedDoor(null);
          setLastResult(null);
        }, 950);
      }
    } catch (cause) {
      setDoorPhase(null);
      setSelectedDoor(null);
      setError(cause instanceof Error ? cause.message : "Не удалось открыть дверь.");
    } finally {
      setBusy(false);
    }
  };

  if (view === "list") {
    return (
      <section className="games-screen" aria-label="Игры">
        <div className="section-head">
          <div>
            <span className="eyebrow pixel-brand">GGZOMBIX GAME ZONE</span>
            <h1 className="section-title">Игры</h1>
            <p className="hint">Выбери игру и проверь, насколько далеко сможешь пройти.</p>
          </div>
          <span className="case-category-count">2</span>
        </div>

        <button type="button" className="game-list-card" onClick={() => setView("pvp")}>
          <img src="/23A01851-74E5-4797-8E7B-4BB53AD4BB2C.png" alt="PvP режим" draggable={false} />
          <span className="game-list-shade" />
          <span className="game-list-content">
            <span className="game-list-icon"><Swords size={30} strokeWidth={1.8} /></span>
            <span>
              <strong>Режим PvP</strong>
              <span>Дуэль кейсов · Банк до x2</span>
            </span>
            <ChevronRight className="game-list-arrow" size={30} />
          </span>
        </button>

        <button type="button" className="game-list-card" onClick={() => setView("difficulty")}>
          <img src="/03FF5DA3-5DE2-4DFB-BD35-5E6C580A29C5.png" alt="Дворец испытаний" draggable={false} />
          <span className="game-list-shade" />
          <span className="game-list-content">
            <span className="game-list-icon"><Castle size={30} strokeWidth={1.8} /></span>
            <span>
              <strong>Дворец испытаний</strong>
              <span>Выбор двери · 5 этажей · x1.60</span>
            </span>
            <ChevronRight className="game-list-arrow" size={30} />
          </span>
        </button>
      </section>
    );
  }

  if (view === "pvp") {
    return (
      <PvpScreen
        state={state}
        onUpdate={onUpdate}
        onBack={() => setView("list")}
      />
    );
  }

  if (view === "difficulty") {
    return (
      <section className="games-screen" aria-label="Выбор сложности">
        <button type="button" className="trial-back-button" onClick={goBack}>
          <ArrowLeft size={18} /> Игры
        </button>
        <div className="trial-hero trial-difficulty-hero">
          <img className="trial-hero-image" src="/A32DD342-863F-4891-8BEF-A93D520AF069.png" alt="Дворец с тремя дверями" draggable={false} />
          <div className="trial-hero-shade" />
          <div className="trial-hero-content">
            <span className="eyebrow pixel-brand">ВЫБОР ИСПЫТАНИЯ</span>
            <h1 className="hero-title">Дворец испытаний</h1>
            <p className="trial-hero-text">Выбери сложность. Пока открыт только первый маршрут.</p>
          </div>
        </div>

        <div className="section-head trial-section-head">
          <div>
            <h2 className="section-title">Выбери дверь сложности</h2>
            <p className="hint">Первый уровень — Дворец. Остальные двери скоро откроются.</p>
          </div>
        </div>

        <div className="trial-door-grid">
          {DIFFICULTIES.map((door) => {
            const Icon = door.icon;
            const selected = difficulty === door.key;
            return (
              <button
                key={door.key}
                type="button"
                disabled={!door.available}
                className={`trial-door-card trial-door-${door.accent}${selected ? " trial-door-selected" : ""}${!door.available ? " trial-door-disabled" : ""}`}
                onClick={() => setDifficulty(door.key)}
                aria-pressed={selected}
              >
                <span className="trial-door-icon" aria-hidden="true"><Icon size={30} strokeWidth={1.8} /></span>
                <span className="trial-door-copy">
                  <strong>{door.name}</strong>
                  <span>{door.available ? door.subtitle : "Скоро"}</span>
                </span>
                {door.available ? <ChevronRight className="trial-door-arrow" size={24} /> : <Lock className="trial-door-arrow" size={19} />}
              </button>
            );
          })}
        </div>

        <section className="trial-start-panel">
          <div>
            <span className="eyebrow">СТАРТ ЗАБЕГА</span>
            <h2>Сделай ставку и войди во Дворец</h2>
            <p>Если открыть опасную дверь, ставка сгорает. После каждого безопасного этажа коэффициент растёт.</p>
          </div>
          <div className="trial-start-controls">
            <label className="trial-stake-field">
              <span>Ставка, голды</span>
              <input type="number" min="1" max={state.gold} step="1" value={stake} onChange={(event) => setStake(event.target.value)} disabled={busy} />
            </label>
            <button type="button" className="btn btn-primary trial-enter-button" onClick={beginTrial} disabled={busy || difficulty !== "palace"}>
              {busy ? "Подготовка..." : "Войти во Дворец"}
            </button>
          </div>
          {error && <p className="form-error trial-error">{error}</p>}
        </section>
      </section>
    );
  }

  const finished = state.trial?.status === "won" || state.trial?.status === "lost";
  return (
    <section className="games-screen" aria-label="Дворец испытаний">
      <button type="button" className="trial-back-button" onClick={goBack}>
        <ArrowLeft size={18} /> Выбор сложности
      </button>
      <div className="trial-level-hero">
        <img src="/03FF5DA3-5DE2-4DFB-BD35-5E6C580A29C5 copy.png" alt="Дворец с тремя дверями" draggable={false} />
        <div className="trial-hero-shade" />
        <div className="trial-palace-door-hotspots" aria-label="Выбор двери">
          {[0, 1, 2].map((door) => {
            const isSelected = selectedDoor === door;
            const className = [
              "trial-palace-door-hotspot",
              `trial-palace-door-hotspot-${door}`,
              isSelected ? `trial-palace-door-hotspot-${doorPhase}` : "",
            ].filter(Boolean).join(" ");
            return (
              <button
                key={door}
                type="button"
                className={className}
                onClick={() => chooseDoor(door)}
                disabled={busy || finished}
                aria-label={`Выбрать ${door === 0 ? "левую" : door === 1 ? "центральную" : "правую"} дверь`}
              >
                <span className="sr-only">Дверь {door + 1}</span>
              </button>
            );
          })}
        </div>
        <div className="trial-level-heading">
          <div>
            <span className="eyebrow pixel-brand">ДВОРЕЦ · ЭТАЖ {currentLevel}</span>
            <h1 className="hero-title">Выбери одну из трёх дверей</h1>
          </div>
          <div className="trial-level-multiplier">
            <span>Текущий коэффициент</span>
            <strong>{formatMultiplier(currentMultiplier)}</strong>
          </div>
        </div>
      </div>

      <div className="trial-run-bar">
        <span>Ставка <strong><GoldAmount amount={state.trial?.stake ?? Number(stake)} /></strong></span>
        <span>Возможный выигрыш <strong><GoldAmount amount={potentialPrize} /></strong></span>
        <span>Шанс на этаж <strong>2 из 3 дверей</strong></span>
      </div>

      {!finished && (
        <div className="trial-level-layout">
          <div className="trial-level-main">
            {lastResult && lastResult.correct && lastResult.status === "active" && (
              <div className="trial-result trial-result-success" aria-live="polite">
                <Check size={22} /> Дверь безопасна. Переход на этаж {lastResult.level}...
              </div>
            )}
          </div>

          <aside className="trial-multiplier-card">
            <div className="trial-multiplier-card-title"><Sparkles size={17} /> Коэффициенты Дворца</div>
            {LEVELS.map((item) => (
              <div key={item.level} className={`trial-multiplier-row${item.level === currentLevel ? " is-current" : item.level < currentLevel ? " is-passed" : ""}`}>
                <span>Этаж {item.level}</span>
                <strong>{formatMultiplier(item.multiplier)}</strong>
              </div>
            ))}
          </aside>
        </div>
      )}

      {finished && (
        <section className={`trial-result-card ${state.trial?.status === "won" ? "trial-result-win" : "trial-result-loss"}`} aria-live="polite">
          <span className="trial-result-icon">{state.trial?.status === "won" ? <Check size={32} /> : <Skull size={32} />}</span>
          <div>
            <span className="eyebrow">{state.trial?.status === "won" ? "ИСПЫТАНИЕ ПРОЙДЕНО" : "ДВЕРЬ ОКАЗАЛАСЬ ОПАСНОЙ"}</span>
            <h2>{state.trial?.status === "won" ? `Вы выиграли ${formatGold(state.trial.payout)} голды` : "Забег завершён"}</h2>
            <p>{state.trial?.status === "won" ? "Все пять этажей пройдены. Награда уже зачислена на баланс." : "Ставка сгорела. В следующий раз безопасная дверь будет выбрана заново."}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => { setLastResult(null); setView("difficulty"); }}>
            Новый забег
          </button>
        </section>
      )}

      {error && <p className="form-error trial-error">{error}</p>}
    </section>
  );
}
