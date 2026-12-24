import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import {
  CASES,
  type CaseDrop,
  FREE_CASE,
  FREE_CASE_DEF,
  GUARANTEE_LENGTH,
  GUARANTEE_RESET_RARITIES,
  findCase,
  rollCaseDrop,
} from "./catalog.ts";
import { getMarketState, MarketRejected, placeMarketBet } from "./market.ts";
import { PvpRejected, handleCancelDuel, handleConfirmDuel, handleCreateDuel, handleJoinLobby, handleListLobbies, getPvpDuelState } from "./pvp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const START_GOLD = 500;
const DISPLAY_MAX_CHANCE = 90;
// Реальный розыгрыш ограничен 50% (70% для контрактов до 150 голды): игроку показывается до 90%.
const ROLL_MAX_CHANCE = 50;
const ROLL_MAX_CHANCE_SMALL = 70;
const SMALL_CONTRACT_TOTAL_LIMIT = 150;
const RESCUE_ITEM_VALUE_THRESHOLD = 349;
const RESCUE_REWARD_RATE = 0.1;
const MAX_EXTRA_ITEMS = 4;
const MIN_WITHDRAW = 25;
const MIN_WITHDRAW_ITEM_VALUE = 25;
const MIN_DEPOSIT_GOLD = 25;
const MIN_DEPOSIT_RUB = 10;
const MAX_CASES_PER_OPEN = 3;
const MAX_FARM_CASES_PER_OPEN = 100;
// Бонусные кейсы «За пополнение»: открытие ограничено одним разом в сутки на кейс.
const DEPOSIT_CASE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const DEPOSIT_CASE_KEYS = ["deposit-100", "deposit-250", "deposit-500", "deposit-800", "deposit-1000"];
const AUTO_SOLD_BERRY_KEY = "pumpkin-farm-berry";
const PROMO_REWARD = 10000;
const STAR_TO_GOLD = 0.2;
const PREMIUM_EXCHANGE_RATES: Record<string, number> = {
  "premium-3m": 500,
  "premium-6m": 1000,
  "premium-12m": 2000,
  "premium-24m": 3000,
};
const TARIFFS = [
  { key: "plus_silver", name: "GGZOMBIX PLUS", price: 500 },
  { key: "plus_gold", name: "GGZOMBIX PREMIUM", price: 900 },
  { key: "plus_platinum", name: "GGZOMBIX MAX", price: 1300 },
] as const;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUTH_CODE_EXPIRY_MS = 10 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 64;

const PLAYER_COLUMNS = "id, player_number, token, nickname, nickname_emoji, nickname_color, gold, stars, searches, last_free_case_at, xp, is_banned, is_neutralized, is_admin, device_id, email, login, password_hash, avatar_data, profile_frame, subscription_tier, subscription_until";
const NICKNAME_PATTERN = /^[\p{L}\p{N} _-]+$/u;
const NICKNAME_MAX_LENGTH = 24;
const LOOT_COLUMNS = "id, name, value, image_key, rarity, level, reward_type, found_at";

class BadRequest extends Error {}

type NicknameEmoji = "star" | "crown" | "cat" | "duck" | "diamond";
type NicknameColor = "green" | "yellow" | "blue" | "red" | "purple" | "gray" | "rainbow" | "fire" | "cosmic" | "frost" | "toxic" | "void" | "blood" | "gold" | "neon" | "shadow" | "electric" | "crystal" | "ghost" | "sand" | "rose" | "emerald" | "aurora";
type Player = { id: string; player_number: number | null; token: string; nickname: string | null; nickname_emoji: NicknameEmoji | null; nickname_color: NicknameColor | null; gold: number; stars: number; searches: number; last_free_case_at: string | null; xp: number; is_banned: boolean; is_neutralized: boolean | null; is_admin: boolean | null; device_id: string | null; email: string | null; login: string | null; password_hash: string | null; avatar_data: string | null; profile_frame: ProfileFrame | null; subscription_tier: string | null; subscription_until: string | null };

type ProfileFrame = "bronze" | "silver" | "gold" | "elite_gold" | "diamond" | "platinum" | "titanium" | "ruby" | "malachite" | "galactic";
type LootRow = {
  id: string;
  name: string;
  value: number;
  image_key: string | null;
  rarity: string;
  level: number;
  reward_type: "gold" | "stars" | "premium";
  found_at: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function randomInt(max: number) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % max;
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function roundGold(amount: number) {
  return Math.round(amount * 100) / 100;
}

function sumValues(items: { value: number }[]) {
  return roundGold(items.reduce((total, item) => total + item.value, 0));
}

async function loadPlayerById(playerId: string): Promise<Player | null> {
  const { data, error } = await supabase
    .from("players")
    .select(PLAYER_COLUMNS)
    .eq("id", playerId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function loadPlayerByToken(token: unknown): Promise<Player | null> {
  if (!isUuid(token)) return null;
  const { data, error } = await supabase
    .from("players")
    .select(PLAYER_COLUMNS)
    .eq("token", token)
    .maybeSingle();
  if (error) throw error;
  return data;
}

class BannedError extends Error {}

class NeutralizedError extends Error {}

async function requirePlayer(token: unknown) {
  const player = await loadPlayerByToken(token);
  if (!player) throw new BadRequest("Игрок не найден. Обновите страницу.");
  if (player.is_banned) throw new BannedError("Вы заблокированы администратором.");
  if (!player.nickname) throw new BadRequest("Сначала укажите ник.");
  return player;
}

// Нейтрализованный игрок не может выполнять игровые и профильные действия.
function requireNotNeutralized(player: Player) {
  if (player.is_neutralized) {
    throw new NeutralizedError("Аккаунт нейтрализован администратором. Действие недоступно.");
  }
}

const RANKS = [
  "BRONZE I", "BRONZE II", "BRONZE III",
  "SILVER I", "SILVER II", "SILVER III",
  "GOLD I", "GOLD II", "GOLD III",
  "ELITEGOLD I", "ELITEGOLD II", "ELITEGOLD III",
  "DIAMOND I", "DIAMOND II", "DIAMOND III",
  "PLATINUM I", "PLATINUM II", "PLATINUM III",
  "TITAN I", "TITAN II", "TITAN III",
  "MASTER I", "MASTER II", "MASTER III",
  "GRANDMASTER I", "GRANDMASTER II", "GRANDMASTER III",
  "ELITE I", "ELITE II", "ELITE III",
  "EPIC I", "EPIC II", "EPIC III",
  "LEGENDARY I", "LEGENDARY II", "LEGENDARY III",
  "MYTHIC I", "MYTHIC II", "MYTHIC III",
  "ABSOLUTE I", "ABSOLUTE II", "ABSOLUTE III",
  "VERSHINA",
] as const;

// XP thresholds for each rank. Index 0 = BRONZE I requires 0 XP.
// Each rank requires progressively more XP than the last.
const RANK_THRESHOLDS = [
  0,       // BRONZE I
  68,      // BRONZE II
  203,     // BRONZE III
  405,     // SILVER I
  675,     // SILVER II
  1080,    // SILVER III
  1620,    // GOLD I
  2295,    // GOLD II
  3105,    // GOLD III
  4050,    // ELITEGOLD I
  5400,    // ELITEGOLD II
  7020,    // ELITEGOLD III
  9180,    // DIAMOND I
  11610,   // DIAMOND II
  14580,   // DIAMOND III
  18225,   // PLATINUM I
  22275,   // PLATINUM II
  27000,   // PLATINUM III
  33750,   // TITAN I
  40500,   // TITAN II
  48600,   // TITAN III
  58050,   // MASTER I
  70200,   // MASTER II
  85050,   // MASTER III
  102600,  // GRANDMASTER I
  122850,  // GRANDMASTER II
  145800,  // GRANDMASTER III
  171450,  // ELITE I
  202500,  // ELITE II
  238950,  // ELITE III
  279450,  // EPIC I
  328050,  // EPIC II
  383400,  // EPIC III
  448200,  // LEGENDARY I
  525150,  // LEGENDARY II
  615600,  // LEGENDARY III
  722250,  // MYTHIC I
  853200,  // MYTHIC II
  1016550, // MYTHIC III
  1228500, // ABSOLUTE I
  1501200, // ABSOLUTE II
  1850850, // ABSOLUTE III
  2314800, // VERSHINA
];

function computeRank(xp: number) {
  let rankIndex = 0;
  for (let i = RANK_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= RANK_THRESHOLDS[i]) {
      rankIndex = i;
      break;
    }
  }
  const currentRank = RANKS[rankIndex];
  const isMaxRank = rankIndex === RANKS.length - 1;
  const currentThreshold = RANK_THRESHOLDS[rankIndex];
  const nextThreshold = isMaxRank ? RANK_THRESHOLDS[rankIndex] : RANK_THRESHOLDS[rankIndex + 1];
  const progressInRank = xp - currentThreshold;
  const rankSpan = nextThreshold - currentThreshold;
  const progressPct = isMaxRank ? 100 : Math.min(100, Math.round((progressInRank / rankSpan) * 100));
  return {
    name: currentRank,
    index: rankIndex,
    xp,
    currentThreshold,
    nextThreshold,
    progressInRank,
    rankSpan,
    progressPct,
    isMaxRank,
  };
}

// XP awarded per case open = round(casePrice / 4)
function caseXpReward(casePrice: number): number {
  return Math.round(casePrice / 4);
}

function isMoneyAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Number(value.toFixed(2)) === value;
}

async function recordSpending(playerId: string, amount: number) {
  const wholeGold = Math.round(amount);
  if (wholeGold <= 0) return;
  const { error } = await supabase.rpc("add_player_spending", { p_player_id: playerId, p_amount: wholeGold });
  if (error) throw error;
}

async function recordBestDrop(playerId: string, drops: { name: string; value: number; imageKey: string; rarity: string }[]) {
  if (drops.length === 0) return;
  const best = drops.reduce((top, drop) => (drop.value > top.value ? drop : top));
  const { error } = await supabase.rpc("record_player_drop", {
    p_player_id: playerId,
    p_name: best.name,
    p_rarity: best.rarity,
    p_image_key: best.imageKey,
    p_value: best.value,
  });
  if (error) throw error;
}

async function recordCaseOpening(playerId: string, caseKey: string, times: number) {
  const { error } = await supabase.rpc("record_case_opening", { p_player_id: playerId, p_case_key: caseKey, p_times: times });
  if (error) throw error;
}

async function loadGuaranteeMisses(playerId: string, caseKey: string): Promise<number> {
  const { data, error } = await supabase
    .from("player_case_guarantees")
    .select("misses")
    .eq("player_id", playerId)
    .eq("case_key", caseKey)
    .maybeSingle();
  if (error) throw error;
  return data?.misses ?? 0;
}

async function saveGuaranteeMisses(playerId: string, caseKey: string, misses: number) {
  const { error } = await supabase
    .from("player_case_guarantees")
    .upsert(
      { player_id: playerId, case_key: caseKey, misses, updated_at: new Date().toISOString() },
      { onConflict: "player_id,case_key" },
    );
  if (error) throw error;
}

async function loadGuarantees(playerId: string): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from("player_case_guarantees")
    .select("case_key, misses")
    .eq("player_id", playerId);
  if (error) throw error;
  const missesByCase = new Map((data ?? []).map((row) => [row.case_key, row.misses]));
  return Object.fromEntries(
    CASES.filter((caseView) => caseView.guaranteed).map((caseView) => [
      caseView.key,
      GUARANTEE_LENGTH - (missesByCase.get(caseView.key) ?? 0),
    ]),
  );
}

