import type { Rarity } from "./rarity";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL.replace(/\/$/, "");
const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/game`;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const TOKEN_KEY = "zombix.playerToken";
const DEVICE_KEY = "zombix.deviceId";
const UNEXPECTED_RESPONSE = "Сервер вернул неожиданный ответ.";

function createDeviceId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = createDeviceId();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export type LootItem = {
  id: string;
  name: string;
  value: number;
  image_key: string | null;
  rarity: Rarity;
  reward_type: "gold" | "stars" | "premium";
  found_at: string;
};

export type CaseFind = Omit<LootItem, "id" | "found_at"> & {
  id: string | null;
  found_at: string | null;
  autoSold: boolean;
};

export type CaseItem = {
  name: string;
  rarity: Rarity;
  imageKey: string;
  chance: number;
  value: number;
  rewardType: "gold" | "stars" | "premium";
  priceRange: { min: number; max: number } | null;
};

export type CaseView = {
  key: string;
  name: string;
  price: number;
  category: "free" | "main" | "named" | "deposit";
  depositRequirement: number | null;
  available: boolean;
  guaranteed: boolean;
  items: CaseItem[];
};

export type DealKind = "withdraw" | "deposit";
export type DealCurrency = "gold" | "rub" | "stars";
export type DealStatus = "in_progress" | "completed" | "rejected";

export type DealTicket = {
  id: string;
  player_id: string;
  number: number;
  kind: DealKind;
  currency: DealCurrency;
  nickname: string | null;
  location: string | null;
  telegram: string | null;
  phone: string | null;
  bank: string | null;
  deal_time: string | null;
  amount: number;
  rub_amount: number | null;
  status: DealStatus;
  is_premium: boolean;
  created_at: string;
};

export type RankUp = {
  fromIndex: number;
  toIndex: number;
  reward: number;
};

export type RankInfo = {
  name: string;
  index: number;
  xp: number;
  currentThreshold: number;
  nextThreshold: number;
  progressInRank: number;
  rankSpan: number;
  progressPct: number;
  isMaxRank: boolean;
};

export type ProfileFrame = "bronze" | "silver" | "gold" | "elite_gold" | "diamond" | "platinum" | "titanium" | "ruby" | "malachite" | "galactic";
export type NicknameEmoji = "star" | "crown" | "cat" | "duck" | "diamond";
export type NicknameColor = "green" | "yellow" | "blue" | "red" | "purple" | "gray" | "rainbow" | "fire" | "cosmic" | "frost" | "toxic" | "void" | "blood" | "gold" | "neon" | "shadow" | "electric" | "crystal" | "ghost" | "sand" | "rose" | "emerald" | "aurora";

export const NICKNAME_COLORS: NicknameColor[] = ["green", "yellow", "blue", "red", "purple", "gray", "rainbow", "fire", "cosmic", "frost", "toxic", "void", "blood", "gold", "neon", "shadow", "electric", "crystal", "ghost", "sand", "rose", "emerald", "aurora"];

export const MAX_NICKNAME_COLORS: NicknameColor[] = ["fire", "cosmic", "frost", "toxic", "void", "blood", "gold", "neon", "shadow", "electric", "crystal", "ghost", "sand", "rose", "emerald", "aurora"];

export type TrialRun = {
  id: string;
  stake: number;
  level: number;
  multiplier: number;
  status: "active" | "won" | "lost";
  payout: number;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
};

export type TrialResult = {
  correct: boolean;
  status: TrialRun["status"];
  level: number;
  multiplier: number;
  payout: number;
};

export type GameState = {
  token: string;
  playerId: number | null;
  nickname: string | null;
  nicknameEmoji: NicknameEmoji | null;
  nicknameColor: NicknameColor | null;
  email: string | null;
  password_hash: string | null;
  avatarData: string | null;
  profileFrame: ProfileFrame | null;
  subscriptionTier: string | null;
  subscriptionUntil: string | null;
  tariffs: TariffInfo[];
  gold: number;
  stars: number;
  neutralized: boolean;
  searches: number;
  lastFreeCaseAt: string | null;
  serverTime: string;
  xp: number;
  rank: RankInfo;
  loot: LootItem[];
  tickets: DealTicket[];
  deposits24h: number;
  depositCaseOpens: Record<string, string>;
  trial: TrialRun | null;
  cases: CaseView[];
  freeCase: CaseView;
  guarantees: Record<string, number>;
};

export type TariffInfo = { key: string; name: string; price: number };

export type ContractInput = {
  itemId: string;
  extraItemIds: string[];
  goldAmount: number;
  targetValue: number;
};

export type ContractOutcome = { won: boolean; chance: number; target: number; rescueReward: number };

type GoldDealDetails = {
  nickname: string;
  location: string;
  telegram: string;
};

export type DealTicketInput =
  | (GoldDealDetails & { kind: "deposit"; currency: "gold"; amount: number })
  | { kind: "deposit"; currency: "rub"; telegram: string; rubAmount: number }
  | (GoldDealDetails & { kind: "withdraw"; currency: "gold"; itemIds: string[] })
  | { kind: "withdraw"; currency: "rub"; phone: string; bank: string; itemIds: string[] }
  | { kind: "withdraw"; currency: "stars"; telegram: string; amount: number };

type ResponseBody = Record<string, unknown> & { banned?: boolean; maintenance?: boolean };

function isGameState(data: unknown): data is GameState {
  if (!data || typeof data !== "object") return false;
  const candidate = data as Partial<GameState>;
  return (
    typeof candidate.token === "string" &&
    (candidate.playerId === undefined || candidate.playerId === null || typeof candidate.playerId === "number") &&
    typeof candidate.gold === "number" &&
    typeof candidate.stars === "number" &&
    typeof candidate.searches === "number" &&
    Array.isArray(candidate.loot) &&
    Array.isArray(candidate.tickets) &&
    Array.isArray(candidate.cases) &&
    typeof candidate.deposits24h === "number" &&
    typeof candidate.depositCaseOpens === "object" && candidate.depositCaseOpens !== null &&
    (candidate.trial === null || (typeof candidate.trial === "object" && candidate.trial !== null)) &&
    typeof candidate.freeCase === "object" && candidate.freeCase !== null &&
    typeof candidate.serverTime === "string" &&
    typeof candidate.xp === "number" &&
    typeof candidate.rank === "object" && candidate.rank !== null &&
    (candidate.nicknameEmoji === null || ["star", "crown", "cat", "duck", "diamond"].includes(candidate.nicknameEmoji as string)) &&
    (candidate.nicknameColor === null || candidate.nicknameColor === undefined || NICKNAME_COLORS.includes(candidate.nicknameColor as NicknameColor)) &&
    (candidate.avatarData === null || typeof candidate.avatarData === "string") &&
    (candidate.profileFrame === null || candidate.profileFrame === "bronze" || candidate.profileFrame === "silver" || candidate.profileFrame === "gold" || candidate.profileFrame === "elite_gold" || candidate.profileFrame === "diamond" || candidate.profileFrame === "platinum" || candidate.profileFrame === "titanium" || candidate.profileFrame === "ruby" || candidate.profileFrame === "malachite" || candidate.profileFrame === "galactic") &&
    (candidate.subscriptionTier === null || typeof candidate.subscriptionTier === "string") &&
    (candidate.subscriptionUntil === null || typeof candidate.subscriptionUntil === "string") &&
    (candidate.tariffs === undefined || (Array.isArray(candidate.tariffs) && candidate.tariffs.every((tariff) => tariff !== null && typeof tariff === "object" && typeof (tariff as TariffInfo).key === "string" && typeof (tariff as TariffInfo).name === "string" && typeof (tariff as TariffInfo).price === "number"))) &&
    (candidate.neutralized === undefined || candidate.neutralized === false || candidate.neutralized === true)
  );
}

export class BannedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BannedError";
  }
}

export class MaintenanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MaintenanceError";
  }
}

async function callGame(action: string, payload: Record<string, unknown> = {}): Promise<ResponseBody> {
  const token = getStoredToken();

  let response: Response;
  try {
    response = await fetch(FUNCTION_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ANON_KEY}`,
        Apikey: ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, token, deviceId: getDeviceId(), ...payload }),
    });
  } catch {
    throw new Error("Нет соединения с сервером. Проверьте интернет и попробуйте снова.");
  }

  const data = (await response.json().catch(() => null)) as ResponseBody | null;
  if (!response.ok) {
    if (data?.banned === true) throw new BannedError(typeof data.error === "string" ? data.error : "Вы заблокированы.");
    if (data?.maintenance === true) throw new MaintenanceError(typeof data.error === "string" ? data.error : "Идет технический перерыв.");
    const message = typeof data?.error === "string" ? data.error : null;
    throw new Error(message ?? "Не удалось выполнить действие. Попробуйте еще раз.");
  }
  if (!data) throw new Error(UNEXPECTED_RESPONSE);
  return data;
}

