import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { Camera, Star, Trash2, UserRound } from "lucide-react";
import { DealTicket, GameState, NicknameColor, NicknameEmoji, ProfileFrame, redeemPromoCode, updateProfile } from "../lib/gameApi";
import { formatTicketDetails, KIND_LABELS, STATUS_LABELS } from "../lib/dealLabels";
import { AdminTickets } from "../admin/AdminTickets";
import { AdminAuthError, fetchMaintenanceState, setMaintenanceMode } from "../lib/adminApi";
import { DealTicketModal } from "../components/DealTicketModal";
import { GoldAmount } from "../components/GoldAmount";
import { PlusModal } from "../components/PlusModal";
import { TariffModal } from "../components/TariffModal";
import { TicketAmount } from "../components/TicketAmount";
import { DealFlow, TicketTypeModal } from "../components/TicketTypeModal";
import { WithdrawModal } from "../components/WithdrawModal";
import { RANK_META } from "../lib/ranks";
import { RankRewardsModal } from "../components/RankRewardsModal";

type ProfileScreenProps = {
  state: GameState;
  onUpdate: (state: GameState) => void;
  adminToken: string | null;
  onAdminAuthLost: () => void;
};

type ProfileFrameOption = {
  key: ProfileFrame;
  name: string;
  rankName: string;
  rankIndex: number;
  image: string;
};

const PROFILE_FRAME_OPTIONS: ProfileFrameOption[] = [
  { key: "bronze", name: "Бронзовая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/0437207E-06EB-4524-872C-468E871FF243.png" },
  { key: "silver", name: "Серебряная рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/5D554142-6192-4F37-A9E7-5DA7267C8775.png" },
  { key: "gold", name: "Золотая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/6151E5DE-168C-482A-A3CA-5A6083C00BE5.png" },
  { key: "elite_gold", name: "Элитно золотая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/118E2BA8-5B32-4F55-A364-6AC73E8D2613.png" },
  { key: "diamond", name: "Алмазная рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/E1B44D33-BFE0-4C06-8903-6E232F32AED3 copy.png" },
  { key: "platinum", name: "Платиновая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/B1983553-42E9-4DC7-976D-5987AC93C291.png" },
  { key: "titanium", name: "Титановая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/DEF35B67-A42A-48F8-8423-B48D9BD6F499.png" },
  { key: "ruby", name: "Рубиновая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/4C61547F-B9CD-411C-84C1-46B03E525CD4.png" },
  { key: "malachite", name: "Малахитовая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/4ED52057-F81E-426A-8BB4-4FC3604DDFED.png" },
  { key: "galactic", name: "Галактическая рамка", rankName: "Доступна сразу", rankIndex: 0, image: "/06C784B3-29EE-4A28-8E76-E82FB44FA70C.svg" },
];

const NICKNAME_EMOJI_OPTIONS: { key: NicknameEmoji; name: string; image: string; minTier: number }[] = [
  { key: "star", name: "Звезда", image: "/profile-emojis/star.png", minTier: 1 },
  { key: "crown", name: "Корона", image: "/profile-emojis/crown.png", minTier: 3 },
  { key: "cat", name: "Кот", image: "/profile-emojis/cat.png", minTier: 0 },
  { key: "duck", name: "Утка", image: "/profile-emojis/duck.png", minTier: 0 },
  { key: "diamond", name: "Алмаз", image: "/profile-emojis/diamond.png", minTier: 2 },
];