async function loadLoot(playerId: string) {
  const { data, error } = await supabase
    .from("loot_items")
    .select(LOOT_COLUMNS)
    .eq("player_id", playerId)
    .order("found_at", { ascending: false });
  if (error) throw error;
  return data as LootRow[];
}

async function loadDeposits24h(playerId: string): Promise<number> {
  const { data, error } = await supabase
    .from("deal_tickets")
    .select("amount")
    .eq("player_id", playerId)
    .eq("kind", "deposit")
    .eq("status", "completed")
    .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  if (error) throw error;
  return roundGold((data ?? []).reduce((total, row) => total + (row.amount ?? 0), 0));
}

async function loadLastDepositCaseOpenAt(playerId: string, caseKey: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("player_deposit_case_opens")
    .select("opened_at")
    .eq("player_id", playerId)
    .eq("case_key", caseKey)
    .maybeSingle();
  if (error) throw error;
  return data?.opened_at ?? null;
}

async function saveDepositCaseOpen(playerId: string, caseKey: string) {
  const { error } = await supabase
    .from("player_deposit_case_opens")
    .upsert(
      { player_id: playerId, case_key: caseKey, opened_at: new Date().toISOString() },
      { onConflict: "player_id,case_key" },
    );
  if (error) throw error;
}

async function buildState(player: Player) {
  const [loot, guarantees, ticketsRes, deposits24h, depositOpensRes, trialRes] = await Promise.all([
    loadLoot(player.id),
    loadGuarantees(player.id),
    supabase
      .from("deal_tickets")
      .select("id, number, kind, currency, nickname, location, telegram, phone, bank, deal_time, amount, rub_amount, status, is_premium, created_at")
      .eq("player_id", player.id)
      .order("created_at", { ascending: false })
      .limit(20),
    loadDeposits24h(player.id),
    supabase.from("player_deposit_case_opens").select("case_key, opened_at").eq("player_id", player.id),
    supabase
      .from("trial_runs")
      .select("id, stake, level, multiplier, status, payout, created_at, updated_at, finished_at")
      .eq("player_id", player.id)
      .maybeSingle(),
  ]);
  if (ticketsRes.error) throw ticketsRes.error;
  if (depositOpensRes.error) throw depositOpensRes.error;
  if (trialRes.error) throw trialRes.error;
  const depositOpens: Record<string, string> = Object.fromEntries(
    (depositOpensRes.data ?? []).map((row) => [row.case_key, row.opened_at]),
  );

  return {
    token: player.token,
    playerId: player.player_number,
    nickname: player.nickname,
    nicknameEmoji: player.is_neutralized ? null : player.nickname_emoji,
    nicknameColor: player.is_neutralized ? null : player.nickname_color,
    email: player.email,
    password_hash: player.password_hash,
    avatarData: player.avatar_data,
    profileFrame: player.is_neutralized ? null : player.profile_frame,
    subscriptionTier: player.subscription_tier,
    subscriptionUntil: player.subscription_until,
    tariffs: TARIFFS,
    gold: player.gold,
    stars: player.stars,
    neutralized: player.is_neutralized === true,
    searches: player.searches,
    lastFreeCaseAt: player.last_free_case_at,
    serverTime: new Date().toISOString(),
    xp: player.xp,
    rank: computeRank(player.xp),
    guarantees,
    loot,
    tickets: ticketsRes.data,
    deposits24h,
    depositCaseOpens: depositOpens,
    trial: trialRes.data,
    cases: CASES,
    freeCase: FREE_CASE,
  };
}

