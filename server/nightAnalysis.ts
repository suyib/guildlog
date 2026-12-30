// One player's whole night as one analysis: every boss kill they were in, added up into the same
// shape as a single fight's analysis, so the Analyze page shows it the same way. Built from the
// stored fights (no Warcraft Logs requests beyond the report's fight list).
// Anyone signed in can see the numbers; the findings (what went well, what to work on) are only for
// the character's owner and officers, raid leaders and loot council.
import { buildFindings, buildStrengths } from './analysis.js';
import { rankFindings } from './gapReport.js';
import { GAME } from './game.js';
import { dashboardFromPack } from './dashboard.js';
import { type FightPack, getMeta, readPack } from './pack.js';
import { snapshotFromPack } from './pipeline.js';
import type { AbilityRow, AnalysisResult, BuffRow, CooldownUse, Dashboard, DeathRecap, Healing, HealingAbility, PlayerSnapshot, SeriesPoint, Survival } from './types.js';

const sum = (xs: number[]) => xs.reduce((t, v) => t + v, 0);
/** Weighted average of the known values (null when there are none). */
const weighted = (xs: { v: number | null | undefined; w: number }[]): number | null => {
  const known = xs.filter((x): x is { v: number; w: number } => typeof x.v === 'number' && Number.isFinite(x.v));
  const w = sum(known.map((x) => x.w));
  return w > 0 ? sum(known.map((x) => x.v * x.w)) / w : null;
};
const round1 = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);

interface Kill { pack: FightPack; snap: PlayerSnapshot; dash: Dashboard; seconds: number }

/** Damage (or healing) by ability across the kills, each pet's separately. */
function mergeAbilities<T extends AbilityRow | HealingAbility>(lists: T[][], total: number): T[] {
  const by = new Map<string, T[]>();
  for (const list of lists) for (const a of list) {
    const k = `${a.name}|${a.isPet ? a.petName ?? 'pet' : ''}`;
    by.set(k, [...(by.get(k) ?? []), a]);
  }
  return [...by.values()].map((rows) => {
    const first = rows[0];
    const t = sum(rows.map((r) => r.total));
    const hits = sum(rows.map((r) => r.hits));
    const merged: any = {
      ...first,
      total: t,
      share: total > 0 ? t / total : 0,
      casts: sum(rows.map((r) => r.casts)),
      hits,
      critPct: round1(weighted(rows.map((r) => ({ v: r.critPct, w: r.hits })))),
    };
    if ('missPct' in first) merged.missPct = round1(weighted(rows.map((r) => ({ v: (r as AbilityRow).missPct, w: r.hits }))));
    if ('avgHit' in first) merged.avgHit = hits ? Math.round(t / hits) : null;
    if ('overheal' in first) {
      const over = sum(rows.map((r) => (r as HealingAbility).overheal));
      merged.overheal = over;
      merged.overhealPct = t + over > 0 ? Math.round((over / (t + over)) * 1000) / 10 : null;
      merged.avgHeal = hits ? Math.round(t / hits) : null;
    }
    return merged as T;
  }).sort((a, b) => b.total - a.total);
}

/** The lines over time, boss after boss, with each boss's start shifted along. */
function chain(series: (SeriesPoint[] | undefined)[], seconds: number[]): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  let at = 0;
  series.forEach((s, i) => {
    for (const p of s ?? []) out.push({ ...p, t: p.t + at });
    at += seconds[i];
  });
  return out;
}

function mergeHealing(kills: Kill[], seconds: number, fromDashboard: boolean): Healing | undefined {
  const parts = kills.map((k) => ({ h: fromDashboard ? k.dash.healing : k.snap.healing, s: k.seconds })).filter((x): x is { h: Healing; s: number } => !!x.h);
  if (!parts.length) return undefined;
  const total = sum(parts.map((x) => x.h.total));
  const overheal = sum(parts.map((x) => x.h.overheal));
  return {
    total,
    hps: total / seconds,
    overheal,
    overhealPct: total + overheal > 0 ? Math.round((overheal / (total + overheal)) * 1000) / 10 : null,
    parse: round1(weighted(parts.map((x) => ({ v: x.h.parse, w: 1 })))),
    activePct: round1(weighted(parts.map((x) => ({ v: x.h.activePct, w: x.s })))),
    rank: null,
    abilities: mergeAbilities(parts.map((x) => x.h.abilities), total),
    hpsSeries: fromDashboard ? chain(kills.map((k) => k.dash.healing?.hpsSeries), kills.map((k) => k.seconds)) : [],
  };
}

