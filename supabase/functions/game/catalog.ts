export const RARITIES = ["common", "rare", "epic", "mythic", "legendary", "unique"] as const;
export type Rarity = (typeof RARITIES)[number];

export const GUARANTEE_LENGTH = 20;
export const GUARANTEE_MIN_PRICE = 50;
export const GUARANTEE_RARITY: Rarity = "legendary";
export const GUARANTEE_RESET_RARITIES: Rarity[] = ["epic", "mythic", "legendary", "unique"];

type RewardType = "gold" | "stars" | "premium";
type FixedPriceItem = { key: string; name: string; rarity: Rarity; basePrice: number; rewardType?: RewardType };
type RandomPriceItem = { key: string; name: string; rarity: Rarity; priceRange: { min: number; max: number }; rewardType?: RewardType };
type ItemDef = FixedPriceItem | RandomPriceItem;

const GOLD_ITEMS: FixedPriceItem[] = [
  { key: "gold-0.2", name: "0.2 голды", rarity: "common", basePrice: 0.2 },
  { key: "gold-0.5", name: "0.5 голды", rarity: "common", basePrice: 0.5 },
  { key: "gold-1", name: "1 голда", rarity: "common", basePrice: 1 },
  { key: "gold-2", name: "2 голды", rarity: "common", basePrice: 2 },
  { key: "gold-3", name: "3 голды", rarity: "common", basePrice: 3 },
  { key: "gold-5", name: "5 голды", rarity: "common", basePrice: 5 },
  { key: "gold-6", name: "6 голды", rarity: "common", basePrice: 6 },
  { key: "gold-8", name: "8 голды", rarity: "common", basePrice: 8 },
  { key: "gold-10", name: "10 голды", rarity: "common", basePrice: 10 },
  { key: "gold-12", name: "12 голды", rarity: "common", basePrice: 12 },
  { key: "gold-16", name: "16 голды", rarity: "rare", basePrice: 16 },
  { key: "gold-20", name: "20 голды", rarity: "rare", basePrice: 20 },
  { key: "gold-25", name: "25 голды", rarity: "rare", basePrice: 25 },
  { key: "gold-32", name: "32 голды", rarity: "rare", basePrice: 32 },
  { key: "gold-40", name: "40 голды", rarity: "rare", basePrice: 40 },
  { key: "gold-50", name: "50 голды", rarity: "rare", basePrice: 50 },
  { key: "gold-65", name: "65 голды", rarity: "rare", basePrice: 65 },
  { key: "gold-70", name: "70 голды", rarity: "rare", basePrice: 70 },
  { key: "gold-80", name: "80 голды", rarity: "epic", basePrice: 80 },
  { key: "gold-100", name: "100 голды", rarity: "epic", basePrice: 100 },
  { key: "gold-120", name: "120 голды", rarity: "epic", basePrice: 120 },
  { key: "gold-140", name: "140 голды", rarity: "epic", basePrice: 140 },
  { key: "gold-150", name: "150 голды", rarity: "epic", basePrice: 150 },
  { key: "gold-160", name: "160 голды", rarity: "epic", basePrice: 160 },
  { key: "gold-200", name: "200 голды", rarity: "epic", basePrice: 200 },
  { key: "gold-240", name: "240 голды", rarity: "epic", basePrice: 240 },
  { key: "gold-250", name: "250 голды", rarity: "epic", basePrice: 250 },
  { key: "gold-280", name: "280 голды", rarity: "epic", basePrice: 280 },
  { key: "gold-300", name: "300 голды", rarity: "epic", basePrice: 300 },
  { key: "gold-380", name: "380 голды", rarity: "mythic", basePrice: 380 },
  { key: "gold-400", name: "400 голды", rarity: "mythic", basePrice: 400 },
  { key: "gold-500", name: "500 голды", rarity: "mythic", basePrice: 500 },
  { key: "gold-600", name: "600 голды", rarity: "mythic", basePrice: 600 },
  { key: "gold-650", name: "650 голды", rarity: "mythic", basePrice: 650 },
  { key: "gold-700", name: "700 голды", rarity: "mythic", basePrice: 700 },
  { key: "gold-950", name: "950 голды", rarity: "mythic", basePrice: 950 },
  { key: "gold-1000", name: "1000 голды", rarity: "mythic", basePrice: 1000 },
  { key: "gold-1050", name: "1050 голды", rarity: "legendary", basePrice: 1050 },
  { key: "gold-1250", name: "1250 голды", rarity: "legendary", basePrice: 1250 },
  { key: "gold-1600", name: "1600 голды", rarity: "legendary", basePrice: 1600 },
  { key: "gold-1650", name: "1650 голды", rarity: "legendary", basePrice: 1650 },
  { key: "gold-1900", name: "1900 голды", rarity: "legendary", basePrice: 1900 },
  { key: "gold-2800", name: "2800 голды", rarity: "legendary", basePrice: 2800 },
  { key: "gold-3000", name: "3000 голды", rarity: "unique", basePrice: 3000 },
  { key: "gold-5000", name: "5000 голды", rarity: "unique", basePrice: 5000 },
];