async function handleState(body: { token?: unknown; deviceId?: unknown }) {
  const deviceId = typeof body.deviceId === "string" && body.deviceId.length > 0 ? body.deviceId : null;

  if (deviceId) {
    const { data: bannedByDevice } = await supabase
      .from("players")
      .select("id")
      .eq("device_id", deviceId)
      .eq("is_banned", true)
      .limit(1);
    if (bannedByDevice && bannedByDevice.length > 0) throw new BannedError("Вы заблокированы администратором.");
  }

  let player = await loadPlayerByToken(body.token);
  if (!player) {
    const { data, error } = await supabase
      .from("players")
      .insert({ gold: START_GOLD, device_id: deviceId })
      .select(PLAYER_COLUMNS)
      .single();
    if (error) throw error;
    player = data;
  }
  if (player.is_banned) throw new BannedError("Вы заблокированы администратором.");
  if (player.is_neutralized && (player.profile_frame !== null || player.nickname_emoji !== null || player.nickname_color !== null)) {
    const { error: resetError } = await supabase
      .from("players")
      .update({ profile_frame: null, nickname_emoji: null, nickname_color: null })
      .eq("id", player.id);
    if (resetError) throw resetError;
    player = { ...player, profile_frame: null, nickname_emoji: null, nickname_color: null };
  }
  return json(await buildState(player));
}

function parseNickname(value: unknown): string {
  if (typeof value !== "string") throw new BadRequest("Укажите ник (от 1 до 24 символов).");
  const nickname = value.trim();
  if (nickname.length === 0 || nickname.length > NICKNAME_MAX_LENGTH) {
    throw new BadRequest("Укажите ник (от 1 до 24 символов).");
  }
  if (!NICKNAME_PATTERN.test(nickname)) {
    throw new BadRequest("Ник может содержать только буквы, цифры, пробелы, _ и -.");
  }
  return nickname;
}

async function handleSetNickname(body: { token?: unknown; nickname?: unknown }) {
  const nickname = parseNickname(body.nickname);
  const player = await loadPlayerByToken(body.token);
  if (!player) throw new BadRequest("Игрок не найден. Обновите страницу.");
  if (player.nickname) throw new BadRequest("Ник уже выбран и не может быть изменен.");
  if (await isNameTaken("nickname", nickname)) throw new BadRequest("Этот ник уже занят. Выберите другой.");

  const { data: claimed, error: claimError } = await supabase
    .from("players")
    .update({ nickname })
    .eq("id", player.id)
    .is("nickname", null)
    .select("id")
    .maybeSingle();
  if (claimError) throw claimError;
  if (!claimed) throw new BadRequest("Ник уже выбран и не может быть изменен.");

  const { error: spendingError } = await supabase
    .from("player_spending")
    .insert({ player_id: player.id, display_name: nickname, total_spent: 0 });
  if (spendingError) throw spendingError;

  return json(await buildState({ ...player, nickname }));
}

const PROFILE_IMAGE_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const PROFILE_IMAGE_MAX_LENGTH = 700000;

function parseProfileImage(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > PROFILE_IMAGE_MAX_LENGTH || !PROFILE_IMAGE_PATTERN.test(value)) {
    throw new BadRequest("Выберите изображение JPG, PNG или WEBP размером до 512 КБ.");
  }
  return value;
}

function parseNicknameEmoji(value: unknown): NicknameEmoji | null {
  if (value === null || value === undefined || value === "") return null;
  const allowed: NicknameEmoji[] = ["star", "crown", "cat", "duck", "diamond"];
  if (typeof value !== "string" || !allowed.includes(value as NicknameEmoji)) {
    throw new BadRequest("Выберите доступный смайлик.");
  }
  return value as NicknameEmoji;
}

const NICKNAME_COLORS: NicknameColor[] = ["green", "yellow", "blue", "red", "purple", "gray", "rainbow", "fire", "cosmic", "frost", "toxic", "void", "blood", "gold", "neon", "shadow", "electric", "crystal", "ghost", "sand", "rose", "emerald", "aurora"];

const MAX_NICKNAME_COLORS: NicknameColor[] = ["fire", "cosmic", "frost", "toxic", "void", "blood", "gold", "neon", "shadow", "electric", "crystal", "ghost", "sand", "rose", "emerald", "aurora"];

// Subscription levels in ascending order; tier names match the TARIFFS keys.
const TIER_LEVELS: Record<string, number> = { plus_silver: 1, plus_gold: 2, plus_platinum: 3 };

function parseNicknameColor(value: unknown): NicknameColor | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !NICKNAME_COLORS.includes(value as NicknameColor)) {
    throw new BadRequest("Выберите доступный цвет ника.");
  }
  return value as NicknameColor;
}

function activeTierLevel(player: Player): number {
  if (!player.subscription_tier || !player.subscription_until) return 0;
  if (new Date(player.subscription_until).getTime() <= Date.now()) return 0;
  return TIER_LEVELS[player.subscription_tier] ?? 0;
}

const EMOJI_MIN_TIER: Record<string, number> = { star: 1, diamond: 2, crown: 3 };

async function handleUpdateProfile(body: { token?: unknown; avatarData?: unknown; profileFrame?: unknown; nicknameEmoji?: unknown; nicknameColor?: unknown }) {
  const player = await requirePlayer(body.token);
  const avatarData = parseProfileImage(body.avatarData);
  const profileFrame = parseProfileFrame(body.profileFrame);
  const nicknameEmoji = parseNicknameEmoji(body.nicknameEmoji);
  const nicknameColor = parseNicknameColor(body.nicknameColor);

  const tierLevel = activeTierLevel(player);
  if (nicknameEmoji) {
    const minTier = EMOJI_MIN_TIER[nicknameEmoji] ?? 0;
    if (minTier > tierLevel) {
      throw new BadRequest("Этот смайлик доступен только с активной подпиской.");
    }
  }
  if (nicknameColor) {
    if (nicknameColor === "rainbow" ? tierLevel < 2 : tierLevel < 1) {
      throw new BadRequest("Цвет ника доступен только с активной подпиской.");
    }
    if (MAX_NICKNAME_COLORS.includes(nicknameColor) && tierLevel < 3) {
      throw new BadRequest("Этот вариант ника доступен только с подпиской MAX.");
    }
  }

  const { error } = await supabase
    .from("players")
    .update({ avatar_data: avatarData, profile_frame: profileFrame, nickname_emoji: nicknameEmoji, nickname_color: nicknameColor })
    .eq("id", player.id);
  if (error) throw error;
  return json(await buildState({ ...player, avatar_data: avatarData, profile_frame: profileFrame, nickname_emoji: nicknameEmoji, nickname_color: nicknameColor }));
}
function parseProfileFrame(value: unknown): ProfileFrame | null {
  if (value === null || value === undefined || value === "") return null;
  if (value !== "bronze" && value !== "silver" && value !== "gold" && value !== "elite_gold" && value !== "diamond" && value !== "platinum" && value !== "titanium" && value !== "ruby" && value !== "malachite" && value !== "galactic") {
    throw new BadRequest("Некорректная рамка профиля.");
  }
  return value;
}

function parseCaseCount(value: unknown, maxCases: number): number {
  if (value === undefined) return 1;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > maxCases) {
    throw new BadRequest(`Можно открыть от 1 до ${maxCases} кейсов за раз.`);
  }
  return value;
}