const NICKNAME_COLOR_OPTIONS: { key: NicknameColor; name: string; minTier: number }[] = [
  { key: "green", name: "Зеленый", minTier: 1 },
  { key: "yellow", name: "Желтый", minTier: 1 },
  { key: "blue", name: "Синий", minTier: 1 },
  { key: "red", name: "Красный", minTier: 1 },
  { key: "purple", name: "Фиолетовый", minTier: 1 },
  { key: "gray", name: "Серый", minTier: 1 },
  { key: "rainbow", name: "Радужный", minTier: 2 },
  { key: "fire", name: "Горящий", minTier: 3 },
  { key: "cosmic", name: "Космический", minTier: 3 },
  { key: "frost", name: "Морозный", minTier: 3 },
  { key: "toxic", name: "Токсичный", minTier: 3 },
  { key: "void", name: "Пустотный", minTier: 3 },
  { key: "blood", name: "Кровавый", minTier: 3 },
  { key: "gold", name: "Золотой", minTier: 3 },
  { key: "neon", name: "Неоновый", minTier: 3 },
  { key: "shadow", name: "Теневой", minTier: 3 },
  { key: "electric", name: "Электрический", minTier: 3 },
  { key: "crystal", name: "Кристальный", minTier: 3 },
  { key: "ghost", name: "Призрачный", minTier: 3 },
  { key: "sand", name: "Песчаный", minTier: 3 },
  { key: "rose", name: "Розовый", minTier: 3 },
  { key: "emerald", name: "Изумрудный", minTier: 3 },
  { key: "aurora", name: "Аврора", minTier: 3 },
];

// Returns 0 (no subscription), 1 (PLUS), 2 (PREMIUM) or 3 (MAX) for an active subscription.
function activeTierLevel(state: GameState): number {
  if (!state.subscriptionTier || !state.subscriptionUntil) return 0;
  if (new Date(state.subscriptionUntil).getTime() <= Date.now()) return 0;
  if (state.subscriptionTier === "plus_platinum") return 3;
  if (state.subscriptionTier === "plus_gold") return 2;
  if (state.subscriptionTier === "plus_silver") return 1;
  return 0;
}

const MAX_PROFILE_IMAGE_SIZE = 512 * 1024;

function readImageData(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Не удалось прочитать изображение."));
    };
    reader.onerror = () => reject(new Error("Не удалось прочитать изображение."));
    reader.readAsDataURL(file);
  });
}

function TicketRow({ ticket }: { ticket: DealTicket }) {
  const status = STATUS_LABELS[ticket.status];
  return (
    <li className="list-row">
      <div>
        <p className="list-title">
          Тикет №{ticket.number} · {KIND_LABELS[ticket.kind]}
          {ticket.is_premium && <span className="badge badge-premium">Премиум</span>}
        </p>
        <p className="hint">{formatTicketDetails(ticket)}</p>
        <TicketAmount ticket={ticket} />
      </div>
      <span className={`badge ${status.className}`}>{status.text}</span>
    </li>
  );
}

function MaintenanceToggle({ accessToken, onAuthLost }: { accessToken: string; onAuthLost: () => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMaintenanceState(accessToken)
      .then(setEnabled)
      .catch((err: unknown) => {
        if (err instanceof AdminAuthError) onAuthLost();
        else setError(err instanceof Error ? err.message : "Не удалось узнать состояние.");
      });
  }, [accessToken, onAuthLost]);

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      setEnabled(await setMaintenanceMode(accessToken, !(enabled ?? false)));
    } catch (err) {
      if (err instanceof AdminAuthError) {
        onAuthLost();
        return;
      }
      setError(err instanceof Error ? err.message : "Не удалось изменить режим.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="maintenance-toggle">
      <button
        type="button"
        className={`btn btn-block ${enabled ? "btn-danger" : "btn-primary"}`}
        disabled={busy || enabled === null}
        onClick={toggle}
      >
        {busy ? "Применяем..." : enabled ? "Прекратить тех перерыв" : "Начать перерыв"}
      </button>
      {enabled && <p className="hint" role="status">Сайт закрыт для игроков: показывается окно тех перерыва.</p>}
      {error && <p className="error-text" role="alert">{error}</p>}
    </div>
  );
}

