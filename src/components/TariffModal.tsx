import { useEffect, useState } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { cancelTariff, GameState, TariffInfo, buyTariff } from "../lib/gameApi";
import { GoldAmount } from "./GoldAmount";

type TariffModalProps = {
  state: GameState;
  onClose: () => void;
  onUpdate: (state: GameState) => void;
};

type TariffDetails = {
  image: string;
  perks: string[];
};

const TARIFF_DETAILS: Record<string, TariffDetails> = {
  plus_silver: {
    image: "/5E0A2475-EC53-4EE5-91FA-B38E148D5C52.png",
    perks: [
      "2 бесплатных кейса ежедневно",
      "5% бонус к выводу",
      "2% кешбэк с каждого кейса",
      "Уникальный статус PLUS",
      "Цветной ник",
    ],
  },
  plus_gold: {
    image: "/CB810F22-3182-45B2-92A5-86FD031EBAD7.png",
    perks: [
      "4 бесплатных кейса ежедневно",
      "7% бонус к выводу",
      "5% кешбэк с каждого кейса",
      "5% бонус к пополнению",
      "Уникальный статус PREMIUM",
      "Переливающийся ник",
      "Рамка профиля",
    ],
  },
  plus_platinum: {
    image: "/CAE1AB07-AF0F-4FF4-A9F9-A65BADF0053E.png",
    perks: [
      "6 бесплатных кейсов ежедневно",
      "10% бонус к выводу",
      "7% кешбэк с каждого кейса",
      "10% бонус к пополнению",
      "Уникальный статус MAX",
      "Переливающийся ник с эффектами",
      "Уникальная рамка MAX",
      "Ежедневный бонус голды",
      "Доступ к эксклюзивным кейсам",
    ],
  },
};

const TARIFF_ORDER = ["plus_silver", "plus_gold", "plus_platinum"];
const TARIFF_ICONS: Record<string, string> = {
  plus_silver: "/profile-emojis/star.png",
  plus_gold: "/profile-emojis/diamond.png",
  plus_platinum: "/profile-emojis/crown.png",
};
const TARIFF_LABELS: Record<string, string> = {
  plus_silver: "Plus",
  plus_gold: "Premium",
  plus_platinum: "Max",
};