async function handleOpenCase(body: { token?: unknown; caseKey?: unknown; count?: unknown }) {
  const player = await requirePlayer(body.token);
  requireNotNeutralized(player);
  const caseView = findCase(body.caseKey);
  if (!caseView) throw new BadRequest("Кейс не найден.");
  if (!caseView.available) throw new BadRequest("Этот кейс пока недоступен.");
  if (caseView.category === "deposit") {
    const requirement = caseView.depositRequirement ?? 0;
    const deposits24h = await loadDeposits24h(player.id);
    if (deposits24h < requirement) {
      throw new BadRequest(`Кейс доступен при пополнении от ${requirement} голды за последние 24 часа.`);
    }
    const lastOpenAt = await loadLastDepositCaseOpenAt(player.id, caseView.key);
    if (lastOpenAt) {
      const elapsed = Date.now() - new Date(lastOpenAt).getTime();
      if (elapsed < DEPOSIT_CASE_COOLDOWN_MS) {
        const remaining = Math.ceil((DEPOSIT_CASE_COOLDOWN_MS - elapsed) / 1000);
        throw new BadRequest(`Этот кейс можно открыть раз в 24 часа. Осталось: ${remaining} сек.`);
      }
    }
  }
  const maxCases = caseView.key === "farm-tykvy" ? MAX_FARM_CASES_PER_OPEN : MAX_CASES_PER_OPEN;
  const count = parseCaseCount(body.count, maxCases);
  const totalPrice = roundGold(caseView.price * count);
  if (player.gold < totalPrice) throw new BadRequest("Недостаточно голды для открытия кейсов.");

  const guaranteed = caseView.guaranteed;
  let misses = guaranteed ? await loadGuaranteeMisses(player.id, caseView.key) : 0;
  let freeOpens = 0;
  const drops: CaseDrop[] = [];
  for (let opened = 0; opened < count; opened++) {
    // Вместо принудительного легендарного дропа счётчик гарантии даёт
    // бесплатное открытие этого же кейса.
    const freeOpen = guaranteed && misses >= GUARANTEE_LENGTH - 1;
    if (freeOpen) freeOpens++;
    const drop = rollCaseDrop(caseView.key, randomInt);
    drops.push(drop);
    if (guaranteed) {
      misses = GUARANTEE_RESET_RARITIES.includes(drop.rarity) ? 0 : freeOpen ? 1 : misses + 1;
    }
  }
  const freeGold = roundGold(caseView.price * freeOpens);
  const isAutoSold = (drop: CaseDrop) => drop.imageKey === AUTO_SOLD_BERRY_KEY;
  const isStarDrop = (drop: CaseDrop) => drop.rewardType === "stars";
  // В «Звёздном» звёзды падают в инвентарь предметами — их можно продать за голду 1:1.
  const keepStarItems = caseView.key === "case31-blue";
  const autoSoldGold = roundGold(sumValues(drops.filter(isAutoSold)));
  const earnedStars = keepStarItems ? 0 : Math.round(sumValues(drops.filter(isStarDrop)));
  let keptRows: Record<string, unknown>[] = [];
  const keptDrops = drops.filter((drop) => !isAutoSold(drop) && (!isStarDrop(drop) || keepStarItems));
  if (keptDrops.length > 0) {
    const { data, error: insertError } = await supabase
      .from("loot_items")
      .insert(
        keptDrops.map((drop) => ({
          player_id: player.id,
          name: drop.name,
          value: drop.value,
          image_key: drop.imageKey,
          rarity: drop.rarity,
          level: drop.level,
          reward_type: drop.rewardType,
        })),
      )
      .select(LOOT_COLUMNS);
    if (insertError) throw insertError;
    keptRows = data ?? [];
  }
  let keptIndex = 0;
  const finds = drops.map((drop) =>
    isAutoSold(drop)
      ? { id: null, name: drop.name, value: drop.value, image_key: drop.imageKey, rarity: drop.rarity, level: drop.level, reward_type: drop.rewardType, found_at: null, autoSold: true }
      : isStarDrop(drop) && !keepStarItems
        ? { id: null, name: drop.name, value: drop.value, image_key: drop.imageKey, rarity: drop.rarity, level: 1, reward_type: drop.rewardType, found_at: null, autoSold: false }
        : { ...keptRows[keptIndex++], autoSold: false },
  );

  const xpReward = caseXpReward(caseView.price) * count;
  const oldRankIndex = computeRank(player.xp).index;
  const newXp = player.xp + xpReward;
  const newRankIndex = computeRank(newXp).index;
  const rankUp = newRankIndex > oldRankIndex;

  const { error: updateError } = await supabase
    .from("players")
    .update({
      gold: roundGold(player.gold - totalPrice + freeGold + autoSoldGold),
      stars: player.stars + earnedStars,
      searches: player.searches + count,
      xp: newXp,
    })
    .eq("id", player.id);
  if (updateError) throw updateError;

  if (guaranteed) await saveGuaranteeMisses(player.id, caseView.key, misses);
  if (caseView.category === "deposit") await saveDepositCaseOpen(player.id, caseView.key);
  await recordCaseOpening(player.id, caseView.key, count);
  await recordSpending(player.id, totalPrice);
  await recordBestDrop(player.id, drops);

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during case opening");
  const result: Record<string, unknown> = { ...(await buildState(refreshed)), finds };
  if (rankUp) {
    result.rankUp = { fromIndex: oldRankIndex, toIndex: newRankIndex };
  }
  return json(result);
}

type TrialRunRpc = {
  status: "active" | "won" | "lost";
  level: number;
  multiplier: number;
  payout: number;
};

function mapTrialRpcError(message: string): BadRequest | null {
  const knownMessages = [
    "Некорректная ставка.",
    "Игрок не найден.",
    "Сначала завершите текущий забег.",
    "Недостаточно голды для ставки.",
    "Некорректная дверь.",
    "Активный забег не найден.",
  ];
  return knownMessages.includes(message) ? new BadRequest(message) : null;
}

async function handleTrialStart(body: { token?: unknown; stake?: unknown }) {
  const player = await requirePlayer(body.token);
  if (!isMoneyAmount(body.stake) || body.stake < 1 || body.stake > 100000) {
    throw new BadRequest("Ставка должна быть от 1 до 100000 голды.");
  }
  const { error } = await supabase.rpc("start_trial_run", { p_player_id: player.id, p_stake: body.stake });
  if (error) throw mapTrialRpcError(error.message) ?? new Error("Trial start failed");
  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during trial start");
  return json(await buildState(refreshed));
}

async function handleTrialPick(body: { token?: unknown; door?: unknown }) {
  const player = await requirePlayer(body.token);
  if (typeof body.door !== "number" || !Number.isInteger(body.door) || body.door < 0 || body.door > 2) {
    throw new BadRequest("Выберите одну из трех дверей.");
  }
  const { data, error } = await supabase.rpc("pick_trial_door", { p_player_id: player.id, p_door: body.door });
  if (error) throw mapTrialRpcError(error.message) ?? new Error("Trial pick failed");
  const run = data as TrialRunRpc | null;
  if (!run || !["active", "won", "lost"].includes(run.status)) throw new Error("Invalid trial result");
  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during trial pick");
  return json({
    ...(await buildState(refreshed)),
    trialResult: {
      correct: run.status !== "lost",
      status: run.status,
      level: run.level,
      multiplier: run.multiplier,
      payout: run.payout,
    },
  });
}

const FREE_CASE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

async function handleOpenFreeCase(body: { token?: unknown }) {
  const player = await requirePlayer(body.token);
  requireNotNeutralized(player);

  // Server-side cooldown check using the server's clock, not the client's.
  // This prevents time manipulation on the client from bypassing the 24h limit.
  const now = Date.now();
  if (player.last_free_case_at) {
    const elapsed = now - new Date(player.last_free_case_at).getTime();
    if (elapsed < FREE_CASE_COOLDOWN_MS) {
      const remaining = Math.ceil((FREE_CASE_COOLDOWN_MS - elapsed) / 1000);
      throw new BadRequest(`Бесплатный кейс можно открыть раз в 24 часа. Осталось: ${remaining} сек.`);
    }
  }

  const drop = rollCaseDrop(FREE_CASE_DEF.key, randomInt);
  await recordBestDrop(player.id, [drop]);
  const { data: found, error: insertError } = await supabase
    .from("loot_items")
    .insert({
      player_id: player.id,
      name: drop.name,
      value: drop.value,
      image_key: drop.imageKey,
      rarity: drop.rarity,
      level: drop.level,
      reward_type: drop.rewardType,
    })
    .select(LOOT_COLUMNS);
  if (insertError) throw insertError;

  const xpReward = caseXpReward(FREE_CASE_DEF.price);
  const oldRankIndex = computeRank(player.xp).index;
  const newXp = player.xp + xpReward;
  const newRankIndex = computeRank(newXp).index;
  const rankUp = newRankIndex > oldRankIndex;

  const { error: updateError } = await supabase
    .from("players")
    .update({
      last_free_case_at: new Date().toISOString(),
      searches: player.searches + 1,
      xp: newXp,
    })
    .eq("id", player.id);
  if (updateError) throw updateError;

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during free case opening");
  const result: Record<string, unknown> = { ...(await buildState(refreshed)), finds: found };
  if (rankUp) {
    result.rankUp = { fromIndex: oldRankIndex, toIndex: newRankIndex };
  }
  return json(result);
}

