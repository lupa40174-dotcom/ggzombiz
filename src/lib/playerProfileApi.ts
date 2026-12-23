import { supabase } from "./supabaseClient";
import { RARITY_INFO, Rarity } from "./rarity";
import type { NicknameEmoji } from "./gameApi";

export type PlayerStats = {
  best_drop_name: string | null;
  best_drop_rarity: Rarity | null;
  best_drop_image_key: string | null;
  best_drop_value: number | null;
  total_deposited: number;
  avatar_data: string | null;
  profile_frame: "bronze" | "silver" | "gold" | "elite_gold" | "diamond" | "platinum" | "titanium" | "ruby" | "malachite" | "galactic" | null;
  nickname_emoji: NicknameEmoji | null;
  favorite_case_key: string | null;
};

const UNEXPECTED_RESPONSE = "Не удалось загрузить профиль игрока.";

function isRarity(value: unknown): value is Rarity {
  return typeof value === "string" && value in RARITY_INFO;
}

export async function fetchPlayerStats(playerId: string): Promise<PlayerStats | null> {
  const { data, error } = await supabase
    .from("player_stats")
    .select("best_drop_name, best_drop_rarity, best_drop_image_key, best_drop_value, total_deposited, favorite_case_key, players!inner(avatar_data, profile_frame, nickname_emoji)")
    .eq("player_id", playerId)
    .maybeSingle();
  if (error) throw new Error(UNEXPECTED_RESPONSE);
  if (data === null) return null;

  const row = data as Record<string, unknown>;
  const players = row.players as Record<string, unknown> | undefined;
  const profileFrame = players?.profile_frame;
  const nicknameEmoji = players?.nickname_emoji;
  const validFrame =
    profileFrame === null ||
    (typeof profileFrame === "string" && ["bronze", "silver", "gold", "elite_gold", "diamond", "platinum", "titanium", "ruby", "malachite", "galactic"].includes(profileFrame));
  const validEmoji =
    nicknameEmoji === null || nicknameEmoji === undefined || ["star", "crown", "cat", "duck", "diamond"].includes(nicknameEmoji as string);
  const valid =
    (row.best_drop_name === null || typeof row.best_drop_name === "string") &&
    (row.best_drop_rarity === null || isRarity(row.best_drop_rarity)) &&
    (row.best_drop_image_key === null || typeof row.best_drop_image_key === "string") &&
    (row.best_drop_value === null || typeof row.best_drop_value === "number") &&
    typeof row.total_deposited === "number" &&
    (row.favorite_case_key === null || typeof row.favorite_case_key === "string") &&
    (players === undefined || (typeof players.avatar_data === "string" || players.avatar_data === null)) &&
    validFrame &&
    validEmoji;
  if (!valid) throw new Error(UNEXPECTED_RESPONSE);

  return {
    best_drop_name: row.best_drop_name as string | null,
    best_drop_rarity: row.best_drop_rarity as Rarity | null,
    best_drop_image_key: row.best_drop_image_key as string | null,
    best_drop_value: row.best_drop_value as number | null,
    total_deposited: row.total_deposited as number,
    avatar_data: players?.avatar_data as string | null,
    profile_frame: profileFrame as "bronze" | "silver" | "gold" | "elite_gold" | "diamond" | "platinum" | "titanium" | "ruby" | "malachite" | "galactic" | null,
    nickname_emoji: (nicknameEmoji ?? null) as NicknameEmoji | null,
    favorite_case_key: row.favorite_case_key as string | null,
  };
}
