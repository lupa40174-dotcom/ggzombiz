import { FormEvent, useEffect, useMemo, useState } from "react";
import { GoldAmount } from "./GoldAmount";
import { ItemPickerModal } from "./ItemPickerModal";
import { createDealTicket, DealCurrency, GameState, LootItem } from "../lib/gameApi";
import { MIN_WITHDRAW } from "../lib/items";
import { formatRub, goldToRub } from "../lib/currency";

type WithdrawModalProps = {
  items: LootItem[];
  stars: number;
  currency: DealCurrency;
  onClose: () => void;
  onUpdate: (state: GameState) => void;
};

export function WithdrawModal({ items, stars, currency, onClose, onUpdate }: WithdrawModalProps) {
  const isRub = currency === "rub";
  const isStars = currency === "stars";
  const withdrawableItems = useMemo(() => items.filter((item) => item.reward_type === "gold"), [items]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [starAmount, setStarAmount] = useState("");
  const [nickname, setNickname] = useState("");
  const [location, setLocation] = useState("");
  const [telegram, setTelegram] = useState("");
  const [phone, setPhone] = useState("");
  const [bank, setBank] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedItems = withdrawableItems.filter((item) => selectedIds.has(item.id));
  const selectedTotal = selectedItems.reduce((total, item) => total + item.value, 0);
  const parsedStars = Number(starAmount);
  const isStarsAmountValid = Number.isInteger(parsedStars) && parsedStars > 0 && parsedStars <= stars && (parsedStars >= 50 || parsedStars === 15 || parsedStars === 25);
  const canSubmit = !submitting && (isStars ? isStarsAmountValid : selectedTotal >= MIN_WITHDRAW);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting && !pickerOpen) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, pickerOpen, submitting]);

  const toggleItem = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isStars) {
      if (!isStarsAmountValid || !telegram.trim()) {
        setError(parsedStars < 50 && parsedStars !== 15 && parsedStars !== 25
          ? "При выводе меньше 50 звёзд доступны только суммы 15 и 25 звёзд."
          : "Укажите количество звёзд и Telegram.");
        return;
      }
    } else {
      if (selectedItems.length === 0 || selectedTotal < MIN_WITHDRAW) {
        setError(`Выберите обычные предметы минимум на ${MIN_WITHDRAW} голды.`);
        return;
      }
      const requiredFilled = isRub ? phone.trim() && bank.trim() : nickname.trim() && location.trim() && telegram.trim();
      if (!requiredFilled) {
        setError("Заполните все поля.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const state = isStars
        ? await createDealTicket({ kind: "withdraw", currency: "stars", telegram, amount: parsedStars })
        : isRub
          ? await createDealTicket({ kind: "withdraw", currency: "rub", phone, bank, itemIds: selectedItems.map((item) => item.id) })
          : await createDealTicket({ kind: "withdraw", currency: "gold", nickname, location, telegram, itemIds: selectedItems.map((item) => item.id) });
      onUpdate(state);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось создать тикет.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="modal-overlay" onClick={() => !submitting && onClose()}>
        <div className="modal modal-wide panel" role="dialog" aria-modal="true" aria-labelledby="withdraw-modal-title" onClick={(event) => event.stopPropagation()}>
          <h2 id="withdraw-modal-title" className="section-title">{isStars ? "Вывод звёзд" : isRub ? "Вывод через СБП" : "Вывод за голду"}</h2>
          <p className="hint">{isStars ? "Звёзды списываются с отдельного баланса после создания тикета." : "Выберите только обычные предметы: звёзды и Premium выводятся отдельно."}</p>

          {isStars ? (
            <form className="modal-form" onSubmit={handleSubmit}>
              <p className="deal-total">Доступно: <strong>{stars} звёзд</strong></p>
              <label className="field"><span>Количество звёзд</span><input type="number" min="1" max={stars} step="1" value={starAmount} onChange={(event) => setStarAmount(event.target.value)} /></label>
              <p className="hint">Если выводите меньше 50 звёзд — доступна только сумма 15 или 25 звёзд.</p>
              <label className="field"><span>Юз в телеграм</span><input value={telegram} maxLength={64} onChange={(event) => setTelegram(event.target.value)} /></label>
              {error && <p className="error-text" role="alert">{error}</p>}
              <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>Отмена</button><button type="submit" className="btn btn-primary" disabled={!canSubmit}>{submitting ? "Создаем..." : "Создать тикет"}</button></div>
            </form>
          ) : (
            <>
              {isRub && <p className="deal-total">К выводу: <strong>{formatRub(goldToRub(selectedTotal))}</strong><span className="hint"> Курс: 2.5 голды = 1 ₽</span></p>}
              <button type="button" className="withdraw-picker-row" onClick={() => setPickerOpen(true)} disabled={submitting || withdrawableItems.length === 0}>
                <span className="withdraw-picker-label">Предметы на вывод</span><span className="hint">{withdrawableItems.length === 0 ? "Подходящих предметов нет" : selectedItems.length > 0 ? `${selectedItems.length} шт.` : "Не выбрано"}</span><GoldAmount amount={selectedTotal} />
              </button>
              <form className="modal-form" onSubmit={handleSubmit}>
                {isRub ? <><label className="field"><span>Номер телефона</span><input value={phone} maxLength={20} onChange={(event) => setPhone(event.target.value)} /></label><label className="field"><span>Банк</span><input value={bank} maxLength={64} onChange={(event) => setBank(event.target.value)} /></label></> : <><label className="field"><span>Ник в игре</span><input value={nickname} maxLength={32} onChange={(event) => setNickname(event.target.value)} /></label><label className="field"><span>Локация</span><input value={location} maxLength={64} onChange={(event) => setLocation(event.target.value)} /></label><label className="field"><span>Юз в телеграм</span><input value={telegram} maxLength={64} onChange={(event) => setTelegram(event.target.value)} /></label></>}
                {error && <p className="error-text" role="alert">{error}</p>}
                <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>Отмена</button><button type="submit" className="btn btn-primary" disabled={!canSubmit}>{submitting ? "Создаем..." : "Создать тикет"}</button></div>
              </form>
            </>
          )}
        </div>
      </div>
      {pickerOpen && <ItemPickerModal items={withdrawableItems} selectedIds={selectedIds} onToggle={toggleItem} onDone={() => setPickerOpen(false)} />}
    </>
  );
}