function mergeSurvival(list: (Survival | undefined)[]): Survival | undefined {
  const parts = list.filter((x): x is Survival => !!x);
  if (!parts.length) return undefined;
  const by = new Map<string, Survival['abilities'][number]>();
  for (const s of parts) for (const a of s.abilities) {
    const was = by.get(a.name);
    by.set(a.name, was ? { ...was, total: was.total + a.total, raidMedian: was.raidMedian + a.raidMedian, playersHit: Math.max(was.playersHit, a.playersHit), avoidable: was.avoidable || a.avoidable } : { ...a });
  }
  return {
    total: sum(parts.map((s) => s.total)),
    avoidableTotal: sum(parts.map((s) => s.avoidableTotal)),
    raidMedianTotal: sum(parts.map((s) => s.raidMedianTotal)),
    rank: Math.round(sum(parts.map((s) => s.rank)) / parts.length),
    compared: Math.max(...parts.map((s) => s.compared)),
    isTank: parts.some((s) => s.isTank),
    abilities: [...by.values()].sort((a, b) => b.total - a.total),
  };
}

/** The snapshots of each kill, added up into one. */
export function mergeSnapshots(kills: Kill[]): PlayerSnapshot {
  const last = kills[kills.length - 1].snap;
  const seconds = sum(kills.map((k) => k.seconds)) || 1;
  const offsets = kills.map((_, i) => sum(kills.slice(0, i).map((k) => k.seconds)));
  const total = sum(kills.map((k) => k.snap.total));
  const minutes = seconds / 60;

  const castCounts: Record<string, number> = {};
  for (const k of kills) for (const [n, c] of Object.entries(k.snap.castCounts)) castCounts[n] = (castCounts[n] ?? 0) + c;
  const castsPerMinute = Object.fromEntries(Object.entries(castCounts).map(([n, c]) => [n, Math.round((c / minutes) * 100) / 100]));

  const buffs = new Map<string, { row: BuffRow; up: number; uses: number }>();
  for (const k of kills) for (const b of k.snap.buffs) {
    const was = buffs.get(b.name) ?? { row: b, up: 0, uses: 0 };
    was.up += (b.uptimePct / 100) * k.seconds;
    was.uses += b.uses;
    buffs.set(b.name, was);
  }

  // Cooldowns: added up, and boss by boss (a boss where it wasn't cast counts too)
  const cds = new Map<string, CooldownUse>();
  kills.forEach((k, i) => {
    for (const c of k.snap.cooldowns) {
      const was = cds.get(c.name);
      const possible = Math.max(c.possible, c.uses);
      const boss = { boss: k.snap.encounterName, uses: c.uses, possible, times: c.times };
      const times = c.times.map((t) => t + offsets[i]);
      cds.set(c.name, was
        ? { ...was, uses: was.uses + c.uses, possible: was.possible + possible, times: [...was.times, ...times], perBoss: [...(was.perBoss ?? []), boss] }
        : { ...c, possible, times, perBoss: [boss] });
    }
  });

  const taken = new Map<string, number>();
  for (const k of kills) for (const d of k.snap.damageTaken) taken.set(d.name, (taken.get(d.name) ?? 0) + d.total);

  // Deaths and potions, timed from the start of the first kill (boss after boss)
  const deaths: DeathRecap[] = kills.flatMap((k, i) => k.snap.deaths.map((d) => ({ ...d, seconds: d.seconds + offsets[i], by: `${d.by} (${k.snap.encounterName})` })));
  const withPotions = kills.filter((k) => k.snap.potions);
  const potions = withPotions.length
    ? { used: kills.flatMap((k, i) => (k.snap.potions?.used ?? []).map((u) => ({ ...u, seconds: u.seconds + offsets[i] }))), prePot: withPotions.some((k) => k.snap.potions!.prePot) }
    : undefined;

  const dots = new Map<string, { up: number; share: number; w: number }>();
  for (const k of kills) for (const d of k.snap.dots ?? []) {
    const was = dots.get(d.name) ?? { up: 0, share: 0, w: 0 };
    dots.set(d.name, { up: was.up + d.uptimePct * k.seconds, share: was.share + d.sharePct * k.seconds, w: was.w + k.seconds });
  }

  const partial = kills.filter((k) => k.snap.partial).map((k) => k.snap.encounterName);
  const snap: PlayerSnapshot = {
    server: last.server ?? null,
    host: last.host,
    reportCode: last.reportCode,
    fightId: 0,
    encounterId: 0,
    encounterName: `Whole night (${kills.length} boss${kills.length === 1 ? '' : 'es'})`,
    kill: true,
    fightSeconds: Math.round(seconds),
    name: last.name,
    className: last.className,
    specName: last.specName,
    dps: Math.round(total / seconds),
    total,
    parsePercent: round1(weighted(kills.map((k) => ({ v: k.snap.parsePercent, w: 1 })))),
    activePct: round1(weighted(kills.map((k) => ({ v: k.snap.activePct, w: k.seconds })))),
    itemLevel: round1(weighted(kills.map((k) => ({ v: k.snap.itemLevel, w: 1 })))),
    abilities: mergeAbilities(kills.map((k) => k.snap.abilities), total),
    castsPerMinute,
    castCounts,
    buffs: [...buffs.values()].map((b) => ({ ...b.row, uptimePct: Math.round((b.up / seconds) * 1000) / 10, uses: b.uses })).sort((a, b) => b.uptimePct - a.uptimePct),
    cooldowns: [...cds.values()],
    gaps: kills.flatMap((k, i) => k.snap.gaps.map((g) => ({ ...g, start: g.start + offsets[i], end: g.end + offsets[i] }))),
    // A cast timeline across several fights isn't readable: each boss's analysis has its own
    castSeconds: [],
    deaths,
    damageTaken: [...taken].map(([name, t]) => ({ name, total: t })).sort((a, b) => b.total - a.total),
    ...(potions ? { potions } : {}),
    ...(dots.size ? { dots: [...dots].map(([name, d]) => ({ name, uptimePct: Math.round((d.up / d.w) * 10) / 10, sharePct: Math.round((d.share / d.w) * 10) / 10 })) } : {}),
    ...(partial.length ? { partial: `${partial.join(', ')} not read in full yet` } : {}),
  };
  const healing = mergeHealing(kills, seconds, false);
  if (healing) snap.healing = healing;
  // Auto Shot rhythm: weighted by shots; each other hunter averaged over the kills they were in
  const shots = kills.filter((k) => k.snap.autoShot).map((k) => k.snap.autoShot!);
  if (shots.length) {
    const others = new Map<string, number[]>();
    for (const a of shots) for (const o of a.others) others.set(o.name, [...(others.get(o.name) ?? []), o.interval]);
    snap.autoShot = {
      interval: Math.round((weighted(shots.map((a) => ({ v: a.interval, w: a.shots }))) ?? 0) * 100) / 100,
      shots: sum(shots.map((a) => a.shots)),
      others: [...others].map(([name, xs]) => ({ name, interval: Math.round((sum(xs) / xs.length) * 100) / 100 })).sort((a, b) => a.interval - b.interval),
    };
  }
  return snap;
}

