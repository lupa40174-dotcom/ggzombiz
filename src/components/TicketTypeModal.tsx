import { useEffect, useState } from "react";
import type { DealCurrency, DealKind } from "../lib/gameApi";

export type DealFlow = { kind: DealKind; currency: DealCurrency };

type TicketTypeModalProps = {
  onPick: (flow: DealFlow) => void;
  onClose: () => void;
};

type TicketOption = { flow: DealFlow; image: string; title: string; description: string };

const RUB_IMAGE = "/rewards/inventory/IMG_5636.jpeg";
const STARS_IMAGE = "/rewards/inventory/IMG_5637.jpeg";
const GOLD_IMAGE = "/rewards/inventory/IMG_5638.jpeg";

const WITHDRAW_OPTIONS: TicketOption[] = [
  { flow: { kind: "withdraw", currency: "rub" }, image: RUB_IMAGE, title: "Вывод СБП", description: "Вывод предметов на карту через СБП" },
  { flow: { kind: "withdraw", currency: "gold" }, image: GOLD_IMAGE, title: "Вывод голдой", description: "Вывод обычных предметов за голду" },
  { flow: { kind: "withdraw", currency: "stars" }, image: STARS_IMAGE, title: "Вывод звёзд", description: "Вывод звёзд с отдельного баланса" },
];

const DEPOSIT_OPTIONS: TicketOption[] = [
  { flow: { kind: "deposit", currency: "rub" }, image: RUB_IMAGE, title: "Пополнить СБП", description: "Пополнение голды через СБП" },
  { flow: { kind: "deposit", currency: "gold" }, image: GOLD_IMAGE, title: "Пополнить голдой", description: "Пополнение голды переводом" },
];

export function TicketTypeModal({ onPick, onClose }: TicketTypeModalProps) {
  const [screen, setScreen] = useState<"root" | "withdraw" | "deposit">("root");

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const options = screen === "withdraw" ? WITHDRAW_OPTIONS : screen === "deposit" ? DEPOSIT_OPTIONS : [];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide panel" role="dialog" aria-modal="true" aria-labelledby="ticket-type-title" onClick={(event) => event.stopPropagation()}>
        <h2 id="ticket-type-title" className="section-title">
          {screen === "root" ? "Создать тикет" : screen === "withdraw" ? "Вывод" : "Пополнение"}
        </h2>
        <p className="hint">{screen === "root" ? "Выберите тип тикета" : "Выберите способ"}</p>
        {screen === "root" ? (
          <div className="ticket-type-grid">
            <button type="button" className="ticket-type-card" onClick={() => setScreen("withdraw")}>
              <span className="ticket-type-emoji" aria-hidden="true">📤</span>
              <span className="ticket-type-title">Вывод</span>
              <span className="hint">Получить средства или награды</span>
            </button>
            <button type="button" className="ticket-type-card" onClick={() => setScreen("deposit")}>
              <span className="ticket-type-emoji" aria-hidden="true">📥</span>
              <span className="ticket-type-title">Пополнение</span>
              <span className="hint">Пополнить баланс</span>
            </button>
          </div>
        ) : (
          <>
            <div className="ticket-type-grid">
              {options.map((option) => (
                <button key={`${option.flow.kind}-${option.flow.currency}`} type="button" className="ticket-type-card" onClick={() => onPick(option.flow)}>
                  <span className="ticket-method-image-wrap">
                    <img className="ticket-method-image" src={option.image} alt="" />
                  </span>
                  <span className="ticket-type-title">{option.title}</span>
                  <span className="hint">{option.description}</span>
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setScreen("root")}>Назад</button>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Закрыть</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
