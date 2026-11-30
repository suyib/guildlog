// Personal goals: a raider sets something to reach with one of their own characters: a parse on one
// boss (or any boss), no more than so many deaths in a raid (or on one boss), or an active time. When
// a saved raid reaches it they get a DM (unless they've turned those off). Kept in player_goals (see
// supabase/migrate-0.41.sql and migrate-0.52.sql); only the owner sees their goals.
import { claimsFor } from './discord/store.js';
import { BRAND, env, sendDm } from './discord/api.js';
import { dbEnabled, rest } from './db.js';
import { goalText } from './milestones.js';
import type { GoalKind, PlayerGoal } from './types.js';

const q = encodeURIComponent;
const MAX_OPEN = 5;
/** A deaths goal only counts on a real night: at least this many kills. */
const DEATHS_MIN_KILLS = 3;

interface GoalRow {
  id: string;
  discord_id: string;
  character: string;
  kind: GoalKind | null;
  encounter_id: number | null;
  encounter_name: string | null;
  target: number;
  created_at: string;
  achieved_at: string | null;
  achieved_parse: number | null;
  achieved_code: string | null;
}

const toGoal = (r: GoalRow): PlayerGoal => ({
  id: r.id, character: r.character, kind: r.kind ?? 'parse', encounterId: r.encounter_id, encounter: r.encounter_name, target: r.target,
  createdAt: r.created_at, achievedAt: r.achieved_at, achievedParse: r.achieved_parse === null ? null : Number(r.achieved_parse),
});

/** Each kind's allowed targets, and how it's worded. */
const KINDS: Record<GoalKind, { min: number; max: number; range: string }> = {
  parse: { min: 1, max: 100, range: 'Pick a parse between 1 and 100.' },
  deaths: { min: 0, max: 10, range: 'Pick between 0 and 10 deaths.' },
  active: { min: 50, max: 100, range: 'Pick an active time between 50% and 100%.' },
};

/** Someone's goals, open ones first (an empty list when the table doesn't exist yet). */
export async function goalsFor(discordId: string): Promise<PlayerGoal[]> {
  if (!dbEnabled()) return [];
  const rows: GoalRow[] = (await rest(`player_goals?discord_id=eq.${q(discordId)}&order=achieved_at.desc.nullsfirst,created_at.desc&limit=30`).catch(() => [])) ?? [];
  return rows.map(toGoal);
}

/** Add a goal for one of your own claimed characters. */
export async function addGoal(discordId: string, g: { character?: string; kind?: string; encounterId?: number | null; encounter?: string | null; target?: number }): Promise<PlayerGoal> {
  const character = String(g.character ?? '').trim();
  const kind: GoalKind = g.kind === 'deaths' || g.kind === 'active' ? g.kind : 'parse';
  const target = Math.round(Number(g.target));
  if (!character) throw new Error('Pick a character.');
  if (!(target >= KINDS[kind].min && target <= KINDS[kind].max)) throw new Error(KINDS[kind].range);
  const mine = await claimsFor(discordId);
  const claim = mine.find((c) => c.character.toLowerCase() === character.toLowerCase());
  if (!claim) throw new Error('You can only set goals for your own characters.');
  const open = (await goalsFor(discordId)).filter((x) => !x.achievedAt);
  if (open.length >= MAX_OPEN) throw new Error(`You can have ${MAX_OPEN} goals going at once. Remove one first.`);
  const encounterId = g.encounterId && Number(g.encounterId) > 0 ? Math.trunc(Number(g.encounterId)) : null;
  const rows: GoalRow[] = await rest('player_goals', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      discord_id: discordId, character: claim.character, encounter_id: encounterId,
      encounter_name: encounterId ? String(g.encounter ?? '').slice(0, 80) || null : null, target,
      // Parse goals leave the column to its default, so this still works before migrate-0.52.sql
      ...(kind === 'parse' ? {} : { kind }),
    }),
  });
  return toGoal(rows[0]);
}

