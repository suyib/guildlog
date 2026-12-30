// Offline check of the analysis logic with mock WCL-shaped data (modelled on the Magtheridon kill).
import assert from 'node:assert/strict';
import { buildFindings, buildSnapshot, findGaps, healingFeedback, insightFeedback, possibleUses } from '../server/analysis';
import { ADVICE, LIMITS, asLine, say } from '../server/coach';
import type { Fight, PlayerTables } from '../server/wcl';
import { healingFrom, seriesFrom, seriesFromSeconds, survivalFrom } from '../server/dashboard';
import { renderBase, zoneFrom } from '../server/wclCharacter';
import { mergeDashboards, mergeSnapshots } from '../server/nightAnalysis';
import { shotInterval } from '../server/pipeline';
import { enchantTips, enchantValue, gapFindings, rankFindings, weakestSlot } from '../server/gapReport';
import { topPeerGap } from '../server/discord/pages';
import type { PlayerSnapshot } from '../server/types';
import { statTooltip } from '../src/statInfo';
import { cooldownFor, expectedCooldowns } from '../server/cooldowns';
import { digestFromPack } from '../server/fightDigest';
import { goalText, milestones } from '../server/milestones';

const fight: Fight = { id: 11, encounterID: 651, name: 'Magtheridon', startTime: 0, endTime: 177_000, kill: true, size: 25, difficulty: 3 };
const abilities = new Map<number, string>([[1, 'Steady Shot'], [2, 'Bestial Wrath'], [3, 'Blood Fury'], [4, 'Auto Shot'], [5, 'Arcane Shot']]);

function tables(steady: number, buffs: { name: string; up: number }[]): PlayerTables {
  return {
    dmg: { data: { entries: [
      { name: 'Auto Shot', guid: 4, total: 104_000, hitCount: 80, critHitCount: 20, missCount: 1 },
      { name: 'Steady Shot', guid: 1, total: steady * 1100, hitCount: steady, critHitCount: 10, missCount: 3 },
      { name: 'silah', guid: 99, type: 'Pet', total: 113_000, hitCount: 267, critHitCount: 43 },
    ] } },
    casts: { data: { entries: [{ name: 'Steady Shot', total: steady }, { name: 'Auto Shot', total: 80 }] } },
    buffs: { data: { totalTime: 177_000, auras: buffs.map((b, i) => ({ name: b.name, guid: i, totalUptime: b.up * 1770, totalUses: 1 })) } },
    taken: { data: { entries: [{ name: 'Conflagration', total: 6000 }] } },
    deaths: { data: { entries: [] } },
  };
}

function castEvents(cdTimes: number[], steadyTimes: number[], gapFrom: number, gapTo: number) {
  const ev = [
    ...cdTimes.flatMap((t) => [{ timestamp: t * 1000, type: 'cast', abilityGameID: 2, sourceID: 1 }, { timestamp: t * 1000, type: 'cast', abilityGameID: 3, sourceID: 1 }]),
    ...steadyTimes.filter((t) => t < gapFrom || t > gapTo).map((t) => ({ timestamp: t * 1000, type: 'cast', abilityGameID: 1, sourceID: 1 })),
  ];
  return { events: ev, abilities };
}

const every = (step: number) => Array.from({ length: Math.floor(177 / step) }, (_, i) => 1 + i * step);

const me = buildSnapshot({
  host: 'forever.warcraftlogs.com', code: 'ABC', fight,
  actor: { id: 28, name: 'Suy', type: 'Player', subType: 'Hunter', petOwner: null },
  fightRow: { icon: 'Hunter-BeastMastery', activeTime: 172_000 },
  rankingRow: { rankPercent: 86, class: 'Hunter', spec: 'BeastMastery' },
  tables: tables(51, [{ name: 'Aspect of the Hawk', up: 99 }]),
  casts: castEvents([91], every(3), 129, 141),
});

const muddy = buildSnapshot({
  host: 'forever.warcraftlogs.com', code: 'ABC', fight,
  actor: { id: 8, name: 'Muddy', type: 'Player', subType: 'Hunter', petOwner: null },
  fightRow: { icon: 'Hunter-BeastMastery', activeTime: 175_000 },
  rankingRow: { rankPercent: 95, class: 'Hunter', spec: 'BeastMastery' },
  tables: tables(66, [{ name: 'Aspect of the Hawk', up: 99 }, { name: 'Leader of the Pack', up: 72 }, { name: 'Unleashed Rage', up: 45 }]),
  casts: castEvents([17, 148], every(2.5), 999, 999),
});