function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
}

function storeToken(token: string, remember: boolean) {
  const primary = remember ? localStorage : sessionStorage;
  const secondary = remember ? sessionStorage : localStorage;
  secondary.removeItem(TOKEN_KEY);
  primary.setItem(TOKEN_KEY, token);
}

function readState(data: ResponseBody, remember = localStorage.getItem(TOKEN_KEY) !== null): GameState {
  if (!isGameState(data)) throw new Error(UNEXPECTED_RESPONSE);
  storeToken(data.token, remember);
  return data;
}

export async function fetchState(): Promise<GameState> {
  return readState(await callGame("state"));
}

export async function setNickname(nickname: string): Promise<GameState> {
  return readState(await callGame("set-nickname", { nickname }));
}

export async function updateProfile(avatarData: string | null, profileFrame: ProfileFrame | null, nicknameEmoji: NicknameEmoji | null, nicknameColor: NicknameColor | null): Promise<GameState> {
  return readState(await callGame("update-profile", { avatarData, profileFrame, nicknameEmoji, nicknameColor }));
}

export async function startTrial(stake: number): Promise<GameState> {
  return readState(await callGame("trial-start", { stake }));
}

export async function pickTrialDoor(door: number): Promise<{ state: GameState; result: TrialResult }> {
  const data = await callGame("trial-pick", { door });
  const result = data.trialResult as TrialResult | undefined;
  if (!result || typeof result.correct !== "boolean" || typeof result.level !== "number") {
    throw new Error(UNEXPECTED_RESPONSE);
  }
  return { state: readState(data), result };
}

