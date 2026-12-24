type NeutralizedScreenProps = {
  nickname: string | null;
};

export function NeutralizedScreen({ nickname }: NeutralizedScreenProps) {
  return (
    <div className="app">
      <main className="neutralized-screen" aria-labelledby="neutralized-title">
        <img
          className="neutralized-screen-image"
          src="/profile-emojis/neutralized.svg"
          alt=""
          draggable={false}
        />
        <span className="neutralized-screen-eyebrow">GGZOMBIX</span>
        {nickname && (
          <div className="neutralized-screen-identity">
            <span>{nickname}</span>
            <img src="/profile-emojis/neutralized.svg" alt="Эмодзи нейтрализации" draggable={false} />
          </div>
        )}
        <h1 id="neutralized-title" className="neutralized-screen-title">Аккаунт заморожен</h1>
        <p className="neutralized-screen-message">
          Доступ к играм, профилю, инвентарю, контрактам и другим действиям временно ограничен.
        </p>
        <p className="neutralized-screen-hint">Оформление профиля скрыто на время нейтрализации.</p>
      </main>
    </div>
  );
}