assert.equal(possibleUses(177, 120), 2);
assert.equal(me.parsePercent, 86);
assert.equal(me.cooldowns.find((c) => c.name === 'Bestial Wrath')?.uses, 1);
assert.ok(me.gaps.some((g) => g.start <= 130 && g.end >= 140), 'expected the 129-141s gap');
assert.deepEqual(findGaps([5, 6, 20], 22), [{ start: 6, end: 20, seconds: 14 }]);
assert.deepEqual(findGaps([12], 13), [{ start: 6, end: 12, seconds: 6 }]);

const findings = buildFindings(me, [{ kind: 'chosen-player', label: 'Muddy (same raid)', snapshot: muddy, sameClass: true }]);
for (const f of findings) console.log(`[${f.severity}] ${f.title}\n    ${f.detail}`);
assert.ok(findings.some((f) => f.title.startsWith('Bestial Wrath: 1 of 2')));
assert.ok(findings.some((f) => f.title.includes('Fewer Steady Shot casts')));
assert.ok(findings.some((f) => f.title.includes('Buffs Muddy had')));
// Cross-class comparison: only general findings, no cast-rate or class buff comparisons
const warrior = { ...muddy, name: 'Stabby', className: 'Warrior', buffs: [{ name: 'Battle Stance', id: 1, uptimePct: 100, uses: 1 }, { name: 'Leader of the Pack', id: 2, uptimePct: 80, uses: 1 }] };
const cross = buildFindings(me, [{ kind: 'chosen-player', label: 'Stabby (Warrior, same raid)', snapshot: warrior, sameClass: false }]);
assert.ok(!cross.some((f) => f.title.startsWith('Fewer')), 'no cast-rate findings across classes');
const buffFinding = cross.find((f) => f.title.startsWith('Buffs'));
assert.ok(buffFinding && !buffFinding.detail.includes('Battle Stance') && buffFinding.detail.includes('Leader of the Pack'));
assert.ok(cross.some((f) => f.title.startsWith('Bestial Wrath: 1 of 2')), 'own cooldown use still checked');

// DPS over time from damage events: report-relative timestamps, aligned to the fight start
const start = 5_000_000;
const events = Array.from({ length: 120 }, (_, i) => ({ timestamp: start + i * 1000, amount: i < 60 ? 2000 : 1000 }));
const series = seriesFrom(events, start, 120, 1500);
assert.equal(series.length, 120);
assert.ok(series[10].dps > series[100].dps, 'busy first half shows higher DPS');
assert.ok(Math.abs(series.reduce((t, p) => t + p.dps, 0) / 120 - 1500) < 2, 'average matches real DPS');

// Avoidable damage: Fire hit 2 of 8 non-tanks (avoidable), Nova hit everyone (not), Cleave only tanks (not)
const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const taken = { data: { entries: ids.map((id) => ({
  id, name: `P${id}`, type: 'Druid', total: 0,
  abilities: [
    { name: 'Nova', total: 1000 },
    ...(id <= 2 ? [{ name: 'Cleave', total: 5000 }] : []),
    ...(id === 3 || id === 4 ? [{ name: 'Fire', total: 3000 }] : []),
    ...(id === 3 ? [{ name: 'Shadow Word: Death', total: 900 }] : []),
  ],
})) } };
for (const e of taken.data.entries) e.total = e.abilities.reduce((t, a) => t + a.total, 0);
const sv = survivalFrom(taken, 3, [1, 2], ids)!;
assert.equal(sv.abilities.find((a) => a.name === 'Fire')?.avoidable, true);
assert.equal(sv.abilities.find((a) => a.name === 'Nova')?.avoidable, false);
assert.equal(sv.abilities.find((a) => a.name === 'Shadow Word: Death')?.avoidable, false, 'self-inflicted damage is not avoidable');
assert.equal(sv.avoidableTotal, 3000);
assert.equal(sv.compared, 8);
const tank = survivalFrom(taken, 1, [1, 2], ids)!;
assert.equal(tank.abilities.find((a) => a.name === 'Cleave')?.avoidable, false, 'tank-only damage is not avoidable');

