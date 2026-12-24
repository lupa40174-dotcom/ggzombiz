import type { LucideIcon } from "lucide-react";
import {
  Shield,
  Swords,
  Award,
  Crown,
  Gem,
  Diamond,
  Medal,
  Flame,
  Skull,
  Star,
  Zap,
  Trophy,
} from "lucide-react";

export type RankMeta = {
  name: string;
  color: string;
  gradient: string;
  icon: LucideIcon;
  tier: string;
  glow: string;
  image: string | null;
};

export const RANK_THRESHOLDS = [
  0, 68, 203,
  405, 675, 1080,
  1620, 2295, 3105,
  4050, 5400, 7020,
  9180, 11610, 14580,
  18225, 22275, 27000,
  33750, 40500, 48600,
  58050, 70200, 85050,
  102600, 122850, 145800,
  171450, 202500, 238950,
  279450, 328050, 383400,
  448200, 525150, 615600,
  722250, 853200, 1016550,
  1228500, 1501200, 1850850,
  2314800,
];

export const RANK_REWARDS_GOLD = [
  5, 15, 25, 35, 45, 60, 75, 100, 125, 200,
  300, 450, 600, 800, 1000, 1200, 1500, 1800, 2200, 2600,
  3000, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 9000, 10000,
  11000, 12500, 14000, 15000, 17000, 19000, 21000, 23000, 25000, 27000,
];

function subRanks(
  base: string,
  tier: string,
  color: string,
  gradient: string,
  glow: string,
  icon: LucideIcon,
  image: string | null = null,
): RankMeta[] {
  return (["I", "II", "III"] as const).map((sub) => ({
    name: `${base} ${sub}`,
    color,
    gradient,
    icon,
    tier,
    glow,
    image,
  }));
}

export function computeRankIndex(xp: number): number {
  for (let i = RANK_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= RANK_THRESHOLDS[i]) return i;
  }
  return 0;
}

export const RANK_META: RankMeta[] = [
  ...subRanks("BRONZE", "Бронза", "#cd7f32", "linear-gradient(135deg, #8b4513, #cd7f32)", "rgba(205, 127, 50, 0.4)", Shield, "/01_bronza.png"),
  ...subRanks("SILVER", "Серебро", "#c0c0c0", "linear-gradient(135deg, #6b6b6b, #c0c0c0)", "rgba(192, 192, 192, 0.35)", Swords, "/02_serebro.png"),
  ...subRanks("GOLD", "Золото", "#ffd700", "linear-gradient(135deg, #b8860b, #ffd700)", "rgba(255, 215, 0, 0.4)", Award, "/03_zoloto.png"),
  ...subRanks("ELITEGOLD", "Элит Gold", "#ffb800", "linear-gradient(135deg, #cc8800, #ffb800)", "rgba(255, 184, 0, 0.4)", Crown, "/04_elitnoe_zoloto.png"),
  ...subRanks("DIAMOND", "Алмаз", "#b9f2ff", "linear-gradient(135deg, #0096b5, #b9f2ff)", "rgba(185, 242, 255, 0.4)", Diamond, "/05_almaz.png"),
  ...subRanks("PLATINUM", "Платинум", "#e5e4e2", "linear-gradient(135deg, #5c9ca0, #e5e4e2)", "rgba(229, 228, 226, 0.35)", Gem, "/06_platina.png"),
  ...subRanks("TITAN", "Титан", "#ff5722", "linear-gradient(135deg, #bf360c, #ff5722)", "rgba(255, 87, 34, 0.45)", Flame, "/07_titan.png"),
  ...subRanks("MASTER", "Мастер", "#ff1744", "linear-gradient(135deg, #b71c1c, #ff1744)", "rgba(255, 23, 68, 0.5)", Skull, "/08_master.png"),
  ...subRanks("GRANDMASTER", "Грандмастер", "#ff6e40", "linear-gradient(135deg, #bf360c, #ff6e40)", "rgba(255, 110, 64, 0.5)", Swords, "/09_grandmaster.png"),
  ...subRanks("ELITE", "Элита", "#00e676", "linear-gradient(135deg, #00c853, #00e676)", "rgba(0, 230, 118, 0.5)", Zap, "/10_elita.png"),
  ...subRanks("EPIC", "Эпик", "#7c4dff", "linear-gradient(135deg, #4527a0, #7c4dff)", "rgba(124, 77, 255, 0.5)", Star, "/11_epicheskiy.png"),
  ...subRanks("LEGENDARY", "Легендарный", "#ffab00", "linear-gradient(135deg, #ff6f00, #ffab00)", "rgba(255, 171, 0, 0.5)", Medal, "/12_legendarnyy.png"),
  ...subRanks("MYTHIC", "Мифический", "#d500f9", "linear-gradient(135deg, #7b1fa2, #d500f9)", "rgba(213, 0, 249, 0.5)", Gem, "/13_mificheskiy.png"),
  ...subRanks("ABSOLUTE", "Абсолют", "#e91e63", "linear-gradient(135deg, #880e4f, #e91e63)", "rgba(233, 30, 99, 0.55)", Trophy, "/96EB1332-cut.png"),
  {
    name: "VERSHINA",
    color: "#ffd54f",
    gradient: "linear-gradient(135deg, #ff8f00, #ffd54f, #ffffff)",
    icon: Crown,
    tier: "Вершина",
    glow: "rgba(255, 213, 79, 0.6)",
    image: "/38062C31-4ABF-4EF6-9EE1-FABD07396F66.png",
  },
];