function formatUntil(iso: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

function getActiveTier(state: GameState) {
  if (!state.subscriptionTier || !state.subscriptionUntil) return null;
  if (new Date(state.subscriptionUntil).getTime() <= Date.now()) return null;
  return state.subscriptionTier;
}

function getTariffName(tariff: TariffInfo) {
  return TARIFF_LABELS[tariff.key] ?? tariff.name.replace("GGZOMBIX ", "");
}

export function TariffModal({ state, onClose, onUpdate }: TariffModalProps) {
  const [selectedTariff, setSelectedTariff] = useState<TariffInfo | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeTier = getActiveTier(state);
  const activeIndex = activeTier ? TARIFF_ORDER.indexOf(activeTier) : -1;
  const activeBasePrice = activeIndex >= 0 ? state.tariffs[activeIndex]?.price ?? 0 : 0;
  const availableTariffs = state.tariffs.filter((tariff) => {
    const tariffIndex = TARIFF_ORDER.indexOf(tariff.key);
    return tariffIndex > activeIndex;
  });
  const activeUntil = formatUntil(state.subscriptionUntil);
  const selectedDetails = selectedTariff ? TARIFF_DETAILS[selectedTariff.key] : null;
  const selectedPrice = selectedTariff ? selectedTariff.price - activeBasePrice : 0;

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Backspace") return;
      if (buying || cancelling) return;
      if (selectedTariff) {
        setSelectedTariff(null);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [buying, cancelling, onClose, selectedTariff]);

  const handleBuy = async () => {
    if (!selectedTariff || buying || cancelling) return;
    setBuying(selectedTariff.key);
    setError(null);
    setSuccess(null);
    try {
      const nextState = await buyTariff(selectedTariff.key);
      onUpdate(nextState);
      setSelectedTariff(null);
      setSuccess(`Тариф ${getTariffName(selectedTariff)} активирован на 30 дней.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось активировать тариф.");
    } finally {
      setBuying(null);
    }
  };

  const handleCancel = async () => {
    if (cancelling || buying) return;
    if (!window.confirm("Отменить активную подписку без возврата голды?")) return;
    setCancelling(true);
    setError(null);
    setSuccess(null);
    try {
      const nextState = await cancelTariff();
      onUpdate(nextState);
      setSuccess("Подписка отменена.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отменить подписку.");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !buying && !cancelling && onClose()}>
      <div
        className="modal tariff-modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tariff-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="plus-close-btn"
          aria-label="Закрыть"
          onClick={() => !buying && !cancelling && onClose()}
        >
          <X size={20} />
        </button>

        <div className="plus-header">
          <div className="plus-star-circle">
            <Check size={30} />
          </div>
          <h2 id="tariff-modal-title" className="plus-title">Повысить тариф</h2>
        </div>
        <p className="tariff-subtitle">Нажмите на тариф, чтобы посмотреть его привилегии.</p>

        {activeTier && activeUntil && (
          <p className="tariff-active-note" role="status">
            Активен тариф {getTariffName(state.tariffs[activeIndex])} до {activeUntil}.
          </p>
        )}

        {selectedTariff && selectedDetails ? (
          <div className="tariff-detail-panel" role="dialog" aria-label={`Привилегии тарифа ${getTariffName(selectedTariff)}`}>
            <button
              type="button"
              className="tariff-back-btn"
              onClick={() => !buying && setSelectedTariff(null)}
              disabled={buying !== null}
            >
              <ArrowLeft size={16} />
              Все тарифы
            </button>
            <img className="tariff-detail-image" src={selectedDetails.image} alt={selectedTariff.name} />
            <h3 className="tariff-detail-title">Привилегии {getTariffName(selectedTariff)}</h3>
            <ul className="tariff-perks-list">
              {selectedDetails.perks.map((perk) => <li key={perk}>{perk}</li>)}
            </ul>
            <button
              type="button"
              className="btn btn-primary btn-block tariff-buy-btn"
              onClick={handleBuy}
              disabled={buying !== null || cancelling || state.gold < selectedPrice}
            >
              {buying ? "Активируем..." : <>Купить за <GoldAmount amount={selectedPrice} /></>}
            </button>
            {state.gold < selectedPrice && <p className="hint plus-gold-warn">Недостаточно голды на балансе.</p>}
          </div>
        ) : activeTier === "plus_platinum" ? (
          <div className="tariff-cancel-panel">
            <p>У вас максимальный тариф. Новых уровней для повышения нет.</p>
            <button
              type="button"
              className="btn btn-secondary btn-block tariff-cancel-btn"
              onClick={handleCancel}
              disabled={cancelling || buying !== null}
            >
              {cancelling ? "Отменяем..." : "Отменить подписку"}
            </button>
          </div>
        ) : (
          <div className="tariff-option-list">
            {availableTariffs.map((tariff) => {
              const details = TARIFF_DETAILS[tariff.key];
              if (!details) return null;
              return (
                <button
                  key={tariff.key}
                  type="button"
                  className="tariff-option-card"
                  disabled={buying !== null || cancelling}
                  onClick={() => {
                    setError(null);
                    setSuccess(null);
                    setSelectedTariff(tariff);
                  }}
                >
                  <img className="tariff-option-icon" src={TARIFF_ICONS[tariff.key]} alt="" />
                  <span>{getTariffName(tariff)}</span>
                </button>
              );
            })}
          </div>
        )}

        {success && <p className="promo-success" role="status">{success}</p>}
        {error && <p className="error-text" role="alert">{error}</p>}
      </div>
    </div>
  );
}