// Character pictures: from a render link, a thumbnail, or the character's and realm's IDs
const RB = 'https://render.worldofwarcraft.com/forever-eu/character/6949/43/7453483-';
assert.equal(renderBase({ media: 'https://render.worldofwarcraft.com/classic-eu/character/6949/43/7453483-avatar.jpg' }, 'eu'), RB);
assert.equal(renderBase({ global: { thumbnail: '6949/43/7453483-avatar.jpg' } }, 'eu'), RB);
assert.equal(renderBase({ global: { id: 7453483, name: 'Suy Bean', realm: { id: 6949, slug: 'normal' } } }, 'eu'), RB);
assert.equal(renderBase({ items: [] }, 'eu'), null);
// Rankings from Warcraft Logs' zoneRankings
const zr = zoneFrom(1047, {
  bestPerformanceAverage: 21.1, medianPerformanceAverage: 21.1,
  allStars: [{ points: 323.96, rank: 21810, regionRank: 9000 }],
  rankings: [
    { encounter: { id: 3491, name: 'Bandalar, Summit Guardian' }, rankPercent: 8.2, medianPercent: 8.2, totalKills: 1, bestAmount: 463.5, fastestKill: 181000, allStars: { points: 39.01, rank: 24863 } },
    { encounter: { id: 3492, name: 'Council of Thorns' }, rankPercent: null, medianPercent: null, totalKills: 0, bestAmount: 0, fastestKill: 0, allStars: null },
  ],
})!;
assert.equal(zr.allStars?.rank, 21810);
assert.equal(zr.bosses[0].fastest, 181);
assert.equal(zr.bosses[1].fastest, null, 'no kill, no fastest time');
assert.equal(zoneFrom(1, null), null);

// Whole night: two kills added up into one analysis
{
  const snap = (o: Partial<PlayerSnapshot>): PlayerSnapshot => ({
    host: 'forever.warcraftlogs.com', reportCode: 'abc', fightId: 1, encounterId: 1, encounterName: 'Boss', kill: true, fightSeconds: 100,
    name: 'Suy Bean', className: 'Hunter', specName: 'BeastMastery', dps: 0, total: 0, parsePercent: null, activePct: null, itemLevel: 60,
    abilities: [], castsPerMinute: {}, castCounts: {}, buffs: [], cooldowns: [], gaps: [], castSeconds: [], deaths: [], damageTaken: [], ...o,
  });
  const ab = (total: number, hits: number) => ({ name: 'Auto Shot', id: 75, total, share: 1, casts: hits, hits, critPct: 20, missPct: 0, avgHit: total / hits, isPet: false });
  const kills = [
    { snap: snap({ fightId: 1, encounterName: 'Chillhowl', total: 10000, parsePercent: 40, activePct: 90, abilities: [ab(10000, 50)], castCounts: { 'Auto Shot': 50 }, cooldowns: [{ name: 'Rapid Fire', cooldownSec: 300, uses: 1, possible: 1, times: [10] }], deaths: [] }), seconds: 100 },
    { snap: snap({ fightId: 2, encounterName: 'Amethrax', total: 30000, parsePercent: 20, activePct: 100, abilities: [ab(30000, 100)], castCounts: { 'Auto Shot': 100 }, cooldowns: [{ name: 'Rapid Fire', cooldownSec: 300, uses: 1, possible: 2, times: [5] }], deaths: [{ seconds: 50, by: 'Cleave' }] }), seconds: 300 },
  ].map((k) => ({ ...k, pack: {} as any, dash: { gear: [], stats: [], dpsSeries: [{ t: 0, dps: 1 }] } }));
  const night = mergeSnapshots(kills);
  assert.equal(night.fightId, 0);
  assert.equal(night.total, 40000);
  assert.equal(night.dps, 100);
  assert.equal(night.parsePercent, 30);
  assert.equal(night.activePct, 97.5, 'active time weighted by fight length');
  assert.equal(night.abilities[0].hits, 150);
  assert.equal(night.castCounts['Auto Shot'], 150);
  assert.deepEqual(night.cooldowns[0].times, [10, 105], 'cooldown times run on boss after boss');
  assert.equal(night.cooldowns[0].possible, 3);
  assert.deepEqual(night.cooldowns[0].perBoss?.map((b) => `${b.boss} ${b.uses}/${b.possible}`), ['Chillhowl 1/1', 'Amethrax 1/2']);
  assert.equal(night.deaths[0].seconds, 150);
  assert.match(night.deaths[0].by, /Amethrax/);
  assert.equal(mergeDashboards(kills).dpsSeries[1].t, 100);
  assert.ok(Array.isArray(buildFindings(night, [])), 'findings work on a whole night');
}