export async function removeGoal(discordId: string, id: string): Promise<void> {
  await rest(`player_goals?id=eq.${q(id)}&discord_id=eq.${q(discordId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

type Kill = { name_key: string; encounter_id: number; encounter_name: string; parse: number | null; hps_parse: number | null; healer: boolean; fight_id: number; deaths: number };

/** Whether this raid reached the goal: the value reached and what to say, or null. */
async function reached(g: GoalRow, kills: Kill[], activeOf: () => Promise<Map<string, { boss: string; encounterId: number; active: number }[]>>): Promise<{ value: number; what: string } | null> {
  const key = g.character.toLowerCase();
  const mine = kills.filter((k) => k.name_key === key && (!g.encounter_id || k.encounter_id === g.encounter_id));
  if (!mine.length) return null;
  const kind = g.kind ?? 'parse';
  if (kind === 'deaths') {
    if (!g.encounter_id && mine.length < DEATHS_MIN_KILLS) return null;
    const deaths = mine.reduce((t, k) => t + (k.deaths ?? 0), 0);
    if (deaths > g.target) return null;
    return { value: deaths, what: `${deaths === 0 ? 'no deaths' : `only ${deaths} death${deaths === 1 ? '' : 's'}`} ${g.encounter_name ? `on ${g.encounter_name}` : `across ${mine.length} bosses`}` };
  }
  if (kind === 'active') {
    const list = ((await activeOf()).get(key) ?? []).filter((x) => !g.encounter_id || x.encounterId === g.encounter_id);
    if (!list.length) return null;
    const value = Math.round(list.reduce((t, x) => t + x.active, 0) / list.length);
    if (value < g.target) return null;
    return { value, what: `active **${value}%** ${g.encounter_name ? `on ${g.encounter_name}` : 'on average across the raid'}` };
  }
  const best = mine
    .map((k) => ({ ...k, v: Number(k.healer ? k.hps_parse : k.parse) }))
    .filter((k) => Number.isFinite(k.v) && k.v >= g.target)
    .sort((a, b) => b.v - a.v)[0];
  return best ? { value: Math.round(best.v), what: `parsed **${Math.round(best.v)}** on ${best.encounter_name}` } : null;
}

/**
 * After a raid is saved: any open goal it reached is marked done and its owner gets a DM (unless
 * they've turned goal DMs off on their profile). Parses and deaths come from the raid's rows in
 * kill_stats (healers by their healing parse); active time from its stored fight summaries.
 */
export async function checkGoals(code: string): Promise<number> {
  const site = env.site();
  if (!dbEnabled()) return 0;
  const goals: GoalRow[] = (await rest('player_goals?achieved_at=is.null&limit=500').catch(() => [])) ?? [];
  if (!goals.length) return 0;
  const kills: Kill[] = (await rest(`kill_stats?report_code=eq.${q(code)}&select=name_key,encounter_id,encounter_name,parse,hps_parse,healer,fight_id,deaths`).catch(() => [])) ?? [];
  if (!kills.length) return 0;
  // Active time from the fight summaries, read only if an active-time goal needs it
  let active: Promise<Map<string, { boss: string; encounterId: number; active: number }[]>> | null = null;
  const activeOf = () => (active ??= import('./pack.js').then(async ({ storedDigests }) => {
    const out = new Map<string, { boss: string; encounterId: number; active: number }[]>();
    for (const f of (await storedDigests(code).catch(() => [])).filter((x) => x.kill)) {
      for (const p of f.players) {
        const v = p.role === 'healer' ? p.healing?.activePct ?? null : p.activePct;
        if (v === null || v === undefined) continue;
        const k = p.name.toLowerCase();
        out.set(k, [...(out.get(k) ?? []), { boss: f.name, encounterId: f.encounterID, active: v }]);
      }
    }
    return out;
  }));
  const quiet = new Set<string>(((await rest('site_users?goal_dms=eq.false&select=discord_id').catch(() => [])) ?? []).map((r: { discord_id: string }) => r.discord_id));
  let count = 0;
  for (const g of goals) {
    const hit = await reached(g, kills, activeOf);
    if (!hit) continue;
    await rest(`player_goals?id=eq.${q(g.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ achieved_at: new Date().toISOString(), achieved_parse: hit.value, achieved_code: code }),
    }).catch(() => undefined);
    count++;
    if (quiet.has(g.discord_id)) continue;
    await sendDm(g.discord_id, {
      embeds: [{
        title: 'Goal reached!',
        description: `**${g.character}** ${hit.what}: your goal was “${goalText({ kind: g.kind ?? 'parse', target: g.target, encounter: g.encounter_name })}”. Nice work.\n\nSet your next one on [your profile](${site}/#/me?tab=progress).`,
        color: BRAND,
      }],
    });
  }
  return count;
}
