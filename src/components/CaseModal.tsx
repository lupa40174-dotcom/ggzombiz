import { useEffect, useState } from "react";
import { CaseCover } from "./CaseCover";
import { CaseOpening, CasePhase, createRibbon, ReelItemInfo, ReelOrientation } from "./CaseOpening";
import { GoldAmount } from "./GoldAmount";
import { ItemThumb } from "./ItemThumb";
import { formatChance } from "../lib/items";
import { CaseFind, CaseView, GameState, openCase, sellItem, RankUp } from "../lib/gameApi";
import { RARITY_INFO } from "../lib/rarity";
import { sounds } from "../lib/sound";

const CASE_COUNT_OPTIONS = [1, 2, 3] as const;
const DEFAULT_CASE_COUNT_OPTIONS = [1, 2, 3];
const PUMPKIN_CASE_COUNT_OPTIONS = [10, 20, 30, 50, 100];
function openingsWord(count: number) {
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  if (lastDigit === 1 && lastTwo !== 11) return "открытие";
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return "открытия";
  return "открытий";
}

const CASE_COUNT_LABELS: Record<number, string> = {
  1: "1 кейс",
  2: "2 кейса",
  3: "3 кейса",
  5: "5 кейсов",
  10: "10 кейсов",
  20: "20 кейсов",
  30: "30 кейсов",
  50: "50 кейсов",
  100: "100 кейсов",
};

type CaseModalProps = {
  caseView: CaseView;
  gold: number;
  guaranteeRemaining?: number;
  neutralized?: boolean;
  onClose: () => void;
  onUpdate: (state: GameState) => void;
  onRankUp: (rankUp: RankUp) => void;
};