// Auto Shot rhythm: the usual time between shots, pauses over 5 seconds left out
assert.equal(shotInterval([0, 230, 460, 690, 920, 1150, 2500, 2730]), 2.3, 'centiseconds in, seconds out; the 13.5s pause is left out');
assert.equal(shotInterval([0, 230, 460]), null, 'too few shots to tell');

// Where the gap comes from: against a hunter who used AoE, kept their aspect up and had armor debuffs
{
  const snap = (o: Partial<PlayerSnapshot>): PlayerSnapshot => ({
    host: 'forever.warcraftlogs.com', reportCode: 'abc', fightId: 1, encounterId: 1, encounterName: 'Elder Tangleclaw', kill: true, fightSeconds: 100,
    name: 'Suy Bean', className: 'Hunter', specName: 'BeastMastery', dps: 450, total: 45000, parsePercent: null, activePct: null, itemLevel: 60,
    abilities: [], castsPerMinute: {}, castCounts: {}, buffs: [], cooldowns: [], gaps: [], castSeconds: [], deaths: [], damageTaken: [], ...o,
  });
  const ab = (name: string, total: number, hits: number) => ({ name, id: 1, total, share: 0, casts: hits, hits, critPct: 0, missPct: 0, avgHit: total / hits, isPet: false });
  const me = snap({ abilities: [ab('Auto Shot', 25000, 58)], castCounts: { 'Auto Shot': 58 }, buffs: [{ name: 'Aspect of the Hawk', id: 1, uptimePct: 17, uses: 2 }], raidDebuffs: [] });
  const ref = snap({ name: 'Fem Cent', dps: 1230, total: 123000, abilities: [ab('Auto Shot', 50000, 59), ab('Volley', 30000, 60), ab('Explosive Trap Effect', 18000, 40)], castCounts: { 'Auto Shot': 59, Volley: 4, 'Explosive Trap Effect': 4 }, buffs: [{ name: 'Aspect of the Hawk', id: 1, uptimePct: 95, uses: 1 }], raidDebuffs: [{ label: 'Armor reduction (Sunder / Expose Armor)', uptimePct: 83 }] });
  const gap = gapFindings(me, ref);
  assert.equal(gap[0].title, 'AoE: Volley', 'biggest first');
  assert.equal(gap[0].dps, 300);
  assert.ok(gap.some((g) => g.title === 'Keep Aspect of the Hawk up'));
  const armor = gap.find((g) => g.raid)!;
  assert.match(armor.detail, /Auto Shot averaged 847 against your 431/);
  const ranked = rankFindings([{ severity: 'high', title: 'Fewer Volley casts than Fem Cent', detail: '' }], me, { snapshot: ref }, [{ slot: 15, slotName: 'Two-hand', id: 1, name: 'Beastslayer', icon: null, itemLevel: 60, quality: 3, enchant: null, enchantId: null, enchantable: true, gems: [] } as any]);
  assert.ok(!ranked.some((f) => f.title.startsWith('Fewer Volley')), 'no repeat of the ability point');
  assert.ok(ranked.at(-1)!.raid, 'not down to you comes last');
  assert.ok(ranked.some((f) => f.title === 'No enchant on 1 slot'));

  // The DMs: against the raid's top hunter, over the kills both were in
  const fight = (players: any[]) => ({ id: 1, name: 'Elder Tangleclaw', encounterID: 1, kill: true, startTime: 0, endTime: 100000, seconds: 100, players });
  const dp = (o: any) => ({ id: 1, server: null, className: 'Hunter', specName: 'BeastMastery', role: 'dps', parse: null, itemLevel: 60, activePct: 95, cooldowns: [], deaths: [], taken: 0, avoidable: 0, avoidableTop: [], ...o });
  const meD = dp({ name: 'Suy Bean', total: 45000, dps: 450, abilities: [{ name: 'Auto Shot', total: 25000 }, { name: 'jimbo (pet)', total: 20000 }], casts: [{ name: 'Auto Shot', count: 58 }] });
  const themD = dp({ name: 'Fem Cent', total: 123000, dps: 1230, abilities: [{ name: 'Auto Shot', total: 50000 }, { name: 'Volley', total: 30000 }, { name: 'Rex (pet)', total: 30000 }], casts: [{ name: 'Volley', count: 4 }] });
  const f = fight([meD, themD]);
  const peer = topPeerGap([{ fight: f as any, p: meD as any }])!;
  assert.equal(peer.name, 'Fem Cent');
  assert.match(peer.points[0].title, /^AoE: Volley \(~300 DPS\)/);
  assert.ok(!peer.points.some((p) => /pet/.test(p.title)), 'pets aren\u2019t compared by name');
}

