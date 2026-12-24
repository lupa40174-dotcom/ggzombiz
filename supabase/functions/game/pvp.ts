import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.4";
import { findCase, rollPvpCaseDrop } from "./catalog.ts";

export class PvpRejected extends Error {}

const MIN_STAKE = 10;
const MAX_STAKE = 100000;
const WAITING_TIMEOUT_MS = 5 * 60 * 1000;
const PARTICIPANT_COLUMNS = "id, duel_id, player_id, slot, confirmed, drop_value, drop_json, paid, refunded";
const DUEL_COLUMNS = "id, case_key, stake, status, winner_id, pot, created_at, finished_at";

type ParticipantRow = {
  id: string;
  duel_id: string;
  player_id: string;
  slot: number;
  confirmed: boolean;
  drop_value: number | null;
  drop_json: PvpDrop | null;
  paid: boolean;
  refunded: boolean;
  host_nickname?: string | null;
};

type DuelRow = {
  id: string;
  case_key: string;
  stake: number;
  status: string;
  winner_id: string | null;
  pot: number;
  created_at: string;
  finished_at: string | null;
};

type JoinedDuel = DuelRow & { pvp_duel_participants: ParticipantRow[] };

export type PvpDrop = { name: string; value: number; imageKey: string; rarity: string };

export type PvpSideState = {
  playerId: string;
  nickname: string | null;
  confirmed: boolean;
  drop: PvpDrop | null;
  dropValue: number | null;
};

export type PvpDuelState = {
  duelId: string;
  caseKey: string;
  caseName: string;
  stake: number;
  status: "waiting" | "finished";
  pot: number;
  serverTime: string;
  me: PvpSideState | null;
  opponent: PvpSideState | null;
  winnerId: string | null;
  iWon: boolean | null;
  isDraw: boolean;
};

export type PvpLobby = {
  duelId: string;
  caseKey: string;
  caseName: string;
  stake: number;
  hostNickname: string | null;
  createdAt: string;
};

function fail(message: string): never {
  throw new PvpRejected(message);
}

function isMoney(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Number(value.toFixed(2)) === value;
}

function roundGold(amount: number) {
  return Math.round(amount * 100) / 100;
}

function mapSide(row: ParticipantRow | undefined): PvpSideState {
  if (!row) {
    return { playerId: "", nickname: null, confirmed: false, drop: null, dropValue: null };
  }
  return {
    playerId: row.player_id,
    nickname: null,
    confirmed: row.confirmed,
    drop: row.drop_json,
    dropValue: row.drop_value,
  };
}

function mapDuelState(duel: JoinedDuel, playerId: string): PvpDuelState {
  const rows = [...duel.pvp_duel_participants].sort((a, b) => a.slot - b.slot);
  const mine = rows.find((row) => row.player_id === playerId);
  const other = rows.find((row) => row.player_id !== playerId);
  const isDraw = duel.status === "finished" && duel.winner_id === null;
  return {
    duelId: duel.id,
    caseKey: duel.case_key,
    caseName: findCase(duel.case_key)?.name ?? duel.case_key,
    stake: Number(duel.stake),
    status: duel.status === "finished" ? "finished" : "waiting",
    pot: Number(duel.pot),
    serverTime: new Date().toISOString(),
    me: mapSide(mine),
    opponent: other ? mapSide(other) : null,
    winnerId: duel.winner_id,
    iWon: duel.status === "finished" ? duel.winner_id === playerId : null,
    isDraw,
  };
}

export type PlayerNameMap = Map<string, string | null>;

async function loadJoinedDuel(supabase: SupabaseClient, duelId: string): Promise<JoinedDuel | null> {
  const { data, error } = await supabase
    .from("pvp_duels")
    .select(`${DUEL_COLUMNS}, pvp_duel_participants(${PARTICIPANT_COLUMNS})`)
    .eq("id", duelId)
    .maybeSingle();
  if (error) throw error;
  return (data as JoinedDuel | null) ?? null;
}