async function handleSellAll(body: { token?: unknown }) {
  const player = await requirePlayer(body.token);

  const { data: sold, error: deleteError } = await supabase
    .from("loot_items")
    .delete()
    .eq("player_id", player.id)
    .in("reward_type", ["gold", "stars"])
    .select("value, reward_type");
  if (deleteError) throw deleteError;
  if (!sold || sold.length === 0) throw new BadRequest("В инвентаре нет предметов для продажи.");

  const newGold = roundGold(player.gold + sumValues(sold));
  const { error: goldError } = await supabase.from("players").update({ gold: newGold }).eq("id", player.id);
  if (goldError) throw goldError;

  return json(await buildState({ ...player, gold: newGold }));
}

async function handleExchangeStars(body: { token?: unknown; amount?: unknown }) {
  const player = await requirePlayer(body.token);
  const amount = parseStarAmount(body.amount, player.stars);
  const nextStars = player.stars - amount;
  const nextGold = roundGold(player.gold + amount * STAR_TO_GOLD);
  const { error } = await supabase.from("players").update({ stars: nextStars, gold: nextGold }).eq("id", player.id);
  if (error) throw error;
  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during star exchange");
  return json(await buildState(refreshed));
}

async function handleExchangePremium(body: { token?: unknown; itemId?: unknown }) {
  const player = await requirePlayer(body.token);
  if (!isUuid(body.itemId)) throw new BadRequest("Некорректная награда.");
  const { data: item, error: loadError } = await supabase
    .from("loot_items")
    .select("id, image_key, reward_type")
    .eq("id", body.itemId)
    .eq("player_id", player.id)
    .maybeSingle();
  if (loadError) throw loadError;
  if (!item || item.reward_type !== "premium" || !item.image_key || PREMIUM_EXCHANGE_RATES[item.image_key] === undefined) {
    throw new BadRequest("Награда не найдена в вашем инвентаре.");
  }
  const exchangeGold = PREMIUM_EXCHANGE_RATES[item.image_key];
  const { error: deleteError } = await supabase.from("loot_items").delete().eq("id", item.id).eq("player_id", player.id);
  if (deleteError) throw deleteError;
  const nextGold = roundGold(player.gold + exchangeGold);
  const { error: goldError } = await supabase.from("players").update({ gold: nextGold }).eq("id", player.id);
  if (goldError) throw goldError;
  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during Premium exchange");
  return json(await buildState(refreshed));
}

async function handleSell(body: { token?: unknown; itemId?: unknown }) {
  const player = await requirePlayer(body.token);
  if (!isUuid(body.itemId)) throw new BadRequest("Некорректный предмет.");

  const { data: sold, error: deleteError } = await supabase
    .from("loot_items")
    .delete()
    .eq("id", body.itemId)
    .eq("player_id", player.id)
    .select("value, reward_type")
    .maybeSingle();
  if (deleteError) throw deleteError;
  if (!sold) throw new BadRequest("Предмет не найден в вашем инвентаре.");
  if (sold.reward_type !== "gold" && sold.reward_type !== "stars") throw new BadRequest("Эту награду нельзя продать за голду.");

  const { error: goldError } = await supabase
    .from("players")
    .update({ gold: roundGold(player.gold + sold.value) })
    .eq("id", player.id);
  if (goldError) throw goldError;

  return json(await buildState({ ...player, gold: roundGold(player.gold + sold.value) }));
}

type ContractInput = {
  itemId: string;
  extraItemIds: string[];
  goldAmount: number;
  targetValue: number;
};

function parseContractInput(body: Record<string, unknown>): ContractInput {
  const { itemId, extraItemIds, goldAmount, targetValue } = body;
  if (!isUuid(itemId)) throw new BadRequest("Выберите предмет для контракта.");
  if (!Array.isArray(extraItemIds) || !extraItemIds.every(isUuid)) {
    throw new BadRequest("Некорректный список предметов.");
  }
  const unique = new Set(extraItemIds);
  if (unique.size !== extraItemIds.length || unique.has(itemId)) {
    throw new BadRequest("Один и тот же предмет нельзя добавить дважды.");
  }
  if (unique.size > MAX_EXTRA_ITEMS) {
    throw new BadRequest(`Можно добавить не больше ${MAX_EXTRA_ITEMS} предметов.`);
  }
  if (!isMoneyAmount(goldAmount) || goldAmount < 0) {
    throw new BadRequest("Некорректное количество голды.");
  }
  if (typeof targetValue !== "number" || !isMoneyAmount(targetValue) || targetValue <= 0) {
    throw new BadRequest("Укажите корректную стоимость улучшения.");
  }
  return { itemId, extraItemIds, goldAmount, targetValue };
}

async function loadOwnedItems(playerId: string, ids: string[]) {
  const { data, error } = await supabase
    .from("loot_items")
    .select(LOOT_COLUMNS)
    .eq("player_id", playerId)
    .in("id", ids);
  if (error) throw error;
  if (data.length !== ids.length) throw new BadRequest("Предмет не найден в вашем инвентаре.");
  return data as LootRow[];
}

async function validateContract(player: Player, input: ContractInput) {
  if (input.goldAmount > player.gold) throw new BadRequest("Недостаточно голды на балансе.");

  const items = await loadOwnedItems(player.id, [input.itemId, ...input.extraItemIds]);
  if (items.some((owned) => owned.reward_type !== "gold")) {
    throw new BadRequest("Звёзды и Telegram Premium нельзя использовать в контракте.");
  }
  const item = items.find((owned) => owned.id === input.itemId)!;
  const extras = items.filter((owned) => owned.id !== input.itemId);

  const inputTotal = item.value + sumValues(extras) + input.goldAmount;
  if (input.targetValue <= inputTotal) {
    throw new BadRequest(`Стоимость контракта должна быть выше ${inputTotal}. Выберите более высокое улучшение.`);
  }
  // Попытка улучшить предмет более чем в 30 раз: шанс нулевой, контракт не играет.
  if (input.targetValue > inputTotal * 30) {
    return { item, extras, displayChance: 0, rollChance: 0 };
  }

  const displayChance = Math.min(DISPLAY_MAX_CHANCE, Math.max(1, Math.round((inputTotal / input.targetValue) * 100)));
  const rollCap = inputTotal < SMALL_CONTRACT_TOTAL_LIMIT ? ROLL_MAX_CHANCE_SMALL : ROLL_MAX_CHANCE;
  const rollChance = Math.min(rollCap, displayChance);
  return { item, extras, displayChance, rollChance };
}

async function handleContractPreview(body: Record<string, unknown>) {
  const player = await requirePlayer(body.token);
  requireNotNeutralized(player);
  const input = parseContractInput(body);
  const { displayChance } = await validateContract(player, input);
  return json({ chance: displayChance });
}