/** Gear and stats as they were on the last kill; the lines boss after boss; survival and healing added up. */
export function mergeDashboards(kills: Kill[]): Dashboard {
  const seconds = sum(kills.map((k) => k.seconds)) || 1;
  const lastWithGear = [...kills].reverse().find((k) => k.dash.gear.length)?.dash ?? kills[kills.length - 1].dash;
  const healing = mergeHealing(kills, seconds, true);
  const survival = mergeSurvival(kills.map((k) => k.dash.survival));
  return {
    gear: lastWithGear.gear,
    stats: lastWithGear.stats,
    dpsSeries: chain(kills.map((k) => k.dash.dpsSeries), kills.map((k) => k.seconds)),
    takenSeries: chain(kills.map((k) => k.dash.takenSeries), kills.map((k) => k.seconds)),
    ...(healing ? { healing } : {}),
    ...(survival ? { survival } : {}),
  };
}

/**
 * One player's whole night. feedback: include what went well and what to work on (their own
 * character, or an officer, raid leader or loot council looking).
 */
export async function nightAnalysis(host: string, code: string, name: string, feedback: boolean): Promise<AnalysisResult> {
  if (!GAME.hosts.includes(host) || !/^[A-Za-z0-9]{8,40}$/.test(code)) throw new Error('That isn\u2019t a raid this site can read.');
  const { meta } = await getMeta(host, code);
  const actor = meta.masterData.actors.find((a) => a.type === 'Player' && a.name.toLowerCase() === name.trim().toLowerCase());
  if (!actor) throw new Error(`${name} isn\u2019t in this log.`);
  const fights = meta.fights.filter((f) => f.kill && f.encounterID > 0 && (!f.friendlyPlayers?.length || f.friendlyPlayers.includes(actor.id)));
  const packs = await Promise.all(fights.map((f) => readPack(code, f.id).catch(() => null)));
  const kills: Kill[] = [];
  const missing: string[] = [];
  fights.forEach((f, i) => {
    const pack = packs[i];
    if (!pack) {
      missing.push(f.name);
      return;
    }
    const snap = snapshotFromPack(host, code, pack, { id: actor.id, name: actor.name, className: actor.subType });
    if (!(snap.total > 0) && !snap.healing?.total) return;
    kills.push({ pack, snap, dash: dashboardFromPack(pack, actor.id), seconds: (pack.fight.endTime - pack.fight.startTime) / 1000 });
  });
  if (!kills.length) throw new Error(missing.length ? 'This raid\u2019s kills haven\u2019t been read yet. Try again in a minute.' : `${actor.name} wasn\u2019t in any boss kill in this log.`);

  const player = mergeSnapshots(kills);
  const dashboard = mergeDashboards(kills);
  const notes = missing.length ? [`Not read yet, so not included: ${missing.join(', ')}.`] : [];
  return {
    player,
    dashboard,
    comparisons: [],
    findings: feedback ? rankFindings(buildFindings(player, []), player, undefined, dashboard.gear) : [],
    strengths: feedback ? buildStrengths(player, [], dashboard.gear) : [],
    notes,
    compareKey: 'night',
  };
}