// Enchants: reading the bonus, stronger ones of the same stat, and what to put on an empty slot
assert.deepEqual(enchantValue('+7 Agility'), { value: 7, stat: 'agility' });
assert.deepEqual(enchantValue('Healing and Spell Damage +8'), { value: 8, stat: 'healing and spell damage' });
assert.deepEqual(enchantValue('Spell Power +6 and Armor +40'), { value: 6, stat: 'spell power' });
assert.equal(enchantValue('Crusader'), null);
{
  const item = (slotName: string, enchant: string | null, itemLevel = 60) => ({ slot: 0, slotName, id: 1, name: slotName, icon: null, itemLevel, quality: 3, enchant, enchantId: null, enchantable: true, gems: [] }) as any;
  const tips = enchantTips([item('Hands', '+7 Agility'), item('Feet', '+5 Agility'), item('Legs', null), item('Back', '+3 Agility')], [{ who: 'Fem Cent', gear: [item('Hands', '+15 Agility'), item('Feet', '+7 Agility'), item('Legs', '+8 Agility and +8 Strength'), item('Back', 'Armor +70')] }]);
  assert.deepEqual(tips.map((t) => `${t.slot}:${t.mine}>${t.better}`), ['Hands:+7 Agility>+15 Agility', 'Feet:+5 Agility>+7 Agility', 'Legs:null>+8 Agility and +8 Strength'], 'a different stat (Armor) isn\u2019t "stronger"');
  const weak = weakestSlot([item('Head', null, 62), item('Chest', null, 62), item('Legs', null, 63), item('Hands', null, 61), item('Finger', null, 49)]);
  assert.equal(weak?.slot, 'Finger');
  assert.equal(weakestSlot([item('Head', null, 62), item('Chest', null, 62), item('Legs', null, 63), item('Hands', null, 61), item('Finger', null, 58)]), null, 'only a slot well below the rest');
}

// Stat tooltips explain the stat for the class
assert.ok(statTooltip('Hit', 'Hunter')!.includes('raid bosses'));
assert.ok(!statTooltip('Haste', 'Hunter')!.includes('level 70'), 'no Burning Crusade numbers');

// Cooldown names match regardless of case and curly apostrophes
assert.equal(cooldownFor('bestial wrath'), 120);
assert.equal(cooldownFor('Celestial Alignment'), undefined);
assert.equal(cooldownFor('Arcane Power'), 180);

// The same line from stored per-second amounts
const stored = seriesFromSeconds(Array.from({ length: 60 }, (_, i) => (i < 30 ? 2000 : 1000)), 1500);
assert.equal(stored.length, 60);
assert.ok(stored[5].dps > stored[50].dps, 'busy first half shows higher raid DPS');
assert.ok(Math.abs(stored.reduce((t, p) => t + p.dps, 0) / 60 - 1500) < 2);
assert.deepEqual(seriesFromSeconds(new Array(60).fill(0), 1500), [], 'nothing done: no line');