export function CaseModal({ caseView, gold, guaranteeRemaining, neutralized, onClose, onUpdate, onRankUp }: CaseModalProps) {
  const [phase, setPhase] = useState<CasePhase>("idle");
  const countOptions = caseView.key === "farm-tykvy" ? PUMPKIN_CASE_COUNT_OPTIONS : DEFAULT_CASE_COUNT_OPTIONS;
  const [count, setCount] = useState<number>(caseView.key === "farm-tykvy" ? 10 : 1);
  const [ribbons, setRibbons] = useState<string[][]>(() => [createRibbon(caseView.items.map((item) => item.imageKey))]);
  const [finds, setFinds] = useState<CaseFind[]>([]);
  const [farmFinds, setFarmFinds] = useState<CaseFind[]>([]);
  const [farmVisibleCount, setFarmVisibleCount] = useState(0);
  const [farmOpening, setFarmOpening] = useState(false);
  const [landedCount, setLandedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [soldIds, setSoldIds] = useState<string[]>([]);
  const [sellingId, setSellingId] = useState<string | null>(null);
  const [displayedGuarantee, setDisplayedGuarantee] = useState(guaranteeRemaining);

  const isFarmCase = caseView.key === "farm-tykvy";
  const busy = phase !== "idle" || farmOpening;
  const blocked = neutralized === true;

  useEffect(() => {
    if (!busy) setDisplayedGuarantee(guaranteeRemaining);
  }, [busy, guaranteeRemaining]);

  const reelsVisible = busy || finds.length > 0;
  const totalPrice = caseView.price * count;
  const canAfford = gold >= totalPrice;
  const orientation: ReelOrientation = ribbons.length > 1 ? "vertical" : "horizontal";

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, busy]);

  useEffect(() => {
    if (phase === "landing" && landedCount >= ribbons.length) setPhase("idle");
  }, [phase, landedCount, ribbons.length]);

  useEffect(() => {
    if (!farmOpening || farmFinds.length === 0 || farmVisibleCount >= farmFinds.length) {
      if (farmOpening && farmFinds.length > 0 && farmVisibleCount >= farmFinds.length) {
        setFarmOpening(false);
        sounds.win();
      }
      return;
    }
    const timer = window.setTimeout(() => setFarmVisibleCount((current) => current + 1), 560);
    return () => window.clearTimeout(timer);
  }, [farmOpening, farmFinds.length, farmVisibleCount]);

  const handleOpen = async () => {
    if (blocked) return;
    const opening = count;
    const keys = caseView.items.map((item) => item.imageKey);
    setError(null);
    setFinds([]);
    setFarmFinds([]);
    setFarmVisibleCount(0);
    setLandedCount(0);
    setSoldIds([]);
    setRibbons(Array.from({ length: opening }, () => createRibbon(keys)));
    setPhase(isFarmCase ? "idle" : "spinning");
    setFarmOpening(isFarmCase);
    sounds.open();
    try {
      const result = await openCase(caseView.key, opening);
      onUpdate(result.state);
      if (result.rankUp) onRankUp(result.rankUp);
      if (isFarmCase) {
        setFarmFinds(result.finds);
        setFarmVisibleCount(result.finds.length > 0 ? 1 : 0);
      } else {
        setFinds(result.finds);
        setPhase("landing");
        sounds.win();
      }
    } catch (err) {
      setPhase("idle");
      setFarmOpening(false);
      sounds.error();
      setError(err instanceof Error ? err.message : "Не удалось открыть кейс.");
    }
  };

  const handleSellFind = async (item: CaseFind) => {
    const itemId = item.id;
    if (!itemId || sellingId) return;
    setSellingId(itemId);
    try {
      onUpdate(await sellItem(itemId));
      setSoldIds((current) => [...current, itemId]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось продать предмет.");
    } finally {
      setSellingId(null);
    }
  };

  const itemInfo: Record<string, ReelItemInfo> = Object.fromEntries(
    caseView.items.map((item) => [
      item.imageKey,
      {
        value: item.value,
        rewardType: item.rewardType,
        rarityColor: RARITY_INFO[item.rarity].color,
        rarityLabel: RARITY_INFO[item.rarity].label,
      },
    ]),
  );

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose()}>
      <div
        className="modal modal-wide panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="case-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="case-modal-header">
          <CaseCover caseKey={caseView.key} />
          <div className="case-modal-title">
            <h2 id="case-modal-title" className="case-name">{caseView.name}</h2>
            <span className="hint">Цена одного открытия</span>
            <GoldAmount amount={caseView.price} />
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Закрыть">
            ×
          </button>
        </header>

        {displayedGuarantee !== undefined && (
          <p className="guarantee-counter" role="status">
            Бесплатный кейс через <strong>{displayedGuarantee}</strong> {openingsWord(displayedGuarantee)}
          </p>
        )}

        {isFarmCase && (farmOpening || farmFinds.length > 0) ? (
          <section className="farm-opening-panel" aria-live="polite">
            <div className="farm-opening-header">
              <div>
                <h3 className="farm-opening-title">Открываем кейс</h3>
                <p className="hint">
                  {farmOpening ? `Открытие ${Math.min(farmVisibleCount, farmFinds.length)} из ${farmFinds.length || count}` : "Все открытия завершены"}
                </p>
              </div>
              {farmOpening && <span className="farm-opening-loader" aria-hidden="true" />}
            </div>
            <div className="farm-opening-progress" aria-hidden="true">
              <span style={{ width: `${farmFinds.length > 0 ? (farmVisibleCount / farmFinds.length) * 100 : 18}%` }} />
            </div>
            <div className="farm-reward-list">
              {farmFinds.slice(0, farmVisibleCount).map((winner, index) => (
                <div className="farm-reward-row" key={`${winner.id}-${index}`}>
                  <span className="farm-reward-index">#{index + 1}</span>
                  <ItemThumb imageKey={winner.image_key} name={winner.name} rarity={winner.rarity} size="sm" />
                  <span className="farm-reward-name">{winner.name}</span>
                  <strong className="farm-reward-value">
                    {winner.reward_type === "gold" ? <><span>+</span><GoldAmount amount={winner.value} /></> : winner.reward_type === "stars" ? `+${winner.value} звёзд` : "Premium"}
                  </strong>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <div className={`case-reel${reelsVisible ? " case-reel-open" : ""}`}>
            <div className="case-reel-inner">
              <div className="case-reel-row" style={{ gridTemplateColumns: `repeat(${ribbons.length}, minmax(0, 1fr))` }}>
                {ribbons.map((ribbon, index) => (
                  <CaseOpening
                    key={`${orientation}-${index}`}
                    orientation={orientation}
                    ribbon={ribbon}
                    winnerKey={finds[index]?.image_key ?? null}
                    phase={phase}
                    itemInfo={itemInfo}
                    onLanded={() => setLandedCount((current) => current + 1)}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {!isFarmCase && finds.length > 0 && phase === "idle" && (
          <div className="find-grid" style={{ gridTemplateColumns: `repeat(${finds.length}, minmax(0, 1fr))` }}>
            {finds.map((winner, index) => (
              <div
                className="find-card"
                role="status"
                key={`${winner.id}-${index}`}
                style={{
                  borderColor: RARITY_INFO[winner.rarity].color,
                  boxShadow: `0 0 0 1px ${RARITY_INFO[winner.rarity].color}33`,
                }}
              >
                <p className="find-label">{winner.autoSold ? "Продано автоматически" : "Вы получили"}</p>
                <ItemThumb imageKey={winner.image_key} name={winner.name} rarity={winner.rarity} size="sm" />
                <p className="find-value">{winner.name}</p>
                <span className="rarity-label" style={{ color: RARITY_INFO[winner.rarity].color }}>
                  {RARITY_INFO[winner.rarity].label}

                </span>
                {winner.reward_type === "gold" ? <GoldAmount amount={winner.value} /> : <span className="hint">{winner.reward_type === "stars" ? `${winner.value} звёзд` : "Telegram Premium"}</span>}
                {winner.id && (winner.reward_type === "gold" || (winner.reward_type === "stars" && caseView.key === "case31-blue")) && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small find-sell-button"
                    disabled={soldIds.includes(winner.id) || sellingId === winner.id}
                    onClick={() => handleSellFind(winner)}
                  >
                    {soldIds.includes(winner.id) ? "Продано" : "Продать"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="case-actions">
          <div className="case-picker" role="group" aria-label="Количество кейсов">
            {countOptions.map((option) => (
              <button
                key={option}
                type="button"
                className={`count-button${count === option ? " count-button-active" : ""}`}
                aria-pressed={count === option}
                onClick={() => setCount(option)}
                disabled={busy || blocked}
              >
                {CASE_COUNT_LABELS[option]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpen}
            disabled={busy || !canAfford || blocked}
          >
            {blocked ? "Аккаунт нейтрализован" : busy ? "Открываем..." : `Открыть за ${totalPrice}`}
          </button>
        </div>
        {!canAfford && <p className="hint">Не хватает голды на открытие.</p>}

        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}

        <section className="case-contents">
          <h3 className="section-title">Содержимое кейса</h3>
          <p className="hint">Редкость и шанс выпадения указаны на каждой награде.</p>
          <ul className="contents-grid">
            {caseView.items.map((item) => (
              <li
                key={item.imageKey}
                className="content-card"
                style={{ borderColor: RARITY_INFO[item.rarity].color }}
              >
                <div className="content-card-trigger content-card-static">
                  <ItemThumb imageKey={item.imageKey} name={item.name} rarity={item.rarity} size="sm" />
                  <span className="item-name">{item.name}</span>
                  <span className="rarity-label" style={{ color: RARITY_INFO[item.rarity].color }}>
                    {RARITY_INFO[item.rarity].label}
                  </span>
                  <span className="content-chance">{formatChance(item.chance)}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