export async function openCase(caseKey: string, count: number): Promise<{ state: GameState; finds: CaseFind[]; rankUp?: RankUp }> {
  const data = await callGame("open-case", { caseKey, count });
  const finds = data.finds as CaseFind[] | undefined;
  if (!Array.isArray(finds) || finds.length !== count) throw new Error(UNEXPECTED_RESPONSE);
  const rankUp = data.rankUp as RankUp | undefined;
  return { state: readState(data), finds, rankUp };
}

export async function openFreeCase(): Promise<{ state: GameState; finds: LootItem[]; rankUp?: RankUp }> {
  const data = await callGame("open-free-case");
  const finds = data.finds as LootItem[] | undefined;
  if (!Array.isArray(finds) || finds.length !== 1) throw new Error(UNEXPECTED_RESPONSE);
  const rankUp = data.rankUp as RankUp | undefined;
  return { state: readState(data), finds, rankUp };
}

export async function sellItem(itemId: string): Promise<GameState> {
  return readState(await callGame("sell", { itemId }));
}

export async function sellAllItems(): Promise<GameState> {
  return readState(await callGame("sell-all"));
}

export async function exchangeStars(amount: number): Promise<GameState> {
  return readState(await callGame("exchange-stars", { amount }));
}

export async function exchangePremium(itemId: string): Promise<GameState> {
  return readState(await callGame("exchange-premium", { itemId }));
}

export async function previewContract(input: ContractInput): Promise<{ chance: number }> {
  const data = await callGame("contract-preview", { ...input });
  if (typeof data.chance !== "number") throw new Error(UNEXPECTED_RESPONSE);
  return { chance: data.chance };
}

export async function runContract(input: ContractInput): Promise<{ state: GameState; outcome: ContractOutcome }> {
  const data = await callGame("contract", { ...input });
  const outcome = data.contract as ContractOutcome | undefined;
  if (!outcome) throw new Error(UNEXPECTED_RESPONSE);
  return { state: readState(data), outcome };
}

export async function buyTariff(tariffKey: string): Promise<GameState> {
  return readState(await callGame("buy-tariff", { tariffKey }));
}

export async function cancelTariff(): Promise<GameState> {
  return readState(await callGame("cancel-tariff"));
}

export async function createDealTicket(input: DealTicketInput): Promise<GameState> {
  return readState(await callGame("create-ticket", { ...input }));
}

export async function redeemPromoCode(code: string): Promise<GameState> {
  return readState(await callGame("redeem-promo-code", { code }));
}

export type MarketDirection = "up" | "flat" | "down";

export type MarketBet = {
  id: string;
  roundStart: string;
  direction: MarketDirection;
  stake: number;
  status: "open" | "won" | "lost";
  payout: number | null;
  createdAt: string;
};

export type MarketState = {
  serverTime: string;
  roundStart: string;
  roundEnd: string;
  value: number;
  history: { roundStart: string; direction: MarketDirection; valueBefore: number; valueAfter: number }[];
  myBet: MarketBet | null;
  myBets: MarketBet[];
};