// Pet damage folded into the hunter's table ("Melee", "Gore") is split back out and labeled as the pet's
const withPet = buildSnapshot({
  host: 'forever.warcraftlogs.com', code: 'ABC', fight,
  actor: { id: 28, name: 'Suy', type: 'Player', subType: 'Hunter', petOwner: null },
  tables: {
    ...tables(51, []),
    dmg: { data: { entries: [
      { name: 'Auto Shot', guid: 75, total: 32_000, hitCount: 40 },
      { name: 'Melee', guid: 1, total: 14_000, hitCount: 40 },
      { name: 'Gore', guid: 35290, total: 1_300, hitCount: 5 },
    ] } },
    pets: [{ name: 'Kitty', entries: [{ name: 'Melee', guid: 1, total: 13_800, hitCount: 39, uses: 39 }, { name: 'Gore', guid: 35290, total: 1_300, hitCount: 5, uses: 5 }] }],
  },
  casts: castEvents([], [], 0, 0),
});
const petMelee = withPet.abilities.find((a) => a.name === 'Melee' && a.isPet)!;
assert.equal(petMelee.petName, 'Kitty');
assert.equal(petMelee.total, 13_800);
assert.equal(withPet.abilities.find((a) => a.name === 'Melee' && !a.isPet)?.total, 200, 'the hunter\u2019s own swings stay theirs');
assert.ok(withPet.abilities.find((a) => a.name === 'Gore')!.isPet);
assert.ok(Math.abs(withPet.abilities.reduce((t, a) => t + a.share, 0) - 1) < 1e-9);

// Healing: totals, overheal, parse and place among the healers, by spell
const heal = healingFrom({
  mine: { data: { entries: [
    { name: 'Greater Heal', guid: 1, total: 300_000, overheal: 340_000, hitCount: 100, critHitCount: 20, uses: 100 },
    { name: 'Renew', guid: 2, total: 100_000, overheal: 20_000, hitCount: 0, tickCount: 200, uses: 40 },
  ] } },
  everyone: { data: { entries: [{ id: 28, name: 'Suy', type: 'Priest', total: 400_000, activeTime: 160_000 }, { id: 5, name: 'Other', type: 'Druid', total: 500_000 }, { id: 9, name: 'Dps', type: 'Rogue', total: 1_000 }] } },
  rankings: { data: [{ roles: { healers: { characters: [{ name: 'Suy', rankPercent: 81 }, { name: 'Other', rankPercent: 90 }] } } }] },
}, 28, 200)!;
assert.equal(heal.total, 400_000);
assert.equal(heal.hps, 2000);
assert.equal(heal.overhealPct, 47.4);
assert.equal(heal.parse, 81);
assert.equal(heal.activePct, 80);
assert.deepEqual(heal.rank, { place: 2, of: 2 }, 'ranked among the healers only');
assert.equal(heal.abilities[0].overhealPct, 53.1);
const hf = healingFeedback(me, heal);
assert.ok(hf.work.some((f) => f.title.includes('overhealing')));
assert.ok(!hf.work.some((f) => f.title.startsWith('Greater Heal:')), 'below the 60% bar for one spell');
assert.ok(hf.good.some((f) => f.title === 'Healing parse 81'));
// Two healers: compared on healing, with where the gap comes from
const refHealer: any = { ...me, name: 'Other', total: 10_000, healing: { ...heal, hps: 3000, overhealPct: 20, abilities: [{ ...heal.abilities[1], name: 'Prayer of Mending', share: 0.4 }, ...heal.abilities] } };
const meHealer: any = { ...me, total: 10_000, healing: heal };
const vs = healingFeedback(meHealer, heal, refHealer);
assert.ok(vs.work.some((f) => f.title === '33% less healing per second than Other' && f.detail.includes('Prayer of Mending is 40% of their healing and 0% of yours')));
assert.ok(vs.work.some((f) => f.title === 'More overhealing than Other'));
assert.equal(healingFrom({ mine: { data: { entries: [] } }, everyone: null, rankings: null }, 28, 200), undefined, 'no healing: no Healing tab');

// Damage taken over time names what hit hardest
const takenLine = seriesFrom([
  { timestamp: 1000, amount: 500, ability: 'Melee' }, { timestamp: 10_000, amount: 9000, ability: 'Shatter' }, { timestamp: 10_500, amount: 100, ability: 'Melee' }, { timestamp: 20_000, amount: 400, ability: 'Melee' },
], 0, 30, 400, true);
assert.equal(takenLine[10].note, 'Mostly Shatter');
assert.equal(takenLine.length, 30);

// Cooldowns never pressed still count: a Beast Mastery hunter is expected to use Rapid Fire and Bestial Wrath
assert.deepEqual(expectedCooldowns('Hunter', 'BeastMastery').sort(), ['Bestial Wrath', 'Rapid Fire']);
assert.deepEqual(expectedCooldowns('Warrior', 'Protection'), [], 'tanks aren\u2019t expected to use damage cooldowns');
assert.deepEqual(expectedCooldowns('Warlock', 'Destruction'), []);