async function handleContract(body: Record<string, unknown>) {
  const player = await requirePlayer(body.token);
  requireNotNeutralized(player);
  const input = parseContractInput(body);
  const { item, extras, displayChance, rollChance } = await validateContract(player, input);
  if (rollChance === 0) {
    throw new BadRequest("Шанс контракта нулевой: стоимость улучшения слишком высокая.");
  }

  const won = randomInt(1000) < rollChance * 10;
  const rescueReward = !won && item.value > RESCUE_ITEM_VALUE_THRESHOLD
    ? roundGold(item.value * RESCUE_REWARD_RATE)
    : 0;
  const extraIds = extras.map((extra) => extra.id);

  if (won) {
    const { error } = await supabase
      .from("loot_items")
      .update({ name: `${input.targetValue} голды`, value: input.targetValue })
      .eq("id", item.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("loot_items").delete().eq("id", item.id);
    if (error) throw error;
  }

  if (extraIds.length > 0) {
    const { error } = await supabase.from("loot_items").delete().in("id", extraIds);
    if (error) throw error;
  }

  const contractTotal = item.value + sumValues(extras) + input.goldAmount;
  const { error: goldError } = await supabase
    .from("players")
    .update({ gold: roundGold(player.gold - input.goldAmount + rescueReward), xp: player.xp + Math.round(contractTotal / 2) })
    .eq("id", player.id);
  if (goldError) throw goldError;

  await recordSpending(player.id, input.goldAmount);

  const { error: historyError } = await supabase.from("contract_tickets").insert({
    player_id: player.id,
    item_name: item.name,
    item_value: item.value,
    target_value: input.targetValue,
    chance: displayChance,
    result: won ? "won" : "lost",
  });
  if (historyError) throw historyError;

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during contract");
  return json({
    ...(await buildState(refreshed)),
    contract: { won, chance: displayChance, target: input.targetValue, rescueReward },
  });
}

const GOLD_PER_RUB = 2.5;

type TicketFields = {
  nickname?: string;
  location?: string;
  telegram?: string;
  phone?: string;
  bank?: string;
  amount: number;
  rub_amount: number | null;
};

function parseRequiredText(value: unknown, maxLength: number, message: string): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > maxLength) {
    throw new BadRequest(message);
  }
  return value.trim();
}

function parseGoldDetails(body: Record<string, unknown>) {
  return {
    nickname: parseRequiredText(body.nickname, 32, "Укажите ник (от 1 до 32 символов)."),
    location: parseRequiredText(body.location, 64, "Укажите локацию (от 1 до 64 символов)."),
    telegram: parseRequiredText(body.telegram, 64, "Укажите юз телеграм (от 1 до 64 символов)."),
  };
}

function parseRubTelegram(body: Record<string, unknown>) {
  return parseRequiredText(body.telegram, 64, "Укажите юз телеграм (от 1 до 64 символов).");
}

function parseRubWithdrawDetails(body: Record<string, unknown>) {
  const phone = parseRequiredText(body.phone, 20, "Укажите номер телефона.");
  if (!/^\+?[0-9 ()-]{5,20}$/.test(phone)) throw new BadRequest("Укажите номер телефона.");
  return {
    phone,
    bank: parseRequiredText(body.bank, 64, "Укажите банк (от 1 до 64 символов)."),
  };
}

function parseRubAmount(body: Record<string, unknown>): number {
  const { rubAmount } = body;
  if (!isMoneyAmount(rubAmount) || rubAmount <= 0) {
    throw new BadRequest("Укажите сумму в рублях.");
  }
  if (rubAmount < MIN_DEPOSIT_RUB) {
    throw new BadRequest(`Минимальная сумма пополнения — ${MIN_DEPOSIT_RUB} ₽.`);
  }
  return rubAmount;
}

function goldToRub(gold: number) {
  return roundGold(gold / GOLD_PER_RUB);
}

function rubToGold(rub: number) {
  return roundGold(rub * GOLD_PER_RUB);
}

function parseDepositAmount(body: Record<string, unknown>): number {
  const { amount } = body;
  if (!isMoneyAmount(amount) || amount <= 0) {
    throw new BadRequest("Укажите сумму голды.");
  }
  if (amount < MIN_DEPOSIT_GOLD) {
    throw new BadRequest(`Минимальная сумма пополнения — ${MIN_DEPOSIT_GOLD} голды.`);
  }
  return amount;
}

function parseStarAmount(value: unknown, available: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > available) {
    throw new BadRequest("Укажите корректное количество звёзд.");
  }
  if (value < 50 && value !== 15 && value !== 25) {
    throw new BadRequest("При выводе меньше 50 звёзд доступны только суммы 15 и 25 звёзд.");
  }
  return value;
}

function parseItemIds(body: Record<string, unknown>): string[] {
  const { itemIds } = body;
  if (!Array.isArray(itemIds) || itemIds.length === 0 || !itemIds.every(isUuid)) {
    throw new BadRequest("Выберите предметы для вывода.");
  }
  if (new Set(itemIds).size !== itemIds.length) {
    throw new BadRequest("Один и тот же предмет нельзя выбрать дважды.");
  }
  return itemIds;
}

type TicketNotice = {
  number: number;
  kind: "withdraw" | "deposit";
  currency: "gold" | "rub" | "stars";
  nickname: string | null;
  location: string | null;
  telegram: string | null;
  phone: string | null;
  bank: string | null;
  amount: number;
  rub_amount: number | null;
  is_premium: boolean;
};

const TICKET_NOTICE_COLUMNS = "number, kind, currency, nickname, location, telegram, phone, bank, amount, rub_amount, is_premium";

async function notifyAdminTicket(ticket: TicketNotice, itemNames: string[]) {
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!botToken || !chatId) return;

  const isRub = ticket.currency === "rub";
  const isStars = ticket.currency === "stars";
  const lines = [
    `Новый тикет №${ticket.number}: ${ticket.kind === "withdraw" ? "вывод" : "пополнение"} ${isRub ? "за рубли" : isStars ? "звёзд" : "голды"}${ticket.is_premium ? " [ПРЕМИУМ]" : ""}`,
    isRub ? `Сумма: ${ticket.rub_amount} ₽ (${ticket.amount} голды)` : isStars ? `Сумма: ${ticket.amount} звёзд` : `Сумма: ${ticket.amount} голды`,
  ];
  if (isRub && ticket.kind === "withdraw") {
    lines.push(`Телефон: ${ticket.phone}`, `Банк: ${ticket.bank}`);
  } else {
    if (ticket.nickname) lines.push(`Ник: ${ticket.nickname}`);
    if (ticket.location) lines.push(`Локация: ${ticket.location}`);
  }
  if (ticket.telegram) lines.push(`Юз телеграм: ${ticket.telegram}`);
  if (itemNames.length > 0) lines.push(`Предметы: ${itemNames.join(", ")}`);

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: lines.join("\n") }),
    });
    if (!response.ok) console.error("Telegram notification failed", response.status);
  } catch (err) {
    console.error("Telegram notification failed", err);
  }
}

async function handleRedeemPromoCode(body: { token?: unknown; code?: unknown }) {
  const player = await requirePlayer(body.token);
  if (typeof body.code !== "string" || body.code.trim().length === 0 || body.code.trim().length > 40) {
    throw new BadRequest("Введите промокод.");
  }

  const { error } = await supabase.rpc("redeem_promo_code", {
    p_player_id: player.id,
    p_code: body.code,
  });
  if (error) {
    throw new BadRequest("Промокод недействителен или уже использован.");
  }

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during promo redemption");
  return json({ ...(await buildState(refreshed)), promoReward: PROMO_REWARD });
}