export function ProfileScreen({ state, onUpdate, adminToken, onAdminAuthLost }: ProfileScreenProps) {
  const [chooserOpen, setChooserOpen] = useState(false);
  const [dealFlow, setDealFlow] = useState<DealFlow | null>(null);
  const [showRanks, setShowRanks] = useState(false);
  const [showPlus, setShowPlus] = useState(false);
  const [showTariffs, setShowTariffs] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoSuccess, setPromoSuccess] = useState(false);
  const [promoSubmitting, setPromoSubmitting] = useState(false);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [draftFrame, setDraftFrame] = useState<ProfileFrame | null>(state.profileFrame);
  const [draftNicknameEmoji, setDraftNicknameEmoji] = useState<NicknameEmoji | null>(state.nicknameEmoji);
  const [draftNicknameColor, setDraftNicknameColor] = useState<NicknameColor | null>(state.nicknameColor);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [transactionTab, setTransactionTab] = useState<"active" | "completed">("active");
  const tierLevel = activeTierLevel(state);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const saveProfile = async (avatarData: string | null, frame: ProfileFrame | null, nicknameEmoji: NicknameEmoji | null, nicknameColor: NicknameColor | null) => {
    setProfileSaving(true);
    setProfileError(null);
    try {
      const nextState = await updateProfile(avatarData, frame, nicknameEmoji, nicknameColor);
      onUpdate(nextState);
      setDraftFrame(nextState.profileFrame);
      setDraftNicknameEmoji(nextState.nicknameEmoji);
      setDraftNicknameColor(nextState.nicknameColor);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Не удалось сохранить профиль.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.match(/^image\/(jpeg|png|webp)$/) || file.size > MAX_PROFILE_IMAGE_SIZE) {
      setProfileError("Выберите JPG, PNG или WEBP размером до 512 КБ.");
      return;
    }
    try {
      const avatarData = await readImageData(file);
      await saveProfile(avatarData, draftFrame, draftNicknameEmoji, draftNicknameColor);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Не удалось загрузить фотографию.");
    }
  };

  const selectFrame = (frame: ProfileFrame) => {
    if (profileSaving) return;
    setDraftFrame(frame);
    void saveProfile(state.avatarData, frame, draftNicknameEmoji, draftNicknameColor);
  };

  const selectNicknameEmoji = (nicknameEmoji: NicknameEmoji | null) => {
    if (profileSaving) return;
    setDraftNicknameEmoji(nicknameEmoji);
    void saveProfile(state.avatarData, draftFrame, nicknameEmoji, draftNicknameColor);
  };

  const selectNicknameColor = (nicknameColor: NicknameColor | null) => {
    if (profileSaving) return;
    setDraftNicknameColor(nicknameColor);
    void saveProfile(state.avatarData, draftFrame, draftNicknameEmoji, nicknameColor);
  };

  const handlePromoSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = promoCode.trim();
    if (!code || promoSubmitting) return;

    setPromoSubmitting(true);
    setPromoError(null);
    setPromoSuccess(false);
    try {
      const nextState = await redeemPromoCode(code);
      onUpdate(nextState);
      setPromoCode("");
      setPromoSuccess(true);
    } catch (error) {
      setPromoError(error instanceof Error ? error.message : "Не удалось активировать промокод.");
    } finally {
      setPromoSubmitting(false);
    }
  };

  return (
    <section className="profile-screen">
      <div className="profile-head-row">
        <div>
          <h1 className="page-title">Профиль</h1>
          <p className="page-subtitle">Баланс, статистика и история сделок</p>
          {adminToken && (
            <div className="admin-banner">
              <span className="badge badge-success">Администратор</span>
              <button type="button" className="btn btn-secondary" onClick={onAdminAuthLost}>
                Выйти из админки
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          className="plus-star-btn"
          aria-label="GGZOMBIX PLUS"
          title="GGZOMBIX PLUS"
          onClick={() => setShowPlus(true)}
        >
          <Star size={24} fill="currentColor" />
        </button>
      </div>

      <button
        type="button"
        className="tariff-upgrade-image-btn"
        aria-label="Повысить тариф"
        title="Повысить тариф"
        onClick={() => setShowTariffs(true)}
      >
        <img src="/IMG_5959 copy.jpeg" alt="Повысить тариф" />
      </button>

      <div className="panel rank-panel">
        <div className="rank-header">
          <div className="profile-identity">
            <div className="profile-avatar-column">
              <button
                type="button"
                className="profile-avatar-button"
                onClick={() => avatarInputRef.current?.click()}
                aria-label="Добавить фотографию профиля"
                disabled={profileSaving}
              >
                {state.avatarData ? (
                  <img src={state.avatarData} alt="" className="profile-avatar-image" />
                ) : (
                  <UserRound size={34} aria-hidden="true" />
                )}
                <span className="profile-avatar-camera" aria-hidden="true">
                  <Camera size={14} />
                </span>
                {state.profileFrame && (
                  <img
                    src={PROFILE_FRAME_OPTIONS.find((frame) => frame.key === state.profileFrame)?.image}
                    alt=""
                    className="profile-avatar-frame"
                  />
                )}
              </button>
              <input
                ref={avatarInputRef}
                className="visually-hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
              />
              <button
                type="button"
                className="profile-edit-button"
                onClick={() => {
                  setProfileEditorOpen((open) => !open);
                  setProfileError(null);
                }}
              >
                Изменить
              </button>
            </div>
            <div className="profile-identity-copy">
              <span
                className={`rank-nickname${state.nicknameColor ? ` nickname-color-${state.nicknameColor}${tierLevel >= 2 ? " nickname-color-shimmer" : ""}${tierLevel >= 3 ? " nickname-color-glow" : ""}` : ""}`}
                data-nickname={state.nickname ?? "Игрок"}
              >
                {state.nickname ?? "Игрок"}
                {state.neutralized ? (
                  <img
                    src="/profile-emojis/neutralized.svg"
                    alt="Эмодзи нейтрализации"
                    className="rank-nickname-emoji"
                  />
                ) : state.nicknameEmoji ? (
                  <img
                    src={NICKNAME_EMOJI_OPTIONS.find((emoji) => emoji.key === state.nicknameEmoji)?.image}
                    alt=""
                    className="rank-nickname-emoji"
                  />
                ) : null}
              </span>
              <button
                type="button"
                className="rank-badge rank-badge-clickable"
                style={{
                  color: RANK_META[state.rank.index].color,
                  borderColor: RANK_META[state.rank.index].color,
                }}
                onClick={() => setShowRanks(true)}
              >
                {state.rank.name}
              </button>
              <span className="hint">Фото и рамка видны в профиле игрока</span>
            </div>
          </div>
          <span className="rank-xp-text">
            {state.rank.isMaxRank
              ? `${state.xp} XP`
              : `${state.xp} / ${state.rank.nextThreshold} XP`}
          </span>
        </div>
        {profileEditorOpen && (
          <div className="profile-editor">
            <div className="profile-editor-head">
              <div>
                <h2 className="section-title">Оформление профиля</h2>
                <p className="hint">Рамки открываются вместе с рангами.</p>
              </div>
              {state.avatarData && (
                <button
                  type="button"
                  className="profile-remove-button"
                  onClick={() => saveProfile(null, draftFrame, draftNicknameEmoji, draftNicknameColor)}
                  disabled={profileSaving}
                >
                  <Trash2 size={15} />
                  Удалить фото
                </button>
              )}
            </div>
            <div className="profile-frame-grid">
              {PROFILE_FRAME_OPTIONS.map((frame) => {
                const unlocked = state.rank.index >= frame.rankIndex;
                const selected = draftFrame === frame.key;
                return (
                  <button
                    type="button"
                    key={frame.key}
                    className={`profile-frame-option ${selected ? "profile-frame-option-selected" : ""} ${!unlocked ? "profile-frame-option-locked" : ""}`}
                    onClick={() => unlocked && selectFrame(frame.key)}
                    disabled={!unlocked || profileSaving}
                  >
                    <span className="profile-frame-preview">
                      <img src={frame.image} alt="" />
                    </span>
                    <span className="profile-frame-name">{frame.name}</span>
                    <span className="profile-frame-rank">
                      {selected ? "Выбрана" : frame.rankName}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="profile-emoji-section">
              <div>
                <h3 className="section-title">Смайлик в нике</h3>
                <p className="hint">Звезда, алмаз и корона доступны с активной подпиской Plus, Premium и Max.</p>
              </div>
              <div className="profile-emoji-grid">
                <button
                  type="button"
                  className={`profile-emoji-option profile-emoji-option-empty ${draftNicknameEmoji === null ? "profile-emoji-option-selected" : ""}`}
                  onClick={() => selectNicknameEmoji(null)}
                  disabled={profileSaving}
                >
                  <span>Без смайлика</span>
                </button>
                {NICKNAME_EMOJI_OPTIONS.map((emoji) => {
                  const locked = tierLevel < emoji.minTier;
                  return (
                    <button
                      type="button"
                      key={emoji.key}
                      className={`profile-emoji-option ${draftNicknameEmoji === emoji.key ? "profile-emoji-option-selected" : ""} ${locked ? "profile-frame-option-locked" : ""}`}
                      onClick={() => !locked && selectNicknameEmoji(emoji.key)}
                      disabled={locked || profileSaving}
                      aria-label={emoji.name}
                      title={locked ? `Доступно с подпиской ${emoji.minTier === 1 ? "Plus" : emoji.minTier === 2 ? "Premium" : "Max"}` : emoji.name}
                    >
                      <img src={emoji.image} alt={emoji.name} />
                    </button>
                  );
                })}
              </div>
            </div>
            {tierLevel >= 1 && (
              <div className="profile-emoji-section">
                <div>
                  <h3 className="section-title">Цвет ника</h3>
                  <p className="hint">
                    {tierLevel >= 3
                      ? "Переливающиеся оттенки, радуга, горящий и космический ник — эффекты Max активны."
                      : tierLevel === 2
                        ? "Горящий и космический ник доступны с тарифом Max."
                        : "Переливающиеся цвета и радуга доступны с тарифом Premium."}
                  </p>
                </div>
                <div className="profile-emoji-grid">
                  <button
                    type="button"
                    className={`profile-emoji-option profile-emoji-option-empty ${draftNicknameColor === null ? "profile-emoji-option-selected" : ""}`}
                    onClick={() => selectNicknameColor(null)}
                    disabled={profileSaving}
                  >
                    <span>Белый</span>
                  </button>
                  {NICKNAME_COLOR_OPTIONS.map((color) => {
                    const locked = tierLevel < color.minTier;
                    const lockHint = color.minTier <= 1
                      ? "Доступно с подпиской Plus"
                      : color.minTier === 2
                        ? "Доступно с подпиской Premium"
                        : "Доступно с подпиской Max";
                    return (
                      <button
                        type="button"
                        key={color.key}
                        className={`profile-color-option ${draftNicknameColor === color.key ? "profile-color-option-selected" : ""} ${locked ? "profile-frame-option-locked" : ""}`}
                        onClick={() => !locked && selectNicknameColor(color.key)}
                        disabled={locked || profileSaving}
                        title={locked ? lockHint : color.name}
                      >
                        <span className={`profile-color-swatch profile-color-swatch-${color.key}`}>{color.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {profileError && <p className="error-text" role="alert">{profileError}</p>}
            {profileSaving && <p className="hint" role="status">Сохраняем оформление...</p>}
          </div>
        )}
        <div className="rank-progress-bar">
          <div
            className="rank-progress-fill"
            style={{
              width: `${state.rank.progressPct}%`,
              background: RANK_META[state.rank.index].gradient,
            }}
          />
        </div>
        {!state.rank.isMaxRank && (
          <p className="hint rank-next-hint">
            До ранга {RANK_META[state.rank.index + 1].name}: {state.rank.nextThreshold - state.xp} XP
          </p>
        )}
      </div>

      <div className="stat-grid">
        <div className="panel stat-card">
          <span className="stat-label">Баланс</span>
          <strong className="stat-value">
            <GoldAmount amount={state.gold} />
          </strong>
          <div className="deal-actions">
            <button type="button" className="btn btn-primary" onClick={() => setChooserOpen(true)} disabled={state.neutralized === true}>
              {state.neutralized ? "Тикеты недоступны" : "Создать тикет"}
            </button>
          </div>
          <p className="hint">Звёзды: {state.stars} ★</p>
        </div>
        <div className="panel stat-card">
          <span className="stat-label">Открыто кейсов</span>
          <strong className="stat-value">{state.searches}</strong>
        </div>
        <div className="panel stat-card">
          <span className="stat-label">Предметов в инвентаре</span>
          <strong className="stat-value">{state.loot.length}</strong>
        </div>
      </div>

      <section className="panel promo-panel">
        <div className="section-head">
          <div>
            <h2 className="section-title">Промокоды</h2>
            <p className="hint">Введите код, чтобы получить бонус на баланс</p>
          </div>
        </div>
        <form className="promo-form" onSubmit={handlePromoSubmit}>
          <input
            type="text"
            value={promoCode}
            onChange={(event) => setPromoCode(event.target.value)}
            placeholder="Введите промокод"
            autoComplete="off"
            maxLength={40}
            aria-label="Промокод"
          />
          <button type="submit" className="btn btn-primary" disabled={!promoCode.trim() || promoSubmitting}>
            {promoSubmitting ? "Проверяем..." : "Активировать"}
          </button>
        </form>
        {promoError && <p className="error-text" role="alert">{promoError}</p>}
        {promoSuccess && <p className="promo-success" role="status">Промокод активирован. На баланс начислено 10 000 голды.</p>}
      </section>

      <div className="panel">
        <h2 className="section-title">{adminToken ? "Тикеты игроков" : "История транзакций"}</h2>
        {adminToken ? (
          <>
            <MaintenanceToggle accessToken={adminToken} onAuthLost={onAdminAuthLost} />
            <AdminTickets accessToken={adminToken} onAuthLost={onAdminAuthLost} />
          </>
        ) : (
          <>
            <div className="transaction-tabs" role="tablist" aria-label="История транзакций">
              <button
                type="button"
                role="tab"
                aria-selected={transactionTab === "active"}
                className={`transaction-tab ${transactionTab === "active" ? "transaction-tab-active" : ""}`}
                onClick={() => setTransactionTab("active")}
              >
                Активные
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={transactionTab === "completed"}
                className={`transaction-tab ${transactionTab === "completed" ? "transaction-tab-active" : ""}`}
                onClick={() => setTransactionTab("completed")}
              >
                Завершенные
              </button>
            </div>
            {state.tickets.filter((ticket) => transactionTab === "active" ? ticket.status === "in_progress" : ticket.status !== "in_progress").length === 0 ? (
              <p className="hint">В этом разделе пока нет операций.</p>
            ) : (
              <ul className="list">
                {state.tickets
                  .filter((ticket) => transactionTab === "active" ? ticket.status === "in_progress" : ticket.status !== "in_progress")
                  .map((ticket) => <TicketRow key={ticket.id} ticket={ticket} />)}
              </ul>
            )}
          </>
        )}
      </div>

      {chooserOpen && (
        <TicketTypeModal
          onClose={() => setChooserOpen(false)}
          onPick={(flow) => {
            setChooserOpen(false);
            setDealFlow(flow);
          }}
        />
      )}
      {dealFlow?.kind === "deposit" && (
        <DealTicketModal currency={dealFlow.currency} onClose={() => setDealFlow(null)} onUpdate={onUpdate} />
      )}
      {dealFlow?.kind === "withdraw" && (
        <WithdrawModal
          items={state.loot}
          stars={state.stars}
          currency={dealFlow.currency}
          onClose={() => setDealFlow(null)}
          onUpdate={onUpdate}
        />
      )}
      {showRanks && (
        <RankRewardsModal currentIndex={state.rank.index} onClose={() => setShowRanks(false)} />
      )}
      {showPlus && (
        <PlusModal gold={state.gold} onClose={() => setShowPlus(false)} onUpdate={onUpdate} />
      )}
      {showTariffs && (
        <TariffModal state={state} onClose={() => setShowTariffs(false)} onUpdate={onUpdate} />
      )}
    </section>
  );
}