// One source of wording: the site's analysis says what the bot and the officers' lists say
{
  const me: any = { host: 'forever.warcraftlogs.com', fightSeconds: LIMITS.potionFight + 30, potions: { used: [], prePot: false }, dots: [{ name: 'Corruption', uptimePct: 70, sharePct: 10 }], consumes: { flask: false, elixirs: 0, food: true } };
  const fb = insightFeedback(me, false);
  assert.ok(fb.work.some((w) => w.title === say.potionMissed(null, false).title && w.detail === ADVICE.potion(false)), 'potion advice from the coach');
  assert.ok(fb.work.some((w) => w.detail === say.flaskMissing(null).detail), 'flask advice from the coach');
  assert.ok(fb.work.some((w) => w.title === say.dotsLow([{ name: 'Corruption', up: 70 }]).title), 'damage over time from the coach');
  assert.equal(asLine(say.cooldownsMissed([{ name: 'Rapid Fire', uses: 0, possible: 9 }, { name: 'Bestial Wrath', uses: 1, possible: 12 }], 'all 10 bosses')), `Rapid Fire and Bestial Wrath could be used more. Rapid Fire: never used, ready 9 times. Bestial Wrath: used once, ready 12 times (over all 10 bosses). ${ADVICE.cooldowns}`);
}

// Cooldowns in the fight summaries: counted from the fight's events when it's been read in full (the
// casts table can leave out spells cast once), and never called unused from the table alone
{
  const hunter = { id: 13, name: 'Suy', type: 'Hunter', icon: 'Hunter-BeastMastery', total: 1000 };
  const t = { damage: { data: { entries: [hunter] } }, casts: { data: { entries: [{ ...hunter, abilities: [{ name: 'Steady Shot', guid: 34120, total: 20 }] }] } } };
  const fight = { id: 1, encounterID: 652, name: 'Moroes', kill: true, startTime: 0, endTime: 60_000 };
  const tablesOnly = digestFromPack('fresh.warcraftlogs.com', { v: 1, fight, t } as any).players[0];
  assert.deepEqual(tablesOnly.cooldowns, [], 'a cooldown missing from the casts table isn\u2019t called unused');
  const full = { names: { 34120: ['Steady Shot'], 3045: ['Rapid Fire'] }, players: { 13: { casts: [[100, 3045], [200, 34120], [300, 34120]], dmg: [], pets: [], heal: [], autos: {}, buffs: { total: 60_000, auras: [] }, db: [], hb: [], tb: [], gear: [] } }, raid: [], lust: [], deaths: [] };
  const read = digestFromPack('fresh.warcraftlogs.com', { v: 1, fight, t, full } as any).players[0];
  assert.deepEqual(read.cooldowns.map((c) => `${c.name} ${c.uses}/${c.possible}`), ['Rapid Fire 1/1', 'Bestial Wrath 0/1']);
  assert.deepEqual(read.casts, [{ name: 'Steady Shot', count: 2 }, { name: 'Rapid Fire', count: 1 }]);
}

// Goals in words, and profile milestones (praise only)
{
  assert.equal(goalText({ kind: 'parse', target: 80, encounter: 'Gruul' }), '80+ parse on Gruul');
  assert.equal(goalText({ kind: 'deaths', target: 1, encounter: null }), 'No more than 1 death a raid');
  assert.equal(goalText({ kind: 'active', target: 95, encounter: null }), 'Active 95%+ on every boss in a raid');
  const now = new Date().toISOString();
  const m = milestones({
    bosses: [{ encounterId: 1, name: 'Prince', first: 60, latest: 96, best: 96, kills: 3, bestAt: { date: now, code: 'R1', fightId: 2 } }],
    raids: [{ code: 'R1', title: 'kara', date: now, bosses: 10, deaths: 0 }],
    attendance: { attended: 4, of: 4 },
  });
  assert.deepEqual(m.map((x) => x.title), ['Personal best: Prince', '96 on Prince', 'Untouchable', 'Perfect attendance']);
  assert.equal(milestones({ bosses: [], raids: [], attendance: { attended: 3, of: 4 } }).length, 0, 'nothing without something to praise');
}

console.log('\nAll analysis checks passed.');