export async function fetchMarket(): Promise<{ market: MarketState; gold: number }> {
  const data = await callGame("market-state");
  const market = data.market as MarketState | undefined;
  if (!market || typeof data.gold !== "number") throw new Error(UNEXPECTED_RESPONSE);
  return { market, gold: data.gold };
}

export async function placeMarketBet(direction: MarketDirection, stake: number): Promise<{ market: MarketState; gold: number }> {
  const data = await callGame("market-bet", { direction, stake });
  const market = data.market as MarketState | undefined;
  if (!market || typeof data.gold !== "number") throw new Error(UNEXPECTED_RESPONSE);
  return { market, gold: data.gold };
}

export type PvpDrop = { name: string; value: number; imageKey: string; rarity: Rarity };

export type PvpSide = {
  playerId: string;
  nickname: string | null;
  confirmed: boolean;
  drop: PvpDrop | null;
  dropValue: number | null;
};

export type PvpDuel = {
  duelId: string;
  caseKey: string;
  caseName: string;
  stake: number;
  status: "waiting" | "finished";
  pot: number;
  serverTime: string;
  me: PvpSide | null;
  opponent: PvpSide | null;
  winnerId: string | null;
  iWon: boolean | null;
  isDraw: boolean;
};

export async function pvpCreateDuel(caseKey: string, stake: number): Promise<{ duel: PvpDuel | null; state?: GameState }> {
  const data = await callGame("pvp-create", { caseKey, stake });
  const duel = data.duel as PvpDuel | undefined;
  if (!duel || typeof duel.duelId !== "string") throw new Error(UNEXPECTED_RESPONSE);
  return { duel, state: data.token !== undefined ? readState(data) : undefined };
}

export async function pvpConfirmDuel(duelId: string): Promise<{ duel: PvpDuel | null; state?: GameState }> {
  const data = await callGame("pvp-confirm", { duelId });
  const duel = (data.duel ?? null) as PvpDuel | null;
  if (duel && typeof duel.duelId !== "string") throw new Error(UNEXPECTED_RESPONSE);
  return { duel, state: data.token !== undefined ? readState(data) : undefined };
}

export async function pvpCancelDuel(duelId: string): Promise<{ duel: PvpDuel | null }> {
  const data = await callGame("pvp-cancel", { duelId });
  const duel = (data.duel ?? null) as PvpDuel | null;
  return { duel };
}

export async function pvpFetchDuel(duelId: string): Promise<PvpDuel> {
  const data = await callGame("pvp-state", { duelId });
  const duel = data.duel as PvpDuel | undefined;
  if (!duel || typeof duel.duelId !== "string") throw new Error(UNEXPECTED_RESPONSE);
  return duel;
}

export type PvpLobby = {
  duelId: string;
  caseKey: string;
  caseName: string;
  stake: number;
  hostNickname: string | null;
  createdAt: string;
};

export async function pvpFetchLobbies(): Promise<PvpLobby[]> {
  const data = await callGame("pvp-lobbies");
  const lobbies = data.lobbies as PvpLobby[] | undefined;
  if (!Array.isArray(lobbies)) throw new Error(UNEXPECTED_RESPONSE);
  return lobbies;
}

export async function pvpJoinLobby(duelId: string): Promise<PvpDuel> {
  const data = await callGame("pvp-join", { duelId });
  const duel = data.duel as PvpDuel | undefined;
  if (!duel || typeof duel.duelId !== "string") throw new Error(UNEXPECTED_RESPONSE);
  return duel;
}

export type PremiumTicketInput = {
  nickname: string;
  location: string;
  telegram: string;
};

export async function createPremiumTicket(input: PremiumTicketInput): Promise<GameState> {
  return readState(await callGame("create-premium-ticket", { ...input }));
}

export async function signup(nickname: string, login: string, password: string, remember: boolean): Promise<GameState> {
  return readState(await callGame("auth-signup", { nickname, login, password }), remember);
}

export async function signin(login: string, password: string, remember: boolean): Promise<GameState> {
  return readState(await callGame("auth-signin", { login, password }), remember);
}

export type ShowcaseProduct = {
  id: string;
  title: string;
  price: number;
  image_url: string | null;
  type: string;
};

export async function fetchShowcase(): Promise<ShowcaseProduct[]> {
  const data = await callGame("showcase-list");
  const products = data.products as ShowcaseProduct[] | undefined;
  if (!Array.isArray(products)) throw new Error(UNEXPECTED_RESPONSE);
  return products;
}

export async function buyShowcaseProduct(
  productId: string,
  details: { nickname?: string; telegram: string },
): Promise<GameState> {
  return readState(await callGame("showcase-buy", { productId, ...details }));
}
