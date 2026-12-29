// Guild benchmarks and trends: everyone's numbers on each boss kill of the guild's own raids
// (Past raids), one small row per player per kill in kill_stats. Written as each raid is stored;
// read for "against the guild" on analyses and in Discord, and for trends on profiles.
import { dbEnabled, rest } from './db.js';
import { type FightDigest, healsMost } from './fightDigest.js';
import type { BossTrend, CharacterRaid, GuildContext, GuildKill, TrendWeek } from './types.js';
import type { ReportMeta } from './wcl.js';

const q = encodeURIComponent;
const key = (name: string) => name.trim().toLowerCase();

interface KillRow {
  report_code: string;
  fight_id: number;
  encounter_id: number;
  encounter_name: string;
  start_time: string;
  seconds: number;
  name: string;
  name_key: string;
  realm: string | null;
  class_name: string;
  spec_name: string;
  role: string;
  healer: boolean;
  dps: number;
  hps: number;
  parse: number | null;
  hps_parse: number | null;
  deaths: number;
  item_level: number | null;
}

/** Record (or update) a guild raid's kills. */
export async function recordKills(code: string, meta: ReportMeta, digests: FightDigest[]) {
  if (!dbEnabled() || !digests.length) return;
  const rows: KillRow[] = digests.filter((f) => f.kill).flatMap((f) => f.players.map((p) => ({
    report_code: code,
    fight_id: f.id,
    encounter_id: f.encounterID,
    encounter_name: f.name,
    start_time: new Date(meta.startTime + f.startTime).toISOString(),
    seconds: Math.round(f.seconds),
    name: p.name,
    name_key: key(p.name),
    realm: p.server,
    class_name: p.className,
    spec_name: p.specName,
    role: p.role,
    healer: healsMost(p),
    dps: Math.round(p.dps),
    hps: Math.round(p.healing?.hps ?? 0),
    parse: p.parse,
    hps_parse: p.healing?.parse ?? null,
    deaths: p.deaths.length,
    item_level: p.itemLevel,
  })));
  if (!rows.length) return;
  await rest('kill_stats?on_conflict=report_code,fight_id,name_key', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });
}