async function handleCreateTicket(body: Record<string, unknown>) {
  const player = await requirePlayer(body.token);
  requireNotNeutralized(player);
  const { kind, currency } = body;
  if (kind !== "withdraw" && kind !== "deposit") throw new BadRequest("Выберите тип тикета.");
  if (currency !== "gold" && currency !== "rub" && currency !== "stars") throw new BadRequest("Выберите валюту.");
  if (kind === "deposit" && currency === "stars") throw new BadRequest("Звёзды нельзя пополнять.");
  const isRub = currency === "rub";
  const isStars = currency === "stars";

  let fields: TicketFields;
  let items: LootRow[] = [];

  if (kind === "deposit") {
    if (isRub) {
      const rubAmount = parseRubAmount(body);
      fields = { telegram: parseRubTelegram(body), amount: rubToGold(rubAmount), rub_amount: rubAmount };
    } else {
      fields = { ...parseGoldDetails(body), amount: parseDepositAmount(body), rub_amount: null };
    }
  } else if (isStars) {
    fields = { telegram: parseRubTelegram(body), amount: parseStarAmount(body.amount, player.stars), rub_amount: null };
  } else {
    const details = isRub ? parseRubWithdrawDetails(body) : parseGoldDetails(body);
    items = await loadOwnedItems(player.id, parseItemIds(body));
    if (items.some((row) => row.reward_type !== "gold" || row.value < MIN_WITHDRAW_ITEM_VALUE)) {
      throw new BadRequest("Выводить можно только обычные предметы за голду.");
    }
    const goldTotal = sumValues(items);
    if (goldTotal < MIN_WITHDRAW) {
      throw new BadRequest(`Минимальная сумма вывода — ${MIN_WITHDRAW} голды.`);
    }
    fields = { ...details, amount: goldTotal, rub_amount: isRub ? goldToRub(goldTotal) : null };
  }

  const { data: ticket, error } = await supabase
    .from("deal_tickets")
    .insert({
      player_id: player.id,
      kind,
      currency,
      nickname: fields.nickname ?? null,
      location: fields.location ?? null,
      telegram: fields.telegram ?? null,
      phone: fields.phone ?? null,
      bank: fields.bank ?? null,
      amount: fields.amount,
      rub_amount: fields.rub_amount,
      held_items: items.map((row) => ({ ...row, player_id: player.id })),
    })
    .select(TICKET_NOTICE_COLUMNS)
    .single();
  if (error) throw error;
  await notifyAdminTicket(
    ticket as TicketNotice,
    items.map((row) => row.name),
  );

  if (kind === "withdraw" && isStars) {
    const { data: updated, error: starsError } = await supabase
      .from("players")
      .update({ stars: player.stars - fields.amount })
      .eq("id", player.id)
      .gte("stars", fields.amount)
      .select("id")
      .maybeSingle();
    if (starsError) throw starsError;
    if (!updated) throw new BadRequest("Недостаточно звёзд на балансе.");
  } else if (kind === "withdraw") {
    const { error: deleteError } = await supabase
      .from("loot_items")
      .delete()
      .in("id", items.map((row) => row.id));
    if (deleteError) throw deleteError;
  }

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared after ticket creation");
  return json(await buildState(refreshed));
}

const PREMIUM_PRICE = 500;

async function handleBuyTariff(body: { token?: unknown; tariffKey?: unknown }) {
  const player = await requirePlayer(body.token);
  if (typeof body.tariffKey !== "string" || !TARIFFS.some((entry) => entry.key === body.tariffKey)) {
    throw new BadRequest("Тариф не найден.");
  }

  const { data, error } = await supabase.rpc("purchase_player_tariff", {
    p_player_id: player.id,
    p_tariff_key: body.tariffKey,
  });
  if (error) throw error;
  const result = (Array.isArray(data) ? data[0] : data) as { success: boolean; reason: string } | undefined;
  if (!result?.success) {
    if (result?.reason === "insufficient_gold") throw new BadRequest("Недостаточно голды на балансе.");
    if (result?.reason === "not_an_upgrade") throw new BadRequest("Доступно только повышение тарифа.");
    throw new BadRequest("Тариф сейчас недоступен.");
  }

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during tariff purchase");
  return json(await buildState(refreshed));
}

async function handleCancelTariff(body: { token?: unknown }) {
  const player = await requirePlayer(body.token);
  const { data, error } = await supabase.rpc("cancel_player_tariff", { p_player_id: player.id });
  if (error) throw error;
  if (data !== true) throw new BadRequest("Активная подписка не найдена.");

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during tariff cancellation");
  return json(await buildState(refreshed));
}

async function handleMarketState(body: { token?: unknown }) {
  const player = await requirePlayer(body.token);
  return json({ market: await getMarketState(supabase, player.id), gold: player.gold });
}

async function handleMarketBet(body: Record<string, unknown>) {
  const player = await requirePlayer(body.token);
  return json(await placeMarketBet(supabase, player.id, body));
}

async function requirePvpPlayer(body: { token?: unknown }) {
  const player = await requirePlayer(body.token);
  requireNotNeutralized(player);
  return player;
}

async function handlePvpState(body: Record<string, unknown>) {
  const player = await requirePvpPlayer(body);
  if (typeof body.duelId !== "string") throw new BadRequest("Матч не найден.");
  return json({ duel: await getPvpDuelState(supabase, player.id, body.duelId) });
}

async function handlePvpCreate(body: Record<string, unknown>) {
  const player = await requirePvpPlayer(body);
  return json({ duel: await handleCreateDuel(supabase, player.id, body) });
}

async function handlePvpLobbies(body: Record<string, unknown>) {
  const player = await requirePvpPlayer(body);
  return json({ lobbies: await handleListLobbies(supabase, player.id) });
}

async function handlePvpJoin(body: Record<string, unknown>) {
  const player = await requirePvpPlayer(body);
  return json({ duel: await handleJoinLobby(supabase, player.id, body) });
}

async function handlePvpConfirm(body: Record<string, unknown>) {
  const player = await requirePvpPlayer(body);
  const duel = await handleConfirmDuel(supabase, player.id, body);
  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared during pvp confirm");
  return json({ duel, ...(await buildState(refreshed)) });
}

async function handlePvpCancel(body: Record<string, unknown>) {
  const player = await requirePvpPlayer(body);
  const duel = await handleCancelDuel(supabase, player.id, body);
  if (!duel) return json({ duel: null });
  return json({ duel });
}

async function handleCreatePremiumTicket(body: Record<string, unknown>) {
  const player = await requirePlayer(body.token);
  requireNotNeutralized(player);
  if (player.gold < PREMIUM_PRICE) throw new BadRequest("Недостаточно голды для покупки PLUS.");
  const details = parseGoldDetails(body);

  const { data: ticket, error } = await supabase
    .from("deal_tickets")
    .insert({
      player_id: player.id,
      kind: "deposit",
      nickname: details.nickname,
      location: details.location,
      telegram: details.telegram,
      amount: PREMIUM_PRICE,
      is_premium: true,
    })
    .select(TICKET_NOTICE_COLUMNS)
    .single();
  if (error) throw error;
  await notifyAdminTicket(ticket as TicketNotice, []);

  return json(await buildState(player));
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}


function parsePassword(value: unknown): string {
  if (typeof value !== "string" || value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    throw new BadRequest(`Пароль должен быть от ${MIN_PASSWORD_LENGTH} до ${MAX_PASSWORD_LENGTH} символов.`);
  }
  return value;
}

