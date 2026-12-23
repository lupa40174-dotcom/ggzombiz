import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabaseClient";

export const LEADERBOARD_SIZE = 20;

export type SpendingEntry = {
  player_id: string;
  display_name: string;
  total_spent: number;
  xp: number;
};

const UNEXPECTED_RESPONSE = "Не удалось загрузить таблицу лидеров.";

function isSpendingEntry(value: unknown): value is SpendingEntry {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.player_id === "string" &&
    typeof row.display_name === "string" &&
    typeof row.total_spent === "number" &&
    typeof row.xp === "number"
  );
}

export async function fetchTopSpenders(): Promise<SpendingEntry[]> {
  const { data: spending, error: spendingError } = await supabase
    .from("player_spending")
    .select("player_id, display_name, total_spent")
    .order("total_spent", { ascending: false })
    .limit(LEADERBOARD_SIZE);
  if (spendingError || !Array.isArray(spending)) throw new Error(UNEXPECTED_RESPONSE);

  const playerIds = spending
    .map((row) => row.player_id)
    .filter((id): id is string => typeof id === "string");
  if (playerIds.length === 0) return [];

  const { data: players, error: playersError } = await supabase
    .from("players")
    .select("id, xp, is_banned")
    .in("id", playerIds);
  if (playersError || !Array.isArray(players)) throw new Error(UNEXPECTED_RESPONSE);

  const playersById = new Map(
    players.map((player) => [
      player.id,
      player as { id: string; xp: number; is_banned: boolean },
    ]),
  );
  const entries = spending
    .filter((row) => {
      const player = playersById.get(row.player_id);
      return player && player.is_banned !== true;
    })
    .map((row) => {
      const player = playersById.get(row.player_id);
      return {
        player_id: row.player_id,
        display_name: row.display_name,
        total_spent: row.total_spent,
        xp: player?.xp ?? 0,
      } satisfies SpendingEntry;
    });
  if (!entries.every(isSpendingEntry)) throw new Error(UNEXPECTED_RESPONSE);
  return entries;
}

export async function fetchTopRanked(): Promise<SpendingEntry[]> {
  const { data: players, error } = await supabase
    .from("players")
    .select("id, nickname, xp, is_banned")
    .eq("is_banned", false)
    .not("nickname", "is", null)
    .order("xp", { ascending: false })
    .limit(LEADERBOARD_SIZE);
  if (error || !Array.isArray(players)) throw new Error(UNEXPECTED_RESPONSE);

  const entries = players.map((player) => {
    const row = player as { id: string; nickname: string; xp: number };
    return {
      player_id: row.id,
      display_name: row.nickname,
      total_spent: 0,
      xp: row.xp,
    } satisfies SpendingEntry;
  });
  if (!entries.every(isSpendingEntry)) throw new Error(UNEXPECTED_RESPONSE);
  return entries;
}

export function subscribeToSpending(onChange: () => void): RealtimeChannel {
  return supabase
    .channel("player-spending")
    .on("postgres_changes", { event: "*", schema: "public", table: "player_spending" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "players" }, onChange)
    .subscribe();
}