const ITEMS: ItemDef[] = [
  ...GOLD_ITEMS,
  { key: "star-5", name: "5 звёзд", rarity: "common", basePrice: 5, rewardType: "stars" },
  { key: "star-8", name: "8 звёзд", rarity: "common", basePrice: 8, rewardType: "stars" },
  { key: "star-10", name: "10 звёзд", rarity: "common", basePrice: 10, rewardType: "stars" },
  { key: "star-15", name: "15 звёзд", rarity: "common", basePrice: 15, rewardType: "stars" },
  { key: "star-20", name: "20 звёзд", rarity: "common", basePrice: 20, rewardType: "stars" },
  { key: "star-25", name: "25 звёзд", rarity: "common", basePrice: 25, rewardType: "stars" },
  { key: "star-35", name: "35 звёзд", rarity: "common", basePrice: 35, rewardType: "stars" },
  { key: "star-50", name: "50 звёзд", rarity: "rare", basePrice: 50, rewardType: "stars" },
  { key: "star-75", name: "75 звёзд", rarity: "rare", basePrice: 75, rewardType: "stars" },
  { key: "star-100", name: "100 звёзд", rarity: "rare", basePrice: 100, rewardType: "stars" },
  { key: "star-125", name: "125 звёзд", rarity: "rare", basePrice: 125, rewardType: "stars" },
  { key: "star-150", name: "150 звёзд", rarity: "rare", basePrice: 150, rewardType: "stars" },
  { key: "star-200", name: "200 звёзд", rarity: "epic", basePrice: 200, rewardType: "stars" },
  { key: "star-250", name: "250 звёзд", rarity: "epic", basePrice: 250, rewardType: "stars" },
  { key: "star-300", name: "300 звёзд", rarity: "epic", basePrice: 300, rewardType: "stars" },
  { key: "star-350", name: "350 звёзд", rarity: "epic", basePrice: 350, rewardType: "stars" },
  { key: "star-400", name: "400 звёзд", rarity: "mythic", basePrice: 400, rewardType: "stars" },
  { key: "star-450", name: "450 звёзд", rarity: "mythic", basePrice: 450, rewardType: "stars" },
  { key: "star-500", name: "500 звёзд", rarity: "mythic", basePrice: 500, rewardType: "stars" },
  { key: "star-550", name: "550 звёзд", rarity: "mythic", basePrice: 550, rewardType: "stars" },
  { key: "star-600", name: "600 звёзд", rarity: "mythic", basePrice: 600, rewardType: "stars" },
  { key: "star-650", name: "650 звёзд", rarity: "legendary", basePrice: 650, rewardType: "stars" },
  { key: "star-700", name: "700 звёзд", rarity: "legendary", basePrice: 700, rewardType: "stars" },
  { key: "star-750", name: "750 звёзд", rarity: "legendary", basePrice: 750, rewardType: "stars" },
  { key: "star-800", name: "800 звёзд", rarity: "legendary", basePrice: 800, rewardType: "stars" },
  { key: "star-850", name: "850 звёзд", rarity: "legendary", basePrice: 850, rewardType: "stars" },
  { key: "star-900", name: "900 звёзд", rarity: "legendary", basePrice: 900, rewardType: "stars" },
  { key: "star-950", name: "950 звёзд", rarity: "legendary", basePrice: 950, rewardType: "stars" },
  { key: "star-1000", name: "1000 звёзд", rarity: "unique", basePrice: 1000, rewardType: "stars" },
  { key: "premium-3m", name: "Telegram Premium — 3 месяца", rarity: "epic", basePrice: 3, rewardType: "premium" },
  { key: "premium-6m", name: "Telegram Premium — 6 месяцев", rarity: "mythic", basePrice: 6, rewardType: "premium" },
  { key: "premium-12m", name: "Telegram Premium — 12 месяцев", rarity: "legendary", basePrice: 12, rewardType: "premium" },
  { key: "premium-24m", name: "Telegram Premium — 24 месяца", rarity: "unique", basePrice: 24, rewardType: "premium" },
  { key: "nft-temporary", name: "NFT — временный", rarity: "epic", basePrice: 2000 },
  { key: "nft-permanent", name: "NFT — перманентный", rarity: "unique", basePrice: 5000 },
];