function parseLogin(value: unknown): string {
  if (typeof value !== "string") throw new BadRequest("Укажите логин.");
  const login = value.trim();
  if (login.length < 3 || login.length > 24) {
    throw new BadRequest("Логин должен быть от 3 до 24 символов.");
  }
  if (!NICKNAME_PATTERN.test(login)) {
    throw new BadRequest("Логин может содержать только буквы, цифры, _ и -.");
  }
  return login;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

async function isNameTaken(column: "login" | "nickname", value: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("players")
    .select("id")
    .ilike(column, escapeLike(value))
    .limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

async function handleAuthSignup(body: { deviceId?: unknown; nickname?: unknown; login?: unknown; password?: unknown }) {
  const deviceId = typeof body.deviceId === "string" && body.deviceId.length > 0 ? body.deviceId : null;
  if (!deviceId) throw new BadRequest("Не удалось определить устройство.");

  const nickname = parseNickname(body.nickname);
  const login = parseLogin(body.login);
  const password = parsePassword(body.password);
  const passwordHash = await hashPassword(password);

  if ((await isNameTaken("login", login)) || (await isNameTaken("nickname", login))) {
    throw new BadRequest("Этот логин уже занят. Выберите другой.");
  }
  if (await isNameTaken("nickname", nickname)) {
    throw new BadRequest("Этот ник уже занят. Выберите другой.");
  }

  // Create the player account.
  const { data: newPlayer, error: createError } = await supabase
    .from("players")
    .insert({
      gold: START_GOLD,
      device_id: deviceId,
      login,
      password_hash: passwordHash,
      nickname,
    })
    .select(PLAYER_COLUMNS)
    .single();
  if (createError) throw createError;

  // Create spending leaderboard entry.
  await supabase
    .from("player_spending")
    .insert({ player_id: newPlayer.id, display_name: nickname, total_spent: 0 });

  return json(await buildState(newPlayer));
}

async function handleAuthSignin(body: { deviceId?: unknown; login?: unknown; password?: unknown }) {
  const deviceId = typeof body.deviceId === "string" && body.deviceId.length > 0 ? body.deviceId : null;
  const login = parseLogin(body.login);
  const password = parsePassword(body.password);
  const passwordHash = await hashPassword(password);

  const { data: player, error } = await supabase
    .from("players")
    .select(PLAYER_COLUMNS)
    .ilike("login", escapeLike(login))
    .eq("password_hash", passwordHash)
    .maybeSingle();
  if (error) throw error;
  if (!player) throw new BadRequest("Неверный логин или пароль.");
  if (player.is_banned) throw new BannedError("Вы заблокированы администратором.");
  if (deviceId && player.device_id !== deviceId) {
    await supabase.from("players").update({ device_id: deviceId }).eq("id", player.id);
  }

  return json(await buildState(player));
}

type ShowcaseProduct = {
  id: string;
  title: string;
  price: number;
  image_url: string | null;
  type: string;
};

async function handleShowcaseList() {
  const { data, error } = await supabase
    .from("showcase_products")
    .select("id, title, price, image_url, type")
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return json({ products: (data ?? []) as unknown as ShowcaseProduct[] });
}

async function handleShowcaseBuy(body: { token?: unknown; productId?: unknown; nickname?: unknown; telegram?: unknown }) {
  const player = await requirePlayer(body.token);
  if (!isUuid(body.productId)) throw new BadRequest("Некорректный товар.");

  const { data: product, error: prodError } = await supabase
    .from("showcase_products")
    .select("id, title, price, type, is_active")
    .eq("id", body.productId)
    .maybeSingle();
  if (prodError) throw prodError;
  if (!product || !product.is_active) throw new BadRequest("Товар не найден или недоступен.");

  const price = Number(product.price);
  if (player.gold < price) throw new BadRequest("Недостаточно голды для покупки.");

  const tg = typeof body.telegram === "string" ? body.telegram.trim() : "";
  if (tg.length === 0) throw new BadRequest("Укажите ваш Telegram (например, @username).");

  let nicknameValue: string | null = null;
  if (product.type === "in-game") {
    const nick = typeof body.nickname === "string" ? body.nickname.trim() : "";
    if (nick.length === 0) throw new BadRequest("Укажите ник в игре.");
    nicknameValue = nick;
  }

  const { error: purchaseError } = await supabase
    .from("showcase_purchases")
    .insert({
      product_id: product.id,
      player_id: player.id,
      nickname: nicknameValue,
      telegram: tg,
      price,
      status: "pending",
    });
  if (purchaseError) throw purchaseError;

  const { error: goldError } = await supabase
    .from("players")
    .update({ gold: roundGold(player.gold - price) })
    .eq("id", player.id);
  if (goldError) throw goldError;

  const buyerNick = player.nickname ?? nicknameValue ?? "без ника";
  const message = product.type === "in-game"
    ? `Игрок «${buyerNick}» купил товар «${product.title}» за ${price} голды. Ник: ${nicknameValue}, Telegram: ${tg}`
    : `Игрок «${buyerNick}» купил товар «${product.title}» за ${price} голды. Telegram: ${tg}`;

  await supabase.from("admin_notifications").insert({
    kind: "showcase-purchase",
    message,
    player_nickname: buyerNick,
    product_title: product.title,
  });

  const refreshed = await loadPlayerById(player.id);
  if (!refreshed) throw new Error("Player disappeared after purchase");
  return json(await buildState(refreshed));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;

    const { data: maintenanceRow, error: maintenanceError } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "maintenance")
      .maybeSingle();
    if (maintenanceError) throw maintenanceError;
    const maintenanceValue = maintenanceRow?.value;
    const maintenanceEnabled = Boolean(
      maintenanceValue &&
      typeof maintenanceValue === "object" &&
      !Array.isArray(maintenanceValue) &&
      (maintenanceValue as Record<string, unknown>).enabled === true,
    );
    if (maintenanceEnabled) {
      const actor = await loadPlayerByToken(body.token);
      if (!actor?.is_admin) {
        return json({ error: "Идет технический перерыв. Скоро вернемся!", maintenance: true }, 503);
      }
    }

    const authActions = new Set(["auth-signup", "auth-signin"]);
    if (body.action !== "state" && !authActions.has(body.action)) {
      const player = await loadPlayerByToken(body.token);
      if (player?.is_banned) {
        return json({ error: "Вы заблокированы администратором.", banned: true }, 403);
      }
      if (player?.is_neutralized) {
        throw new NeutralizedError("Аккаунт нейтрализован администратором. Действие недоступно.");
      }
    }

    switch (body.action) {
      case "state":
        return await handleState(body);
      case "set-nickname":
        return await handleSetNickname(body);
      case "update-profile":
        return await handleUpdateProfile(body);
      case "open-case":
        return await handleOpenCase(body);
      case "trial-start":
        return await handleTrialStart(body);
      case "trial-pick":
        return await handleTrialPick(body);
      case "sell":
        return await handleSell(body);
      case "exchange-stars":
        return await handleExchangeStars(body);
      case "exchange-premium":
        return await handleExchangePremium(body);
      case "sell-all":
        return await handleSellAll(body);
      case "contract-preview":
        return await handleContractPreview(body);
      case "contract":
        return await handleContract(body);
      case "open-free-case":
        return await handleOpenFreeCase(body);
      case "create-ticket":
        return await handleCreateTicket(body);
      case "create-premium-ticket":
        return await handleCreatePremiumTicket(body);
      case "buy-tariff":
        return await handleBuyTariff(body);
      case "cancel-tariff":
        return await handleCancelTariff(body);
      case "redeem-promo-code":
        return await handleRedeemPromoCode(body);
      case "market-state":
        return await handleMarketState(body);
      case "market-bet":
        return await handleMarketBet(body);
      case "pvp-create":
        return await handlePvpCreate(body);
      case "pvp-lobbies":
        return await handlePvpLobbies(body);
      case "pvp-join":
        return await handlePvpJoin(body);
      case "pvp-confirm":
        return await handlePvpConfirm(body);
      case "pvp-cancel":
        return await handlePvpCancel(body);
      case "pvp-state":
        return await handlePvpState(body);
      case "auth-signup":
        return await handleAuthSignup(body);
      case "auth-signin":
        return await handleAuthSignin(body);
      case "showcase-list":
        return await handleShowcaseList();
      case "showcase-buy":
        return await handleShowcaseBuy(body);
      default:
        return json({ error: "Неизвестное действие." }, 400);
    }
  } catch (err) {
    if (err instanceof BannedError) {
      return json({ error: err.message, banned: true }, 403);
    }
    if (err instanceof NeutralizedError) {
      return json({ error: err.message, neutralized: true }, 403);
    }
    if (err instanceof BadRequest || err instanceof MarketRejected || err instanceof PvpRejected) {
      return json({ error: err.message }, 400);
    }
    console.error(err);
    return json({ error: "Что-то пошло не так. Попробуйте еще раз." }, 500);
  }
});
