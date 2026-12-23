import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Plus, Trophy, Skull } from "lucide-react";
import { ItemThumb } from "../components/ItemThumb";
import { ItemPickerModal } from "../components/ItemPickerModal";
import { GoldAmount } from "../components/GoldAmount";
import { TARGET_TIERS } from "../lib/items";
import { ContractOutcome, GameState, previewContract, runContract } from "../lib/gameApi";
import { sounds } from "../lib/sound";

const MAX_SELECTED_ITEMS = 5;
const PREVIEW_DEBOUNCE_MS = 250;
const SPIN_DURATION_MS = 2600;
const SPIN_TURNS = 5;

type ContractScreenProps = {
  state: GameState;
  onUpdate: (state: GameState) => void;
};

export function ContractScreen({ state, onUpdate }: ContractScreenProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [goldAmount, setGoldAmount] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const [chance, setChance] = useState<number | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pickerMode, setPickerMode] = useState<"add" | "replace" | null>(null);
  const [hubMenuOpen, setHubMenuOpen] = useState(false);
  const [needleAngle, setNeedleAngle] = useState(0);
  const [outcome, setOutcome] = useState<ContractOutcome | null>(null);
  const [pendingState, setPendingState] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [customTargetDraft, setCustomTargetDraft] = useState("");

  const selectedId = selectedIds[0] ?? null;
  const neutralized = state.neutralized === true;
  const selectedItem = state.loot.find((item) => item.id === selectedId) ?? null;
  // Массив доп. предметов должен быть стабильным между рендерами, иначе эффект
  // предпросмотра срабатывает заново во время прокрутки и обнуляет шанс.
  const extraIds = useMemo(() => selectedIds.slice(1), [selectedIds]);
  const extrasValue = state.loot
    .filter((item) => extraIds.includes(item.id))
    .reduce((total, item) => total + item.value, 0);
  const inputTotal = selectedItem ? selectedItem.value + extrasValue + goldAmount : 0;
  const targetValid = target !== null && target > inputTotal;
  // Улучшение дороже 30-кратной вложенной суммы: сервер отклоняет такой контракт (шанс 0).
  const targetTooHigh = target !== null && selectedItem !== null && target > inputTotal * 30;
  const chanceUsable = chance !== null && chance > 0;

  useEffect(() => {
    const ownedIds = new Set(state.loot.map((item) => item.id));
    setSelectedIds((current) => {
      const next = current.filter((id) => ownedIds.has(id));
      return next.length === current.length ? current : next;
    });
    setGoldAmount((prev) => Math.min(prev, state.gold));
  }, [state]);

  useEffect(() => {
    if (submitting || !selectedId || target === null || !targetValid || targetTooHigh) {
      if (!submitting) {
        setChance(null);
        setPreviewError(null);
      }
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      previewContract({ itemId: selectedId, extraItemIds: extraIds, goldAmount, targetValue: target })
        .then((result) => {
          if (cancelled) return;
          setChance(result.chance);
          setPreviewError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setChance(null);
          setPreviewError(err instanceof Error ? err.message : "Не удалось рассчитать контракт.");
        });
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [submitting, selectedId, extraIds, goldAmount, target, targetValid, targetTooHigh]);

  const toggleItem = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((itemId) => itemId !== id);
      if (current.length >= MAX_SELECTED_ITEMS) return current;
      return [...current, id];
    });
  };

  const resetForm = () => {
    setSelectedIds([]);
    setGoldAmount(0);
    setTarget(null);
    setCustomTargetDraft("");
    setChance(null);
  };

  const makePrimary = (id: string) => {
    setSelectedIds((current) => [id, ...current.filter((itemId) => itemId !== id)].slice(0, MAX_SELECTED_ITEMS));
  };

  const addItem = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id) || current.length >= MAX_SELECTED_ITEMS) return current;
      return [...current, id];
    });
  };

  const pickerTitle =
    pickerMode === "replace"
      ? "Замените улучшаемый предмет"
      : selectedItem
        ? "Добавьте предметы к контракту"
        : "Выберите предмет для улучшения";

  const hub: ReactNode = selectedItem ? (
    <ItemThumb imageKey={selectedItem.image_key} name={selectedItem.name} rarity={selectedItem.rarity} size="sm" />
  ) : (
    <Plus size={40} strokeWidth={2.5} />
  );

  const handleSubmit = async () => {
    if (neutralized || !selectedId || target === null || !chanceUsable) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await runContract({ itemId: selectedId, extraItemIds: extraIds, goldAmount, targetValue: target });
      // Стрелка обязана остановиться там, где решил сервер: в зелёной зоне при победе,
      // вне её при проигрыше — иначе визуал расходится с результатом.
      const span = (result.outcome.chance / 100) * 360;
      const margin = 8;
      const finalOffset = result.outcome.won
        ? (Math.random() * 2 - 1) * Math.max(margin, span / 2 - margin)
        : span / 2 + margin + Math.random() * Math.max(1, 360 - span - 2 * margin);
      const base = Math.ceil(needleAngle / 360) * 360 + SPIN_TURNS * 360;
      setNeedleAngle(base + finalOffset);
      await wait(SPIN_DURATION_MS + 150);
      setPendingState(result.state);
      setOutcome(result.outcome);
      if (result.outcome.won) sounds.win();
      else sounds.lose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось выполнить контракт.");
    } finally {
      setSubmitting(false);
    }
  };

  const closeOutcome = () => {
    if (pendingState) onUpdate(pendingState);
    setPendingState(null);
    setOutcome(null);
    resetForm();
  };

  return (
    <section className="contract-screen">
      <div>
        <h1 className="page-title">Контракт</h1>
        <p className="page-subtitle">Улучшите предмет с риском его потерять</p>
      </div>

      <div className="contract-grid">
        <div className="panel">
          <h2 className="section-title">Выберите до {MAX_SELECTED_ITEMS} предметов</h2>
          <p className="hint">Первый выбранный предмет улучшается, остальные повышают шанс.</p>
          <ul className="item-grid">
            {state.loot.map((item) => {
              const selected = selectedIds.includes(item.id);
              const disabled = !selected && selectedIds.length >= MAX_SELECTED_ITEMS;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`item-card ${selected ? "item-card-active" : ""} ${disabled ? "item-card-disabled" : ""}`}
                    disabled={disabled}
                    onClick={() => toggleItem(item.id)}
                  >
                    <ItemThumb imageKey={item.image_key} name={item.name} rarity={item.rarity} />
                    <span className="item-name">{item.name}</span>
                    <GoldAmount amount={item.value} />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="hint">Выбрано: {selectedIds.length} из {MAX_SELECTED_ITEMS}</p>
          {state.loot.length === 0 && <p className="hint">Предметы для контракта появятся после открытия кейса.</p>}

          {selectedItem && (
            <>
              <h2 className="section-title">Добавить голду с баланса</h2>
              <div className="gold-control">
                <input
                  type="range"
                  min={0}
                  max={state.gold}
                  step={0.01}
                  value={goldAmount}
                  disabled={state.gold === 0}
                  onChange={(event) => setGoldAmount(Number(event.target.value))}
                  aria-label="Количество голды"
                />
                <span className="gold-value">
                  <GoldAmount amount={goldAmount} /> из {state.gold}
                </span>
              </div>

              <h2 className="section-title">Стоимость улучшения</h2>
              <p className="hint">Вложено: {inputTotal}. Выберите стоимость выше этой суммы.</p>
              <ul className="tier-list">
                {TARGET_TIERS.map((tier) => {
                  const tooLow = tier <= inputTotal;
                  return (
                    <li key={tier}>
                      <button
                        type="button"
                        className={`tier ${target === tier ? "tier-active" : ""}`}
                        disabled={tooLow || target === tier}
                        onClick={() => {
                          setTarget(tier);
                          setCustomTargetDraft("");
                        }}
                      >
                        <GoldAmount amount={tier} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="custom-target">
                <label htmlFor="custom-target-input">Своя сумма</label>
                <input
                  id="custom-target-input"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder={`Выше ${inputTotal}`}
                  value={customTargetDraft}
                  onChange={(event) => {
                    setCustomTargetDraft(event.target.value);
                    const parsed = Number(event.target.value);
                    setTarget(event.target.value !== "" && Number.isFinite(parsed) && parsed > 0 ? parsed : null);
                  }}
                  aria-label="Своя стоимость улучшения"
                />
              </div>
            </>
          )}
        </div>

        <aside className="panel summary-card">
          <h2 className="section-title">Итог</h2>
          <ContractWheel
            chance={chance ?? 0}
            spinning={submitting}
            spinAngle={needleAngle}
            hub={hub}
            hubLabel={selectedItem ? selectedItem.name : state.loot.length > 0 ? "Выбрать предмет" : "Нет предметов"}
            onHubClick={() => {
              if (state.loot.length === 0) return;
              if (selectedItem) setHubMenuOpen((open) => !open);
              else setPickerMode("add");
            }}
            itemLabel={
              <>
                {selectedItem && <p className="contract-wheel-item">{selectedItem.name}</p>}
                <p className="contract-wheel-label">
                  {targetTooHigh
                    ? "Шанс 0%: слишком большое улучшение (максимум в 30 раз)"
                    : chance !== null ? `Шанс успеха ${chance}%` : selectedItem ? "Выберите цель" : state.loot.length > 0 ? "Нажмите «+», чтобы выбрать предмет" : "Нет предметов для выбора"}
                </p>
              </>
            }
          />
          {hubMenuOpen && selectedItem && !submitting && (
            <div className="contract-hub-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="btn btn-secondary btn-small"
                disabled={selectedIds.length >= MAX_SELECTED_ITEMS}
                onClick={() => {
                  setHubMenuOpen(false);
                  setPickerMode("add");
                }}
              >
                Добавить предметы
              </button>
              <button
                type="button"
                role="menuitem"
                className="btn btn-secondary btn-small"
                onClick={() => {
                  setHubMenuOpen(false);
                  setPickerMode("replace");
                }}
              >
                Заменить предмет
              </button>
            </div>
          )}
          <div className="summary-row">
            <span>Вложено</span>
            <strong>{selectedItem ? inputTotal : "—"}</strong>
          </div>
          <div className="summary-row">
            <span>Новая стоимость</span>
            <strong>{targetValid && target !== null ? target : "—"}</strong>
          </div>
          <p className="hint">Выберите стоимость улучшения выше вложенной суммы — иначе контракт не запустить.</p>
          {previewError && <p className="error-text">{previewError}</p>}
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={neutralized || !selectedItem || !targetValid || targetTooHigh || !chanceUsable || submitting}
            onClick={handleSubmit}
          >
            {neutralized ? "Аккаунт нейтрализован" : "Запустить контракт"}
          </button>
        </aside>
      </div>

      {pickerMode && (
        <ItemPickerModal
          items={state.loot}
          selectedIds={new Set(selectedIds)}
          onToggle={(id) => (pickerMode === "replace" ? makePrimary(id) : toggleItem(id))}
          onDone={() => setPickerMode(null)}
          title={pickerTitle}
          hint={
            pickerMode === "replace"
              ? "Выбранный предмет станет улучшаемым, остальные — дополнениями."
              : "Первый выбранный предмет улучшается, остальные повышают шанс."
          }
          totalLabel="Стоимость выбранных"
          lockBelow={0}
        />
      )}

      {outcome && (
        <div className="contract-result-overlay" role="dialog" aria-modal="true">
          <div className={`contract-result-modal ${outcome.won ? "contract-result-won" : "contract-result-lost"}`}>
            <div className="contract-result-icon" aria-hidden="true">
              {outcome.won ? <Trophy size={44} strokeWidth={1.8} /> : <Skull size={44} strokeWidth={1.8} />}
            </div>
            <h2 className="contract-result-title">
              {outcome.won ? "Контракт выполнен!" : outcome.rescueReward > 0 ? "Спасение от проигрыша" : "Контракт провален"}
            </h2>
            <p className="contract-result-text">
              {outcome.won
                ? `Предмет улучшен до стоимости ${outcome.target} и теперь называется «${outcome.target} голды».`
                : outcome.rescueReward > 0
                  ? "Контракт провален, но часть стоимости предмета удалось спасти."
                  : "Предмет и вложенная голда утеряны. Попробуйте еще раз!"}
            </p>
            {!outcome.won && outcome.rescueReward > 0 && (
              <div className="contract-rescue-reward">
                <strong>Спасено</strong>
                <GoldAmount amount={outcome.rescueReward} />
              </div>
            )}
            <div className="contract-result-chance">
              Шанс был {outcome.chance}%
            </div>
            <button type="button" className="btn btn-primary btn-block" onClick={closeOutcome}>
              Продолжить
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

type ContractWheelProps = {
  chance: number;
  spinning: boolean;
  spinAngle: number;
  hub: ReactNode;
  hubLabel: string;
  onHubClick: () => void;
  itemLabel: ReactNode;
};

function ContractWheel({ chance, spinning, spinAngle, hub, hubLabel, onHubClick, itemLabel }: ContractWheelProps) {
  const zoneSpan = (chance / 100) * 360;
  const zoneStart = 180 - zoneSpan / 2;
  const zoneEnd = 180 + zoneSpan / 2;

  return (
    <div className="contract-wheel-panel">
      <div className="contract-wheel-wrap">
        <div
          className={`contract-wheel-needle${spinning ? " contract-wheel-needle-spinning" : ""}`}
          style={{ transform: `rotate(${spinAngle}deg)` }}
          aria-hidden="true"
        />
        <div className="contract-wheel" aria-hidden="true">
          <div
            className="contract-wheel-winzone"
            style={{
              background: chance > 0
                ? `conic-gradient(var(--neutral-700) 0deg ${zoneStart}deg, var(--success-400) ${zoneStart}deg ${zoneEnd}deg, var(--neutral-700) ${zoneEnd}deg 360deg)`
                : "var(--neutral-700)",
            }}
          />
        </div>
        <button
          type="button"
          className="contract-wheel-hub"
          onClick={onHubClick}
          disabled={spinning}
          aria-label={hubLabel}
        >
          {hub}
        </button>
      </div>
      {itemLabel}
    </div>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