// Weights are percentages of a case opening and sum to 100 per case.
// In every case the priciest item drops less often than the mid-priced items in that case.
const RAW_CASE_DEFS: { key: string; name: string; price: number; category: "main" | "named" | "deposit"; depositRequirement?: number; available?: boolean; weights: Record<string, number> }[] = [
  {
    key: "farm-tykvy",
    name: "Фарм",
    price: 1,
    category: "main",
    weights: { "gold-0.2": 99.75, "gold-500": 0.25 },
  },
  {
    key: "bomzh",
    name: "Бомж",
    price: 10,
    category: "main",
    weights: { "gold-5": 40, "gold-8": 24, "gold-12": 16, "gold-16": 10, "gold-25": 6, "gold-40": 3, "gold-50": 0.9, "gold-65": 0.1 },
  },
  {
    key: "novichok",
    name: "Новичок",
    price: 25,
    category: "main",
    weights: { "gold-10": 32, "gold-16": 22, "gold-25": 17, "gold-40": 12, "gold-50": 7, "gold-70": 5, "gold-80": 3, "gold-120": 1.7, "gold-140": 0.3 },
  },
  {
    key: "reider",
    name: "Рейдер",
    price: 50,
    category: "main",
    weights: { "gold-20": 30, "gold-32": 22, "gold-50": 17, "gold-65": 11, "gold-80": 8, "gold-100": 5.5, "gold-140": 4, "gold-150": 1.7, "gold-240": 0.7, "gold-250": 0.1 },
  },
  {
    key: "farmer",
    name: "Фармер",
    price: 100,
    category: "main",
    weights: { "gold-40": 28, "gold-65": 20, "gold-100": 16, "gold-120": 10, "gold-140": 8, "gold-160": 7, "gold-250": 5, "gold-280": 3.2, "gold-300": 1.5, "gold-380": 0.25, "gold-500": 0.05 },
  },
  {
    key: "pervyi-general",
    name: "Первый генерал",
    price: 250,
    category: "main",
    weights: { "gold-100": 26, "gold-160": 20, "gold-250": 16, "gold-300": 10, "gold-400": 9, "gold-500": 6.5, "gold-600": 4.5, "gold-700": 3.5, "gold-950": 2.5, "gold-1050": 1.2, "gold-1250": 0.3 },
  },
  {
    key: "31-general",
    name: "31 Генерал",
    price: 380,
    category: "main",
    weights: { "gold-150": 26, "gold-240": 20, "gold-380": 15, "gold-500": 10, "gold-600": 8, "gold-700": 6, "gold-950": 5, "gold-1000": 3.5, "gold-1050": 2.5, "gold-1250": 2, "gold-1600": 1.5, "gold-1650": 0.4, "gold-1900": 0.1 },
  },
  {
    key: "syn-kuroko",
    name: "Сын куроко",
    price: 600,
    category: "main",
    weights: { "gold-240": 24, "gold-380": 19, "gold-600": 15, "gold-700": 10, "gold-950": 8, "gold-1000": 6, "gold-1050": 4.5, "gold-1250": 3.5, "gold-1600": 3, "gold-1650": 2.5, "gold-1900": 2, "gold-2800": 1.5, "gold-3000": 1, "gold-5000": 0.4 },
  },
  {
    key: "velikiy",
    name: "Великий",
    price: 1000,
    category: "main",
    weights: { "gold-400": 38, "gold-650": 27, "gold-1000": 17, "gold-1600": 10, "gold-2800": 5.5, "gold-5000": 2.5 },
  },
  {
    key: "wizardy",
    name: "Визарды",
    price: 150,
    category: "named",
    available: false,
    weights: {},
  },
  {
    key: "deposit-100",
    name: "Снежный бонус",
    price: 0,
    category: "deposit",
    depositRequirement: 100,
    weights: { "gold-5": 42, "gold-8": 28, "gold-12": 18, "gold-16": 9, "gold-25": 3 },
  },
  {
    key: "deposit-250",
    name: "Морозная награда",
    price: 0,
    category: "deposit",
    depositRequirement: 250,
    weights: { "gold-12": 35, "gold-20": 28, "gold-32": 20, "gold-50": 12, "gold-80": 5 },
  },
  {
    key: "deposit-500",
    name: "Ледяной резерв",
    price: 0,
    category: "deposit",
    depositRequirement: 500,
    weights: { "gold-25": 32, "gold-40": 27, "gold-65": 21, "gold-100": 14, "gold-160": 6 },
  },
  {
    key: "deposit-800",
    name: "Кристальный подарок",
    price: 0,
    category: "deposit",
    depositRequirement: 800,
    weights: { "gold-40": 30, "gold-70": 25, "gold-100": 21, "gold-150": 15, "gold-250": 7, "gold-300": 2 },
  },
  {
    key: "deposit-1000",
    name: "Полярный джекпот",
    price: 0,
    category: "deposit",
    depositRequirement: 1000,
    weights: { "gold-50": 28, "gold-80": 24, "gold-120": 20, "gold-200": 14, "gold-300": 9, "gold-500": 5 },
  },
  {
    key: "case31-blue",
    name: "Звездный",
    price: 80,
    category: "named",
    weights: {
      "star-5": 24,
      "star-8": 17,
      "star-10": 18,
      "star-15": 14,
      "star-20": 10,
      "star-25": 0.45,
      "star-35": 0.43,
      "star-50": 0.41,
      "star-75": 0.39,
      "star-100": 0.37,
      "star-125": 0.35,
      "star-150": 0.33,
      "star-200": 0.0031,
      "star-250": 0.0027,
      "star-300": 0.0023,
      "star-350": 0.0019,
      "star-400": 0.0016,
      "star-450": 0.0013,
      "star-500": 0.0011,
      "star-550": 0.0009,
      "star-600": 0.00075,
      "star-650": 0.00062,
      "star-700": 0.0005,
      "star-750": 0.0004,
      "star-800": 0.00032,
      "star-850": 0.00025,
      "star-900": 0.00019,
      "star-950": 0.00014,
      "star-1000": 0.0001,
      "premium-3m": 0.006,
      "premium-6m": 0.0045,
      "premium-12m": 0.0035,
      "premium-24m": 0.0025,
      "nft-temporary": 0.005,
      "nft-permanent": 0.002,
    },
  },
];