async function loadNicknames(supabase: SupabaseClient, playerIds: string[]): Promise<PlayerNameMap> {
  if (playerIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("players")
    .select("id, nickname")
    .in("id", playerIds);
  if (error) throw error;
  return new Map(((data ?? []) as { id: string; nickname: string | null }[]).map((row) => [row.id, row.nickname]));
}

export async function getPvpDuelState(supabase: SupabaseClient, playerId: string, duelId: string): Promise<PvpDuelState> {
  const duel = await loadJoinedDuel(supabase, duelId);
  if (!duel) fail("Матч не найден.");
  const state = mapDuelState(duel, playerId);
  const ids = [state.me?.playerId, state.opponent?.playerId].filter((id): id is string => Boolean(id));
  const nicknames = await loadNicknames(supabase, ids);
  if (state.me) state.me.nickname = nicknames.get(state.me.playerId) ?? null;
  if (state.opponent) state.opponent.nickname = nicknames.get(state.opponent.playerId) ?? null;
  return state;
}

export async function handleListLobbies(supabase: SupabaseClient, playerId: string): Promise<PvpLobby[]> {
  await cleanupStaleDuels(supabase);
  const { data, error } = await supabase
    .from("pvp_duels")
    .select(`${DUEL_COLUMNS}, pvp_duel_participants(${PARTICIPANT_COLUMNS})`)
    .eq("status", "waiting")
    .order("created_at", { ascending: true })
    .limit(20);
  if (error) throw error;
  const lobbies: PvpLobby[] = [];
  for (const duel of (data ?? []) as JoinedDuel[]) {
    if (duel.pvp_duel_participants.length >= 2) continue;
    if (duel.pvp_duel_participants.some((row) => row.player_id === playerId)) continue;
    const caseView = findCase(duel.case_key);
    if (!caseView || !caseView.available) continue;
    lobbies.push({
      duelId: duel.id,
      caseKey: duel.case_key,
      caseName: caseView.name,
      stake: Number(duel.stake),
      hostNickname: null,
      createdAt: duel.created_at,
    });
  }
  return lobbies;
}

export async function handleJoinLobby(supabase: SupabaseClient, playerId: string, body: Record<string, unknown>): Promise<PvpDuelState> {
  const duelId = body.duelId;
  if (typeof duelId !== "string") fail("Лобби не найдено.");
  await cleanupStaleDuels(supabase);
  const duel = await loadJoinedDuel(supabase, duelId);
  if (!duel || duel.status !== "waiting") fail("Лобби уже недоступно.");
  if (duel.pvp_duel_participants.some((row) => row.player_id === playerId)) {
    return await getPvpDuelState(supabase, playerId, duelId);
  }
  if (duel.pvp_duel_participants.length >= 2) fail("Лобби уже занято.");

  const slots = duel.pvp_duel_participants.map((row) => row.slot);
  const slot = slots.includes(1) ? 2 : 1;
  const { error: joinError } = await supabase
    .from("pvp_duel_participants")
    .insert({ duel_id: duelId, player_id: playerId, slot });
  if (joinError) fail("Лобби уже занято.");
  return await getPvpDuelState(supabase, playerId, duelId);
}

export async function handleCreateDuel(supabase: SupabaseClient, playerId: string, body: Record<string, unknown>): Promise<PvpDuelState> {
  const caseKey = typeof body.caseKey === "string" ? body.caseKey : "";
  const caseView = findCase(caseKey);
  if (!caseView || !caseView.available || caseView.category !== "main") fail("Выберите доступный кейс для матча.");
  const stake = body.stake;
  if (!isMoney(stake) || stake < MIN_STAKE || stake > MAX_STAKE) fail(`Ставка от ${MIN_STAKE} до ${MAX_STAKE} голды.`);

  await cleanupStaleDuels(supabase);

  // Если игрок уже ждёт в другом лобби — возвращаем его матч.
  const existing = await findMyActiveDuel(supabase, playerId);
  if (existing) return await getPvpDuelState(supabase, playerId, existing);

  // Сначала пробуем присоединиться к подходящему лобби...
  const { data: openDuels, error: searchError } = await supabase
    .from("pvp_duels")
    .select(`${DUEL_COLUMNS}, pvp_duel_participants(${PARTICIPANT_COLUMNS})`)
    .eq("status", "waiting")
    .eq("case_key", caseKey)
    .eq("stake", stake)
    .order("created_at", { ascending: true })
    .limit(10);
  if (searchError) throw searchError;

  for (const candidate of (openDuels ?? []) as JoinedDuel[]) {
    const slots = candidate.pvp_duel_participants.map((row) => row.slot);
    if (slots.includes(2)) continue;
    const slot = slots.includes(1) ? 2 : 1;
    const { data: joined, error: joinError } = await supabase
      .from("pvp_duel_participants")
      .insert({ duel_id: candidate.id, player_id: playerId, slot })
      .select(PARTICIPANT_COLUMNS)
      .maybeSingle();
    if (joinError || !joined) continue; // лобби могло заняться параллельно — пробуем следующее
    return await getPvpDuelState(supabase, playerId, candidate.id);
  }

  // ...иначе создаём своё лобби.
  const { data: created, error: createError } = await supabase
    .from("pvp_duels")
    .insert({ case_key: caseKey, stake })
    .select("id")
    .single();
  if (createError) throw createError;
  const { error: participantError } = await supabase
    .from("pvp_duel_participants")
    .insert({ duel_id: created.id, player_id: playerId, slot: 1 });
  if (participantError) throw participantError;
  return await getPvpDuelState(supabase, playerId, created.id);
}

async function findMyActiveDuel(supabase: SupabaseClient, playerId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("pvp_duel_participants")
    .select("duel_id, pvp_duels!inner(status)")
    .eq("player_id", playerId)
    .eq("pvp_duels.status", "waiting")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.duel_id ?? null;
}

export async function handleConfirmDuel(supabase: SupabaseClient, playerId: string, body: Record<string, unknown>): Promise<PvpDuelState> {
  const duelId = body.duelId;
  if (typeof duelId !== "string") fail("Матч не найден.");
  const duel = await loadJoinedDuel(supabase, duelId);
  if (!duel) fail("Матч не найден.");
  if (duel.status !== "waiting") return await getPvpDuelState(supabase, playerId, duelId);
  const me = duel.pvp_duel_participants.find((row) => row.player_id === playerId);
  if (!me) fail("Вы не участник этого матча.");
  if (me.confirmed) return await getPvpDuelState(supabase, playerId, duelId);

  const { data: player, error: playerError } = await supabase
    .from("players")
    .select("gold")
    .eq("id", playerId)
    .maybeSingle();
  if (playerError) throw playerError;
  if (!player) fail("Игрок не найден. Обновите страницу.");
  const stake = Number(duel.stake);
  if (Number(player.gold) < stake) fail("Недостаточно голды для подтверждения ставки.");

  // Списание со страховкой по балансу: параллельное подтверждение не уведёт баланс в минус.
  const { data: charged, error: chargeError } = await supabase
    .from("players")
    .update({ gold: roundGold(Number(player.gold) - stake) })
    .eq("id", playerId)
    .gte("gold", stake)
    .select("gold")
    .maybeSingle();
  if (chargeError) throw chargeError;
  if (!charged) fail("Недостаточно голды для подтверждения ставки.");

  const { data: marked, error: markError } = await supabase
    .from("pvp_duel_participants")
    .update({ confirmed: true, paid: true })
    .eq("id", me.id)
    .eq("confirmed", false)
    .select("id")
    .maybeSingle();
  if (markError) throw markError;
  if (!marked) {
    // Подтверждение уже прошло ранее — возвращаем списание.
    const { error: refundError } = await supabase
      .from("players")
      .update({ gold: roundGold(Number(player.gold)) })
      .eq("id", playerId);
    if (refundError) throw refundError;
    return await getPvpDuelState(supabase, playerId, duelId);
  }

  const participants = await loadJoinedDuel(supabase, duelId);
  if (!participants) fail("Матч не найден.");
  const all = participants.pvp_duel_participants;
  const bothConfirmed = all.length === 2 && all.every((row) => row.confirmed);
  if (bothConfirmed) {
    await resolveDuel(supabase, participants);
  }
  return await getPvpDuelState(supabase, playerId, duelId);
}

async function resolveDuel(supabase: SupabaseClient, duel: JoinedDuel) {
  const stake = Number(duel.stake);
  const pot = roundGold(stake * 2);

  // Атомарно занимаем матч: только один из двух параллельных подтверждений платит банк.
  const { data: claimed, error: claimError } = await supabase
    .from("pvp_duels")
    .update({ status: "finished", pot, finished_at: new Date().toISOString() })
    .eq("id", duel.id)
    .eq("status", "waiting")
    .select("id")
    .maybeSingle();
  if (claimError) throw claimError;
  if (!claimed) return;

  const caseView = findCase(duel.case_key);
  if (!caseView) fail("Кейс матча не найден.");

  const drops = duel.pvp_duel_participants.map((row) => ({ row, drop: rollPvpCaseDrop(duel.case_key, randomInt) }));

  let winnerId: string | null = null;
  const [first, second] = drops;
  if (first.drop.value > second.drop.value) winnerId = first.row.player_id;
  else if (second.drop.value > first.drop.value) winnerId = second.row.player_id;

  for (const { row, drop } of drops) {
    const { error } = await supabase
      .from("pvp_duel_participants")
      .update({
        drop_value: drop.value,
        drop_json: { name: drop.name, value: drop.value, imageKey: drop.imageKey, rarity: drop.rarity },
      })
      .eq("id", row.id);
    if (error) throw error;
  }

  if (winnerId) {
    await payGold(supabase, winnerId, pot);
  } else {
    for (const { row } of drops) {
      const { error: refundError } = await supabase
        .from("pvp_duel_participants")
        .update({ refunded: true })
        .eq("id", row.id);
      if (refundError) throw refundError;
      await payGold(supabase, row.player_id, stake);
    }
  }

  const { error: finishError } = await supabase
    .from("pvp_duels")
    .update({ winner_id: winnerId })
    .eq("id", duel.id);
  if (finishError) throw finishError;
}

export async function handleCancelDuel(supabase: SupabaseClient, playerId: string, body: Record<string, unknown>): Promise<PvpDuelState | null> {  const duelId = body.duelId;
  if (typeof duelId !== "string") fail("Матч не найден.");
  const duel = await loadJoinedDuel(supabase, duelId);
  if (!duel) fail("Матч не найден.");
  const me = duel.pvp_duel_participants.find((row) => row.player_id === playerId);
  if (!me) fail("Вы не участник этого матча.");

  // Выйти можно только из лобби ожидания, где ещё никто не оплатил ставку.
  if (duel.status === "waiting" && !me.confirmed && !duel.pvp_duel_participants.some((row) => row.paid)) {
    const { error } = await supabase
      .from("pvp_duels")
      .delete()
      .eq("id", duel.id)
      .eq("status", "waiting");
    if (error) throw error;
    return null;
  }
  return await getPvpDuelState(supabase, playerId, duelId);
}

// Выплата голды: читаем текущий баланс и добавляем сумму с защитной записью.
async function payGold(supabase: SupabaseClient, playerId: string, amount: number) {
  const { data: player, error: loadError } = await supabase
    .from("players")
    .select("gold")
    .eq("id", playerId)
    .maybeSingle();
  if (loadError) throw loadError;
  if (!player) throw new PvpRejected("Игрок не найден.");
  const { error } = await supabase
    .from("players")
    .update({ gold: roundGold(Number(player.gold) + amount) })
    .eq("id", playerId);
  if (error) throw error;
}

function randomInt(max: number) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % max;
}

// Чистка зависших лобби: если второй игрок так и не пришёл, матч удаляется
// и оплаченная ставка возвращается. Вызывается при каждом поиске матча.
export async function cleanupStaleDuels(supabase: SupabaseClient) {
  const cutoff = new Date(Date.now() - WAITING_TIMEOUT_MS).toISOString();
  const { data: stale, error } = await supabase
    .from("pvp_duels")
    .select(`${DUEL_COLUMNS}, pvp_duel_participants(${PARTICIPANT_COLUMNS})`)
    .eq("status", "waiting")
    .lt("created_at", cutoff)
    .limit(10);
  if (error) throw error;
  for (const duel of (stale ?? []) as JoinedDuel[]) {
    const { error: deleteError } = await supabase
      .from("pvp_duels")
      .delete()
      .eq("id", duel.id)
      .eq("status", "waiting");
    if (deleteError) continue;
    for (const row of duel.pvp_duel_participants) {
      if (row.paid) await payGold(supabase, row.player_id, Number(duel.stake));
    }
  }
}
