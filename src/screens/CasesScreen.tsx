import { useState } from "react";
import { CaseCover } from "../components/CaseCover";
import { CaseModal } from "../components/CaseModal";
import { FreeCaseCard } from "../components/FreeCaseCard";
import { CaseView, GameState, RankUp } from "../lib/gameApi";
import { GoldAmount } from "../components/GoldAmount";

const HERO_IMAGE = "https://images.pexels.com/photos/4874342/pexels-photo-4874342.jpeg?auto=compress&cs=tinysrgb&h=650&w=940";

type CasesScreenProps = {
  state: GameState;
  onUpdate: (state: GameState) => void;
  onRankUp: (rankUp: RankUp) => void;
};

function CaseGroup({
  title,
  hint,
  cases,
  onSelect,
}: {
  title: string;
  hint: string;
  cases: CaseView[];
  onSelect: (caseView: CaseView) => void;
}) {
  return (
    <section className="case-category">
      <div className="section-head">
        <div>
          <h2 className="section-title">{title}</h2>
          <p className="hint">{hint}</p>
        </div>
        <span className="case-category-count">{cases.length}</span>
      </div>
      <ul className="case-grid">
        {cases.map((caseView) => (
          <li key={caseView.key}>
            <button
              type="button"
              className={`case-tile${caseView.available ? "" : " case-tile-unavailable"}`}
              onClick={() => onSelect(caseView)}
              disabled={!caseView.available}
            >
          <CaseCover caseKey={caseView.key} />
              <span className="case-tile-name">{caseView.name}</span>
              <span className="case-tile-price">
                <GoldAmount amount={caseView.price} />
                {!caseView.available && <span className="case-coming-soon">Скоро</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DepositGroup({
  cases,
  deposits24h,
  depositCaseOpens,
  onSelect,
}: {
  cases: CaseView[];
  deposits24h: number;
  depositCaseOpens: Record<string, string>;
  onSelect: (caseView: CaseView) => void;
}) {
  const nextLocked = cases.find((caseView) => deposits24h < (caseView.depositRequirement ?? 0));
  return (
    <section className="case-category">
      <div className="section-head">
        <div>
          <h2 className="section-title">За пополнение</h2>
          <p className="hint">Бонусные кейсы за пополнение за последние 24 часа. Каждый кейс — раз в сутки</p>
        </div>
        <span className="case-category-count">{cases.length}</span>
      </div>
      <div className="deposit-panel">
        <span>Пополнено за 24 часа:</span>
        <strong>
          <GoldAmount amount={deposits24h} />
        </strong>
        {nextLocked && (
          <span className="deposit-lock-hint">
            до кейса «{nextLocked.name}» не хватает {Math.max(0, Math.ceil((nextLocked.depositRequirement ?? 0) - deposits24h))} голды
          </span>
        )}
      </div>
      <ul className="case-grid">
        {cases.map((caseView) => {
          const unlocked = deposits24h >= (caseView.depositRequirement ?? 0);
          const lastOpenAt = depositCaseOpens[caseView.key];
          const cooldownActive = unlocked && lastOpenAt ? Date.now() - new Date(lastOpenAt).getTime() < 24 * 60 * 60 * 1000 : false;
          return (
            <li key={caseView.key}>
              <button
                type="button"
                className={`case-tile${unlocked ? "" : " deposit-locked-tile"}`}
                onClick={() => onSelect(caseView)}
              >
                <CaseCover caseKey={caseView.key} />
                <span className="case-tile-name">{caseView.name}</span>
                <span className="case-tile-price">
                  {unlocked ? (
                    cooldownActive ? (
                      <span className="deposit-lock-hint">Уже открыт — завтра</span>
                    ) : (
                      <span className="deposit-lock-hint">Доступен бесплатно</span>
                    )
                  ) : (
                    <span className="deposit-lock-hint">От {caseView.depositRequirement} голды за 24ч</span>
                  )}
                </span>
                {!unlocked && (
                  <span className="deposit-progress" aria-hidden="true">
                    <span
                      className="deposit-progress-fill"
                      style={{ width: `${Math.min(100, (deposits24h / (caseView.depositRequirement || 1)) * 100)}%` }}
                    />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CasesScreen({ state, onUpdate, onRankUp }: CasesScreenProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openCaseView: CaseView | undefined = state.cases.find((caseView) => caseView.key === openKey);
  const mainCases = state.cases.filter((caseView) => caseView.category === "main");
  const depositCases = state.cases
    .filter((caseView) => caseView.category === "deposit")
    .sort((a, b) => (a.depositRequirement ?? 0) - (b.depositRequirement ?? 0));
  const namedCases = state.cases.filter((caseView) => caseView.category === "named");

  return (
    <section className="cases-screen">
      <div className="hero" style={{ backgroundImage: `url(${HERO_IMAGE})` }}>
        <div className="hero-overlay">
          <span className="eyebrow pixel-brand">GGZOMBIX</span>
          <h1 className="hero-title">Кейсы</h1>
          <p className="hero-subtitle">Открывайте кейсы за голду и выбивайте редкие награды</p>
        </div>
      </div>

      <section className="case-category case-category-free">
        <div className="section-head">
          <div>
            <h2 className="section-title">Бесплатные</h2>
            <p className="hint">Один бесплатный кейс каждые 24 часа</p>
          </div>
          <span className="case-category-count">1</span>
        </div>
        <FreeCaseCard
          freeCase={state.freeCase}
          lastFreeCaseAt={state.lastFreeCaseAt}
          serverTime={state.serverTime}
          neutralized={state.neutralized}
          onUpdate={onUpdate}
          onRankUp={onRankUp}
        />
      </section>

      <CaseGroup
        title="Основные"
        hint="Все стандартные кейсы для открытия за голду"
        cases={mainCases}
        onSelect={(caseView) => setOpenKey(caseView.key)}
      />

      <DepositGroup
        cases={depositCases}
        deposits24h={state.deposits24h}
        depositCaseOpens={state.depositCaseOpens}
        onSelect={(caseView) => setOpenKey(caseView.key)}
      />

      <CaseGroup
        title="Именные"
        hint="Особенные кейсы с отдельной историей"
        cases={namedCases}
        onSelect={(caseView) => setOpenKey(caseView.key)}
      />

      <p className="hint cases-opened-count">Всего открыто кейсов: {state.searches}</p>

      {openCaseView && openCaseView.available && (
        <CaseModal
          key={openCaseView.key}
          caseView={openCaseView}
          gold={state.gold}
          guaranteeRemaining={openCaseView.guaranteed ? state.guarantees[openCaseView.key] : undefined}
          neutralized={state.neutralized}
          onClose={() => setOpenKey(null)}
          onUpdate={onUpdate}
          onRankUp={onRankUp}
        />
      )}
    </section>
  );
}