// Free case: available once every 24 hours, costs no gold.
export const FREE_CASE_DEF = {
  key: "free",
  name: "Бесплатный кейс",
  price: 0,
  category: "free",
  weights: {
    "gold-0.5": 55,
    "gold-2": 25,
    "gold-6": 14,
    "gold-20": 5,
    "gold-100": 1,
    "gold-1000": 0.1,
  },
};

const CASE_DEFS = RAW_CASE_DEFS.map((def) =>
  def.key === "case31-blue" || def.key === "farm-tykvy" || def.category === "deposit"
    ? def
    : { ...def, weights: { ...def.weights, "gold-1000": def.weights["gold-1000"] ?? 0.1 } },
);

export type CaseItem = {
  name: string;
  rarity: Rarity;
  imageKey: string;
  chance: number;
  value: number;
  rewardType: RewardType;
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

export type CaseDrop = { name: string; rarity: Rarity; imageKey: string; level: number; value: number; rewardType: RewardType };

const ITEM_BY_KEY = new Map(ITEMS.map((item) => [item.key, item]));
const CASE_PRICE_BY_KEY = new Map(RAW_CASE_DEFS.map((def) => [def.key, def.price]));
const BREAK_EVEN_WEIGHT_MULTIPLIER_CHEAP = 0.45;
// Кейсы дороже 150 голды: подъём почти незаметный.
const BREAK_EVEN_WEIGHT_MULTIPLIER_EXPENSIVE = 0.38;
const BREAK_EVEN_MULTIPLIER_DEFAULT = 0.32;
const CHEAP_CASE_PRICE_LIMIT = 150;
const RARITY_WEIGHT_MULTIPLIERS: Record<Rarity, number> = {
  common: 1,
  rare: 0.55,
  epic: 0.4,
  mythic: 0.28,
  legendary: 0.16,
  unique: 0.08,
};

function breakEvenMultiplier(caseKey: string) {
  const casePrice = caseKey === FREE_CASE_DEF.key ? FREE_CASE_DEF.price : CASE_PRICE_BY_KEY.get(caseKey);
  if (casePrice === undefined) return BREAK_EVEN_MULTIPLIER_DEFAULT;
  return casePrice <= CHEAP_CASE_PRICE_LIMIT ? BREAK_EVEN_WEIGHT_MULTIPLIER_CHEAP : BREAK_EVEN_WEIGHT_MULTIPLIER_EXPENSIVE;
}

function effectiveWeight(caseKey: string, itemKey: string, weight: number) {
  const item = ITEM_BY_KEY.get(itemKey)!;
  if (caseKey === "case31-blue") return weight;

  const rarityWeight = item.rewardType ? weight : weight * RARITY_WEIGHT_MULTIPLIERS[item.rarity];
  const casePrice = caseKey === FREE_CASE_DEF.key ? FREE_CASE_DEF.price : CASE_PRICE_BY_KEY.get(caseKey);
  if ("basePrice" in item && casePrice !== undefined && item.basePrice >= casePrice) {
    return rarityWeight * breakEvenMultiplier(caseKey);
  }
  return rarityWeight;
}

type CaseDef = { key: string; name: string; price: number; category: "free" | "main" | "named" | "deposit"; depositRequirement?: number; available?: boolean; weights: Record<string, number> };

function buildCase(def: CaseDef): CaseView {
  const weightedEntries = Object.entries(def.weights).map(([key, weight]) => [key, effectiveWeight(def.key, key, weight)] as const);
  const totalWeight = weightedEntries.reduce((sum, [, weight]) => sum + weight, 0);
  const items: CaseItem[] = weightedEntries.map(([key, weight]) => {
    const item = ITEM_BY_KEY.get(key)!;
    const chance = Math.round((weight / totalWeight) * 100 * 1_000_000) / 1_000_000;
    if ("priceRange" in item) {
      return { name: item.name, rarity: item.rarity, imageKey: item.key, chance, value: item.priceRange.min, rewardType: item.rewardType ?? "gold", priceRange: item.priceRange };
    }
    return {
      name: item.name,
      rarity: item.rarity,
      imageKey: item.key,
      chance,
      value: item.basePrice,
      rewardType: item.rewardType ?? "gold",
      priceRange: null,
    };
  });
  return {
    key: def.key,
    name: def.name,
    price: def.price,
    category: def.category,
    depositRequirement: def.depositRequirement ?? null,
    available: def.available ?? true,
    guaranteed: def.price > GUARANTEE_MIN_PRICE && items.some((item) => item.rarity === GUARANTEE_RARITY),
    items,
  };
}

export const CASES: CaseView[] = CASE_DEFS.map(buildCase);

export const FREE_CASE: CaseView = buildCase(FREE_CASE_DEF);

export function findCase(key: unknown): CaseView | undefined {
  return CASES.find((caseView) => caseView.key === key);
}

function rollRandomPrice(range: { min: number; max: number }, randomInt: (max: number) => number) {
  const minCents = Math.round(range.min * 100);
  const spanCents = Math.round(range.max * 100) - minCents + 1;
  return (minCents + randomInt(spanCents)) / 100;
}

// PvP-розыгрыш: у всех наград кейса равный шанс — действует только в этом режиме.
export function rollPvpCaseDrop(caseKey: string, randomInt: (max: number) => number): CaseDrop {
  const def = CASE_DEFS.find((candidate) => candidate.key === caseKey);
  if (!def) throw new Error(`Case not found: ${caseKey}`);
  const entries = Object.entries(def.weights);
  const scaledEntries = entries.map(([key]) => [key, 1_000_000] as const);
  const weightTotal = scaledEntries.reduce((sum, [, weight]) => sum + weight, 0);
  const itemRoll = randomInt(weightTotal);
  let cumulative = 0;
  let selectedKey = scaledEntries[0][0];
  for (const [key, weight] of scaledEntries) {
    cumulative += weight;
    if (itemRoll < cumulative) {
      selectedKey = key;
      break;
    }
  }
  const item = ITEM_BY_KEY.get(selectedKey)!;
  if ("priceRange" in item) {
    return {
      name: item.name,
      rarity: item.rarity,
      imageKey: item.key,
      level: 1,
      value: rollRandomPrice(item.priceRange, randomInt),
      rewardType: item.rewardType ?? "gold",
    };
  }
  return {
    name: item.name,
    rarity: item.rarity,
    imageKey: item.key,
    level: 1,
    value: item.basePrice,
    rewardType: item.rewardType ?? "gold",
  };
}

export function rollCaseDrop(caseKey: string, randomInt: (max: number) => number, forcedRarity?: Rarity): CaseDrop {
  const def = CASE_DEFS.find((candidate) => candidate.key === caseKey) ??
    (caseKey === FREE_CASE_DEF.key ? FREE_CASE_DEF : undefined);
  if (!def) throw new Error(`Case not found: ${caseKey}`);
  const entries = forcedRarity
    ? Object.entries(def.weights).filter(([key]) => ITEM_BY_KEY.get(key)!.rarity === forcedRarity)
    : Object.entries(def.weights);
  const scaledEntries = entries.map(([key, weight]) => [key, Math.max(1, Math.round(effectiveWeight(def.key, key, weight) * 100_000))] as const);
  const weightTotal = scaledEntries.reduce((sum, [, weight]) => sum + weight, 0);
  const itemRoll = randomInt(weightTotal);
  let cumulative = 0;
  let selectedKey = scaledEntries[0][0];
  for (const [key, weight] of scaledEntries) {
    cumulative += weight;
    if (itemRoll < cumulative) {
      selectedKey = key;
      break;
    }
  }
  const item = ITEM_BY_KEY.get(selectedKey)!;

  if ("priceRange" in item) {
    return {
      name: item.name,
      rarity: item.rarity,
      imageKey: item.key,
      level: 1,
      value: rollRandomPrice(item.priceRange, randomInt),
      rewardType: item.rewardType ?? "gold",
    };
  }

  if (item.rewardType) {
    return {
      name: item.name,
      rarity: item.rarity,
      imageKey: item.key,
      level: 1,
      value: item.basePrice,
      rewardType: item.rewardType,
    };
  }

  return {
    name: item.name,
    rarity: item.rarity,
    imageKey: item.key,
    level: 1,
    value: item.basePrice,
    rewardType: "gold",
  };
}
