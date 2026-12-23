export const ITEM_IMAGES: Record<string, string> = {
  berries: "/rewards/inventory/IMG_5178.webp",
  "farm-berry": "/rewards/inventory/IMG_5178.webp",
  "pumpkin-farm-berry": "/rewards/inventory/IMG_5178.webp",
  rock: "/rewards/inventory/IMG_5176.jpeg",
  pickaxe: "/rewards/inventory/IMG_5175.jpeg",
  medkit: "/rewards/inventory/IMG_5177.webp",
  "leather-helmet": "/rewards/inventory/IMG_5212.jpeg",
  "gold-helmet": "/rewards/inventory/IMG_5213.jpeg",
  bat: "/rewards/inventory/IMG_5211.jpeg",
  glock: "/rewards/inventory/IMG_5215.jpeg",
  ak47: "/rewards/inventory/IMG_5214.jpeg",
  rifle: "/rewards/inventory/IMG_5208.jpeg",
  pistol: "/rewards/inventory/IMG_5209.jpeg",
  pumpkin: "/rewards/inventory/pumpkin.png",
  titan: "/rewards/inventory/IMG_5256.jpeg",
  shotgun: "/rewards/inventory/IMG_5257.jpeg",
  spike: "/rewards/inventory/IMG_5258.jpeg",
  avia: "/rewards/inventory/IMG_5259.jpeg",
  "moto-helmet": "/rewards/inventory/IMG_5260.jpeg",
  badge: "/rewards/inventory/IMG_5210.jpeg",
  rpg: "/rewards/inventory/IMG_5248.jpeg",
  cosmo: "/rewards/inventory/IMG_5247.jpeg",
  pp: "/rewards/inventory/IMG_5246.jpeg",
  minigun: "/rewards/inventory/IMG_5245.jpeg",
  freeze: "/rewards/inventory/IMG_5245.jpeg",
  boots: "/rewards/inventory/IMG_5245.jpeg",
  acid: "/rewards/inventory/IMG_5245.jpeg",
  "pumpkin-unique": "/rewards/inventory/IMG_5244.jpeg",
  emotion: "/rewards/inventory/IMG_5244.jpeg",
  "star-5": "/rewards/inventory/IMG_5539.jpeg",
  "star-8": "/rewards/inventory/IMG_5539.jpeg",
  "star-10": "/rewards/inventory/IMG_5539.jpeg",
  "star-15": "/rewards/inventory/IMG_5539.jpeg",
  "star-20": "/rewards/inventory/IMG_5539.jpeg",
  "star-25": "/rewards/inventory/IMG_5539.jpeg",
  "star-35": "/rewards/inventory/IMG_5539.jpeg",
  "star-50": "/rewards/inventory/IMG_5539.jpeg",
  "star-75": "/rewards/inventory/IMG_5539.jpeg",
  "star-100": "/rewards/inventory/IMG_5539.jpeg",
  "star-125": "/rewards/inventory/IMG_5539.jpeg",
  "star-150": "/rewards/inventory/IMG_5539.jpeg",
  "star-200": "/rewards/inventory/IMG_5539.jpeg",
  "star-250": "/rewards/inventory/IMG_5539.jpeg",
  "star-300": "/rewards/inventory/IMG_5539.jpeg",
  "star-350": "/rewards/inventory/IMG_5539.jpeg",
  "star-400": "/rewards/inventory/IMG_5539.jpeg",
  "star-450": "/rewards/inventory/IMG_5539.jpeg",
  "star-500": "/rewards/inventory/IMG_5539.jpeg",
  "star-550": "/rewards/inventory/IMG_5539.jpeg",
  "star-600": "/rewards/inventory/IMG_5539.jpeg",
  "star-650": "/rewards/inventory/IMG_5539.jpeg",
  "star-700": "/rewards/inventory/IMG_5539.jpeg",
  "star-750": "/rewards/inventory/IMG_5539.jpeg",
  "star-800": "/rewards/inventory/IMG_5539.jpeg",
  "star-850": "/rewards/inventory/IMG_5539.jpeg",
  "star-900": "/rewards/inventory/IMG_5539.jpeg",
  "star-950": "/rewards/inventory/IMG_5539.jpeg",
  "star-1000": "/rewards/inventory/IMG_5539.jpeg",
  "gold-1000": "/rewards/inventory/IMG_5644.jpeg",
  "premium-3m": "/rewards/inventory/IMG_5540.jpeg",
  "premium-6m": "/rewards/inventory/IMG_5540.jpeg",
  "premium-12m": "/rewards/inventory/IMG_5540.jpeg",
  "premium-24m": "/rewards/inventory/IMG_5540.jpeg",
  "nft-temporary": "/rewards/inventory/4BDE66D5-02B4-48EB-BEC1-29ECE7CEA66B.png",
  "nft-permanent": "/rewards/inventory/7A890261-C3E0-4D44-AB6D-7267A4D0BE9C.png",
};