/** Remove a raid's kills (when it's deleted from Past raids). */
export async function forgetKills(code: string) {
  if (!dbEnabled()) return;
  await rest(`kill_stats?report_code=eq.${q(code)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

type Stat = Pick<KillRow, 'report_code' | 'fight_id' | 'start_time' | 'name' | 'name_key' | 'dps' | 'hps' | 'parse' | 'hps_parse'>;
const kill = (r: Stat, healer: boolean): GuildKill => ({ date: r.start_time, name: r.name, perSecond: healer ? r.hps : r.dps, parse: healer ? r.hps_parse : r.parse, code: r.report_code, fightId: r.fight_id });

/**
 * How someone compares with the guild on a boss, in their spec: the guild's best kill, the
 * median of everyone's best, their place, and their own kills of it. Null with no guild kills.
 */
export async function guildContext(p: { encounterId: number; encounter: string; className: string; specName: string; name: string; healer: boolean }): Promise<GuildContext | null> {
  if (!dbEnabled() || !p.className) return null;
  const rows: Stat[] = (await rest(
    `kill_stats?encounter_id=eq.${p.encounterId}&class_name=eq.${q(p.className)}&spec_name=eq.${q(p.specName)}&healer=eq.${p.healer}` +
    '&select=report_code,fight_id,start_time,name,name_key,dps,hps,parse,hps_parse&order=start_time.desc&limit=1000',
  ).catch(() => null)) ?? [];
  if (!rows.length) return null;
  const value = (r: Stat) => (p.healer ? r.hps : r.dps);
  const bestOf = new Map<string, Stat>();
  for (const r of rows) if (!bestOf.has(r.name_key) || value(r) > value(bestOf.get(r.name_key)!)) bestOf.set(r.name_key, r);
  const ranking = [...bestOf.values()].sort((a, b) => value(b) - value(a));
  const me = key(p.name);
  const place = ranking.findIndex((r) => r.name_key === me);
  return {
    unit: p.healer ? 'HPS' : 'DPS',
    spec: `${p.specName.replace(/([a-z])([A-Z])/g, '$1 $2')} ${p.className}`.trim(),
    encounter: p.encounter,
    kills: rows.length,
    players: bestOf.size,
    best: ranking[0] ? kill(ranking[0], p.healer) : null,
    median: median(ranking.map(value)),
    place: place >= 0 ? place + 1 : null,
    mine: rows.filter((r) => r.name_key === me).slice(0, 8).map((r) => kill(r, p.healer)),
  };
}

/** Monday of the week a date falls in, as YYYY-MM-DD (UTC). */
const weekOf = (iso: string) => {
  const d = new Date(iso);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/** A character's last `weeks` weeks of guild raids: average parse and DPS (or HPS for healers) per week, oldest first. */
export async function trendFor(name: string, weeks = 8): Promise<TrendWeek[]> {
  if (!dbEnabled()) return [];
  const since = new Date(Date.now() - weeks * 7 * 86_400_000).toISOString();
  const rows: Pick<KillRow, 'start_time' | 'healer' | 'dps' | 'hps' | 'parse' | 'hps_parse'>[] =
    (await rest(`kill_stats?name_key=eq.${q(key(name))}&start_time=gte.${q(since)}&select=start_time,healer,dps,hps,parse,hps_parse&order=start_time.asc&limit=500`).catch(() => null)) ?? [];
  if (!rows.length) return [];
  const healer = rows.filter((r) => r.healer).length * 2 > rows.length;
  const byWeek = new Map<string, typeof rows>();
  for (const r of rows) byWeek.set(weekOf(r.start_time), [...(byWeek.get(weekOf(r.start_time)) ?? []), r]);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((t, v) => t + v, 0) / xs.length) : null);
  return [...byWeek].map(([week, list]) => ({
    week,
    parse: avg(list.map((r) => (healer ? r.hps_parse : r.parse)).filter((v): v is number => v !== null)),
    perSecond: avg(list.map((r) => (healer ? r.hps : r.dps))),
    kills: list.length,
  }));
}

export interface CharacterHistory {
  /** Each boss: first and latest parse, best (and when), and kills, most kills first. */
  bosses: BossTrend[];
  /** Each guild raid they were in, newest first (host and title are filled in by the caller). */
  raids: Omit<CharacterRaid, 'host' | 'title'>[];
  /** From their latest kill. */
  /** From their latest kill, including their name as the game writes it ("Suy", whatever was typed in /claim). */
  latest: { name: string; realm: string | null; className: string; specName: string; itemLevel: number | null } | null;
  /** The last 4 weeks, and the 4 before. */
  recent: HistoryWindow;
  before: HistoryWindow;
}

export interface HistoryWindow { parse: number | null; deathsPerKill: number | null; kills: number }

/** A character's every boss kill in guild raids, read once: boss by boss and raid by raid. */
export async function historyFor(name: string): Promise<CharacterHistory> {
  const none: HistoryWindow = { parse: null, deathsPerKill: null, kills: 0 };
  const empty: CharacterHistory = { bosses: [], raids: [], latest: null, recent: none, before: none };
  if (!dbEnabled()) return empty;
  const rows: Pick<KillRow, 'report_code' | 'fight_id' | 'name' | 'realm' | 'encounter_id' | 'encounter_name' | 'start_time' | 'class_name' | 'spec_name' | 'healer' | 'parse' | 'hps_parse' | 'deaths' | 'item_level'>[] =
    (await rest(`kill_stats?name_key=eq.${q(key(name))}&select=report_code,fight_id,name,realm,encounter_id,encounter_name,start_time,class_name,spec_name,healer,parse,hps_parse,deaths,item_level&order=start_time.asc&limit=1000`).catch(() => null)) ?? [];
  if (!rows.length) return empty;
  const healer = rows.filter((r) => r.healer).length * 2 > rows.length;
  const parseOf = (r: (typeof rows)[number]) => {
    const v = healer ? r.hps_parse : r.parse;
    return v === null || v === undefined ? null : Math.round(Number(v));
  };
  const byBoss = new Map<number, typeof rows>();
  const byRaid = new Map<string, typeof rows>();
  for (const r of rows) {
    byBoss.set(r.encounter_id, [...(byBoss.get(r.encounter_id) ?? []), r]);
    byRaid.set(r.report_code, [...(byRaid.get(r.report_code) ?? []), r]);
  }
  const bosses = [...byBoss].map(([id, list]): BossTrend => {
    const known = list.filter((r) => parseOf(r) !== null);
    const top = known.reduce<(typeof rows)[number] | null>((a, b) => (!a || parseOf(b)! > parseOf(a)! ? b : a), null);
    return {
      encounterId: id, name: list[0].encounter_name,
      first: known.length ? parseOf(known[0]) : null, latest: known.length ? parseOf(known.at(-1)!) : null,
      best: top ? parseOf(top) : null, kills: list.length,
      ...(top ? { bestAt: { date: top.start_time, code: top.report_code, fightId: top.fight_id } } : {}),
    };
  }).sort((a, b) => b.kills - a.kills || a.name.localeCompare(b.name));
  const raids = [...byRaid].map(([code, list]) => {
    const parsed = list.filter((r) => parseOf(r) !== null);
    const top = parsed.reduce<(typeof rows)[number] | null>((a, b) => (!a || parseOf(b)! > parseOf(a)! ? b : a), null);
    return {
      code, date: list[0].start_time, bosses: list.length,
      avgParse: parsed.length ? Math.round(parsed.reduce((t, r) => t + parseOf(r)!, 0) / parsed.length) : null,
      best: top ? { boss: top.encounter_name, parse: parseOf(top) } : null,
      deaths: list.reduce((t, r) => t + (r.deaths ?? 0), 0),
      itemLevel: avgOf(list.map((r) => (r.item_level === null ? null : Number(r.item_level)))),
    };
  }).reverse();
  // The last 4 weeks next to the 4 before
  const WINDOW = 28 * 86_400_000;
  const age = (r: (typeof rows)[number]) => Date.now() - new Date(r.start_time).getTime();
  const windowOf = (list: typeof rows): HistoryWindow => {
    const parses = list.map(parseOf).filter((v): v is number => v !== null);
    return {
      parse: parses.length ? Math.round(parses.reduce((t, v) => t + v, 0) / parses.length) : null,
      deathsPerKill: list.length ? Math.round((list.reduce((t, r) => t + (r.deaths ?? 0), 0) / list.length) * 100) / 100 : null,
      kills: list.length,
    };
  };
  const last = rows.at(-1)!;
  return {
    bosses, raids,
    latest: { name: last.name, realm: last.realm ?? null, className: last.class_name, specName: last.spec_name, itemLevel: last.item_level === null ? null : Math.round(Number(last.item_level) * 10) / 10 },
    recent: windowOf(rows.filter((r) => age(r) <= WINDOW)),
    before: windowOf(rows.filter((r) => age(r) > WINDOW && age(r) <= 2 * WINDOW)),
  };
}

/** The average of the known values, to one decimal place. */
function avgOf(xs: (number | null)[]): number | null {
  const known = xs.filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);
  return known.length ? Math.round((known.reduce((t, v) => t + v, 0) / known.length) * 10) / 10 : null;
}