export const CASE_COVER = "/rewards/inventory/IMG_5210.jpeg";

const CASE_COVERS: Record<string, string> = {
  bomzh: "/rewards/inventory/IMG_5262.jpeg",
  novichok: "/rewards/inventory/IMG_5263.jpeg",
  reider: "/rewards/inventory/IMG_5264.jpeg",
  farmer: "/rewards/inventory/IMG_5265.jpeg",
  "pervyi-general": "/rewards/inventory/IMG_5270.jpeg",
  "31-general": "/case 31 генерал/IMG_5272.jpeg",
  "case31-blue": "/case 31 генерал/DF42C0A4-D360-4FBD-B6E6-BCF60E18531E.png",
  "syn-kuroko": "/сын куроко/IMG_5273.jpeg",
  velikiy: "/великий/IMG_5274.jpeg",
  "farm-tykvy": "/rewards/inventory/IMG_5262.jpeg",
  wizardy: "/rewards/inventory/IMG_5251.jpeg",
  "deposit-100": "/F54C5A9A-24A7-44F2-8957-17E69FB07F1F%20copy.png",
  "deposit-250": "/23A01851-74E5-4797-8E7B-4BB53AD4BB2C%20copy.png",
  "deposit-500": "/BD955FAE-74B3-4FCB-A5D0-9E00249F3307%20copy.png",
  "deposit-800": "/B4F62C38-050B-4995-9519-D7170B4887EB%20copy.png",
  "deposit-1000": "/CE61497F-2B00-4D46-943C-5A92AC604DE6%20copy.png",
};

const CASE_COVER_OVERLAYS: Record<string, string> = {
  "farm-tykvy": ITEM_IMAGES.pumpkin,
};

export function getCaseCover(caseKey: string) {
  return CASE_COVERS[caseKey] ?? CASE_COVER;
}

export const CASE_NAMES: Record<string, string> = {
  "farm-tykvy": "Фарм",
  bomzh: "Бомж",
  novichok: "Новичок",
  reider: "Рейдер",
  farmer: "Фармер",
  "pervyi-general": "Первый генерал",
  "31-general": "31 Генерал",
  "case31-blue": "Звездный",
  "syn-kuroko": "Сын куроко",
  velikiy: "Великий",
  wizardy: "Визарды",
  free: "Бесплатный кейс",
};

export function getCaseCoverOverlay(caseKey: string) {
  return CASE_COVER_OVERLAYS[caseKey] ?? null;
}

export function getItemImage(imageKey: string): string | undefined {
  return ITEM_IMAGES[imageKey] ?? (imageKey.startsWith("gold-") ? ITEM_IMAGES["gold-1000"] : undefined);
}

export const GOLD_ICON = "/rewards/inventory/IMG_5337.jpeg";

export const TARGET_TIERS = [100, 200, 350, 500, 800, 1000, 2000, 3000, 5000, 8000];

export const PREMIUM_EXCHANGE_GOLD: Record<string, number> = {
  "premium-3m": 500,
  "premium-6m": 1000,
  "premium-12m": 2000,
  "premium-24m": 3000,
};

export const MIN_WITHDRAW = 25;
export const MIN_WITHDRAW_ITEM_VALUE = 25;

export function formatChance(chance: number) {
  return `${Number(chance.toFixed(6))}%`;
}
