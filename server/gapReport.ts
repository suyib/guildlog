// Where a damage gap comes from: you against someone of your class (a comparison on the site, or the
// raid's top player of your class in the bot's DMs). Each point says how much damage per second is
// at stake when that can be worked out, so the list reads biggest first, like a coach going through
// the log with you. GAME CONTENT: the AoE spells and their advice.
import { buffFamily } from './buffs.js';
import type { Finding, GearItem, PlayerSnapshot, RaidDebuff } from './types.js';

/** Spells that hit several targets: the big gains on fights with adds. GAME CONTENT */
const AOE = /^(Volley|Explosive Trap( Effect)?|Multi-Shot|Blizzard|Arcane Explosion|Flamestrike|Cone of Cold|Consecration|Holy Nova|Hurricane|Swipe|Whirlwind|Cleave|Blade Flurry|Hellfire( Effect)?|Rain of Fire|Seed of Corruption|Chain Lightning|Magma Totem|Fire Nova( Totem)?|Thunder Clap|Goblin Sapper Charge|Shadowfury)\b/i;
/** How to use the common AoE spells, for the advice. GAME CONTENT */
const AOE_TIPS: Record<string, string> = {
  'Goblin Sapper Charge': 'It blows up around you, hitting everything near you (and you a little), on its own cooldown separate from traps. Use it when adds are stacked on or near you.',
  'Explosive Trap': 'Drop it under the adds when they\u2019re grouped; it has its own cooldown, so use it alongside Volley and a sapper.',
  Volley: 'Channel it on grouped adds or totems; on add fights it can be more damage than your whole single-target rotation.',
  'Multi-Shot': 'Use it on cooldown when two or more targets are near each other.',
};
/** Physical damage: boss armor lowers it, so armor debuffs explain a gap here. */
const PHYSICAL = /^(Auto Shot|Melee|Shoot|Attack|Aimed Shot|Multi-Shot|Steady Shot|Raptor Strike|Mongoose Bite|Heroic Strike|Mortal Strike|Bloodthirst|Whirlwind|Cleave|Sinister Strike|Backstab|Eviscerate|Shred|Claw|Rake|Ferocious Bite|Maul|Swipe|Crusader Strike|Stormstrike)\b/i;
/** Buffs a player keeps up themselves (aspects, auras, stances, armors, shields). GAME CONTENT */
const MAINTAINED = /^(Aspect of |.* Aura$|.* Stance$|Seal of |Inner Fire|Mage Armor|Ice Armor|Frost Armor|Molten Armor|Demon Armor|Demon Skin|Lightning Shield|Water Shield|Righteous Fury|Shadowform|Moonkin Form|Cat Form|Bear Form|Dire Bear Form|Tree of Life|Ghost Wolf)/;
/** Set bonuses and talents: not something to bring, but they change the numbers. GAME CONTENT */
export const NOT_BRINGABLE = /\bItem\b.*\bBonus\b|\bSet Bonus\b|^Lone Wolf$|^Rapid Killing$|^Rapid Recuperation$|^Careful Aim$|^Focused Fire$/;
/** Boss debuffs that lower armor, so physical hits land harder. */
const ARMOR = /Armor reduction|Faerie Fire|Curse of Recklessness/;

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const base = (name: string) => name.replace(/\s*\(Rank \d+\)$/i, '').replace(/\s*\(pet[^)]*\)$/i, '').trim();
const severityOf = (dps: number, myDps: number): Finding['severity'] => (dps >= Math.max(40, myDps * 0.1) ? 'high' : dps >= Math.max(15, myDps * 0.04) ? 'medium' : 'low');

export interface AbilityGap {
  name: string; aoe: boolean; theirDps: number; myDps: number; theirShare: number; myCasts: number; theirCasts: number;
  /** Fight lengths, so casts can be compared per minute when the fights are different lengths. */
  mySeconds: number; theirSeconds: number;
  /** Damage per hit (null when hits aren't known, as in the bot's raid summaries). */
  myAvg: number | null; theirAvg: number | null;
}

type Side = { totals: Map<string, number>; casts: Map<string, number>; hits?: Map<string, number>; seconds: number };

/**
 * Abilities that did more damage per second for them than for you, biggest first. totals: damage
 * by ability; seconds: fight time (several fights added up is fine).
 */
export function abilityGaps(mine: Side, theirs: Side): AbilityGap[] {
  const theirTotal = [...theirs.totals.values()].reduce((t, v) => t + v, 0) || 1;
  const theirAll = theirTotal / theirs.seconds;
  const avg = (side: Side, name: string) => {
    const h = side.hits?.get(name);
    return h ? (side.totals.get(name) ?? 0) / h : null;
  };
  const out: AbilityGap[] = [];
  for (const [name, total] of theirs.totals) {
    const theirDps = total / theirs.seconds;
    const myDps = (mine.totals.get(name) ?? 0) / mine.seconds;
    if (theirDps - myDps < Math.max(15, theirAll * 0.03)) continue;
    out.push({
      name, aoe: AOE.test(name), theirDps, myDps, theirShare: total / theirTotal,
      myCasts: mine.casts.get(name) ?? 0, theirCasts: theirs.casts.get(name) ?? 0,
      mySeconds: mine.seconds, theirSeconds: theirs.seconds, myAvg: avg(mine, name), theirAvg: avg(theirs, name),
    });
  }
  return out.sort((a, b) => b.theirDps - b.myDps - (a.theirDps - a.myDps));
}

/** Totals, casts and hits by ability name (ranks and pet names left out, so they line up between players). */
export function byAbility(rows: { name: string; total: number; hits?: number }[], casts: Record<string, number> | { name: string; count: number }[]) {
  const totals = new Map<string, number>();
  const hits = new Map<string, number>();
  for (const r of rows) {
    totals.set(base(r.name), (totals.get(base(r.name)) ?? 0) + r.total);
    if (r.hits) hits.set(base(r.name), (hits.get(base(r.name)) ?? 0) + r.hits);
  }
  const c = new Map<string, number>();
  const list = Array.isArray(casts) ? casts.map((x) => [x.name, x.count] as const) : Object.entries(casts);
  for (const [name, count] of list) c.set(base(name), (c.get(base(name)) ?? 0) + count);
  return { totals, casts: c, ...(hits.size ? { hits } : {}) };
}

const perMin = (casts: number, seconds: number) => (casts / (seconds / 60 || 1)).toFixed(1);

/**
 * One ability gap as a line of advice: casts per minute (fights can be different lengths) and damage
 * per hit, and which of the two makes the difference.
 */
export function abilityPoint(g: AbilityGap, who: string): { title: string; detail: string } {
  const theirRate = g.theirCasts / (g.theirSeconds / 60 || 1);
  const myRate = g.myCasts / (g.mySeconds / 60 || 1);
  const theirs = `${who}: ${n0(g.theirDps)} DPS (${Math.round(g.theirShare * 100)}% of their damage)` +
    (g.theirCasts ? `, ${g.theirCasts} cast${g.theirCasts === 1 ? '' : 's'} (${perMin(g.theirCasts, g.theirSeconds)} a minute)` : '') +
    (g.theirAvg ? ` averaging ${n0(g.theirAvg)}` : '');
  const yours = g.myCasts === 0 && g.myDps < 1
    ? 'you didn\u2019t cast it'
    : `you: ${n0(g.myDps)} DPS` + (g.myCasts ? `, ${g.myCasts} cast${g.myCasts === 1 ? '' : 's'} (${perMin(g.myCasts, g.mySeconds)} a minute)` : '') + (g.myAvg ? ` averaging ${n0(g.myAvg)}` : '');
  // What makes the difference: casting it more often, harder hits, or both
  const why: string[] = [];
  const auto = /^(Auto Shot|Shoot|Melee|Auto Attack|Attack)$/.test(g.name);
  if (g.myCasts && g.theirCasts) {
    if (theirRate > myRate * 1.15) why.push(auto ? 'their shots came faster (weapon speed and haste: Quick Shots, Rapid Fire, set bonuses), or you were moving or casting more' : 'they cast it more often for the time they had');
    if (g.myAvg && g.theirAvg && g.theirAvg > g.myAvg * 1.15) why.push('their hits were bigger (gear, crits, buffs or the boss\u2019s armor)');
  }
  const because = why.length ? ` The difference: ${why.join(', and ')}.` : '';
  const small = (g.myCasts && g.myCasts < 8) || (g.theirCasts && g.theirCasts < 8) ? ' With this few casts, one or two crits move the average a lot.' : '';
  if (g.aoe) {
    const tip = Object.entries(AOE_TIPS).find(([k]) => g.name.startsWith(k))?.[1] ?? 'On fights with adds or totems, AoE is where the big numbers are: use it whenever several targets are up.';
    return { title: `AoE: ${g.name}`, detail: `${theirs}; ${yours}. ${tip}${because}` };
  }
  return {
    title: g.myCasts === 0 && g.myDps < 1 ? `${g.name}: not used` : `More from ${g.name}`,
    detail: `${theirs}; ${yours}.${because}${small}`,
  };
}

/** The site: every point against a comparison of your class, with the DPS at stake. */
export function gapFindings(me: PlayerSnapshot, ref: PlayerSnapshot, myGear?: GearItem[], refGear?: GearItem[]): Finding[] {
  const out: Finding[] = [];
  const who = ref.name;

  // 1. Abilities they got more from (the AoE ones flagged)
  const castsOf = (s: PlayerSnapshot) => s.castCounts;
  const gaps = abilityGaps(
    { ...byAbility(me.abilities, castsOf(me)), seconds: me.fightSeconds || 1 },
    { ...byAbility(ref.abilities, castsOf(ref)), seconds: ref.fightSeconds || 1 },
  ).slice(0, 6);
  for (const g of gaps) out.push({ severity: severityOf(g.theirDps - g.myDps, me.dps), dps: Math.round(g.theirDps - g.myDps), ...abilityPoint(g, who) });

  // 2. Your own buffs (aspects, auras, stances) up for less of the fight
  // (only buffs you keep up yourself: procs and talents come and go on their own). A name can appear
  // twice (two spell IDs), so each counts once at its highest uptime.
  const top = (list: PlayerSnapshot['buffs']) => {
    const m = new Map<string, number>();
    for (const b of list) m.set(b.name, Math.max(m.get(b.name) ?? 0, b.uptimePct));
    return m;
  };
  const mine = top(me.buffs);
  for (const [name, up] of top(ref.buffs)) {
    const b = { name, uptimePct: up };
    if (up < 50 || !MAINTAINED.test(name)) continue;
    const m = mine.get(b.name) ?? 0;
    if (m < 5 || b.uptimePct - m < 30) continue; // never up is in "Buffs they had that you didn't"
    out.push({ severity: 'medium', title: `Keep ${b.name} up`, detail: `Up ${Math.round(m)}% of the fight against ${Math.round(b.uptimePct)}% for ${who}. A buff cast before the pull may not show in the log, so this can understate it; switch back to it straight after you need another.` });
  }

  // 3. Damage over time kept up for less of the fight
  for (const d of ref.dots ?? []) {
    const m = me.dots?.find((x) => x.name === d.name)?.uptimePct ?? 0;
    if (d.uptimePct - m >= 15) out.push({ severity: d.uptimePct - m >= 30 ? 'high' : 'medium', title: `Keep ${d.name} up`, detail: `${Math.round(m)}% uptime against ${Math.round(d.uptimePct)}% for ${who}. Refresh it just before it runs out.` });
  }

  // 4. Potions
  const myPots = me.potions?.used.length ?? 0;
  const theirPots = ref.potions?.used.length ?? 0;
  if (me.potions && ref.potions && theirPots > myPots) {
    out.push({ severity: 'medium', title: 'Use more potions', detail: `${myPots} potion${myPots === 1 ? '' : 's'} against ${theirPots} for ${who}. A damage or mana potion during the fight is free damage.` });
  }

  // 5. Enchants they have that you don't
  if (myGear?.length && refGear?.length) {
    const theirs = new Set(refGear.filter((g) => g.enchant || g.enchantId).map((g) => g.slotName));
    const missing = myGear.filter((g) => g.enchantable && !(g.enchant || g.enchantId) && theirs.has(g.slotName)).map((g) => g.slotName.toLowerCase());
    if (missing.length) {
      const used = enchantTips(myGear, [{ who, gear: refGear }]).filter((t) => !t.mine).map((t) => `${t.slot.toLowerCase()} (${t.better})`);
      out.push({ severity: missing.length >= 2 ? 'medium' : 'low', title: 'Enchants they have that you don’t', detail: `${who} has an enchant on: ${used.length ? used.join(', ') : missing.join(', ')}. Weapon and legs first: they’re usually the biggest gains.` });
    }
  }

  // 6. Not down to you: the boss's armor (their raid lowered it, yours didn't)
  const armorTheirs = (ref.raidDebuffs ?? []).filter((d) => ARMOR.test(d.label) && d.uptimePct >= 40);
  const armorMine = new Map((me.raidDebuffs ?? []).map((d) => [d.label, d.uptimePct]));
  const lacking = armorTheirs.filter((d) => (armorMine.get(d.label) ?? 0) < 20);
  if (lacking.length) {
    const phys = me.abilities.find((a) => !a.isPet && PHYSICAL.test(a.name) && a.avgHit);
    const theirPhys = phys ? ref.abilities.find((a) => a.name === phys.name && a.avgHit) : undefined;
    const hits = phys && theirPhys && theirPhys.avgHit! > phys.avgHit! * 1.2 ? ` Their ${phys.name} averaged ${n0(theirPhys.avgHit!)} against your ${n0(phys.avgHit!)}: physical damage lands harder on a boss with less armor.` : '';
    out.push({
      severity: 'medium',
      raid: true,
      title: 'Boss armor debuffs',
      detail: `${who}’s raid kept ${lacking.map((d) => `${d.label} ${d.uptimePct}%`).join(' and ')} on the boss; yours didn’t.${hits} Worth raising with your raid leader: it lifts every physical damage dealer.`,
    });
  }
  return out;
}

/** Enchantable slots with no enchant, weapon first (no comparison needed). */
export function missingEnchants(gear?: GearItem[]): Finding | null {
  const missing = (gear ?? []).filter((g) => g.enchantable && !(g.enchant || g.enchantId));
  if (!missing.length) return null;
  const order = (s: string) => (/hand|weapon|ranged|two/i.test(s) ? 0 : /legs|head/i.test(s) ? 1 : 2);
  const slots = missing.sort((a, b) => order(a.slotName) - order(b.slotName)).map((g) => g.slotName.toLowerCase());
  return { severity: missing.length >= 3 ? 'medium' : 'low', title: `No enchant on ${missing.length} slot${missing.length === 1 ? '' : 's'}`, detail: `${slots.join(', ')}. Cheap, permanent damage: the weapon first, then legs and head. The Gear tab shows each slot.` };
}

/** Raid debuffs a list holds that lower the boss's armor. */
export const armorDebuffs = (list?: RaidDebuff[]) => (list ?? []).filter((d) => ARMOR.test(d.label));

const SEV = { high: 0, medium: 1, low: 2 } as const;
/**
 * The site's "What to work on": the points against a comparison of your class first (biggest DPS
 * first), then everything else by how much it matters, and what isn't down to you last.
 */
export function rankFindings(base: Finding[], me: PlayerSnapshot, ref?: { snapshot: PlayerSnapshot; gear?: GearItem[] }, myGear?: GearItem[]): Finding[] {
  const gap = ref ? gapFindings(me, ref.snapshot, myGear, ref.gear) : [];
  const covered = new Set(gap.map((g) => g.title.replace(/^(AoE: |More from )/, '').replace(/: not used$/, '')));
  // Say each thing once: "Fewer X casts" is in the ability points above, a DoT's uptime and potions
  // in the points against them (which also give their numbers)
  const dotsAgainst = new Set(gap.filter((g) => g.title.startsWith('Keep ')).map((g) => g.title.replace(/^Keep (.+) up$/, '$1')));
  const potionsAgainst = gap.some((g) => g.title === 'Use more potions');
  const rest = base.filter((f) =>
    !(/^Fewer (.+) casts than/.test(f.title) && covered.has(f.title.replace(/^Fewer (.+) casts than.*$/, '$1'))) &&
    !(/^(.+) up \d+% of the time$/.test(f.title) && dotsAgainst.has(f.title.replace(/^(.+) up \d+% of the time$/, '$1'))) &&
    !(potionsAgainst && /^No potion used/.test(f.title)));
  const enchants = gap.some((g) => g.title.startsWith('Enchants')) ? null : missingEnchants(myGear);
  const gear = gearFindings(myGear, ref ? { name: ref.snapshot.name, gear: ref.gear } : undefined);
  return [...gap, ...rest, ...(enchants ? [enchants] : []), ...gear].sort((a, b) =>
    Number(!!a.raid) - Number(!!b.raid) || (b.dps ?? 0) - (a.dps ?? 0) || SEV[a.severity] - SEV[b.severity]);
}

// ---------- Gear: enchants and the weakest slot ----------

/** An enchant's main bonus: "+7 Agility" or "Healing and Spell Damage +8" -> 7 agility. Null when it has no number. */
export function enchantValue(text: string | null | undefined): { value: number; stat: string } | null {
  if (!text) return null;
  const lead = text.match(/^\+?(\d+)\s+([A-Za-z][A-Za-z' ]*?)(?:\s+and\b|$)/);
  if (lead) return { value: Number(lead[1]), stat: lead[2].trim().toLowerCase() };
  const trail = text.match(/^([A-Za-z][A-Za-z' ]*?)\s*\+(\d+)/);
  if (trail) return { value: Number(trail[2]), stat: trail[1].trim().toLowerCase() };
  return null;
}

export interface EnchantTip { slot: string; mine: string | null; better: string; who: string }

/**
 * Slots where someone else's enchant gives more of the same stat than yours, and, for slots with no
 * enchant, what they use there. others: players to learn from (a comparison, or your class in the raid).
 */
export function enchantTips(mine: GearItem[] | undefined, others: { who: string; gear?: GearItem[] }[]): EnchantTip[] {
  const out: EnchantTip[] = [];
  for (const g of (mine ?? []).filter((x) => x.enchantable)) {
    const theirs = others.flatMap((o) => (o.gear ?? []).filter((x) => x.slotName === g.slotName && x.enchant).map((x) => ({ who: o.who, text: x.enchant!, v: enchantValue(x.enchant) })));
    if (!theirs.length) continue;
    const myV = enchantValue(g.enchant);
    if (!g.enchant && !g.enchantId) {
      // No enchant: what they use there (the biggest number first)
      const top = [...theirs].sort((a, b) => (b.v?.value ?? 0) - (a.v?.value ?? 0))[0];
      out.push({ slot: g.slotName, mine: null, better: top.text, who: top.who });
      continue;
    }
    if (!myV) continue;
    const better = theirs.filter((t) => t.v && t.v.stat === myV.stat && t.v.value > myV.value).sort((a, b) => b.v!.value - a.v!.value)[0];
    if (better) out.push({ slot: g.slotName, mine: g.enchant ?? null, better: better.text, who: better.who });
  }
  return out;
}

/** The slot furthest below your average item level (at least 8 below), as an upgrade to look for. */
export function weakestSlot(gear: GearItem[] | undefined): { slot: string; name: string | null; itemLevel: number; average: number } | null {
  const known = (gear ?? []).filter((g) => g.itemLevel && !/shirt|tabard/i.test(g.slotName));
  if (known.length < 5) return null;
  const average = known.reduce((t, g) => t + g.itemLevel!, 0) / known.length;
  const low = [...known].sort((a, b) => a.itemLevel! - b.itemLevel!)[0];
  return low.itemLevel! <= average - 8 ? { slot: low.slotName, name: low.name, itemLevel: low.itemLevel!, average: Math.round(average * 10) / 10 } : null;
}

/** The two gear points as findings for the site (enchant tips against the comparison, if any). */
export function gearFindings(myGear: GearItem[] | undefined, ref?: { name: string; gear?: GearItem[] }): Finding[] {
  const out: Finding[] = [];
  const tips = ref ? enchantTips(myGear, [{ who: ref.name, gear: ref.gear }]).filter((t) => t.mine) : [];
  if (tips.length) {
    out.push({ severity: 'low', title: 'Stronger enchants are available', detail: tips.map((t) => `${t.slot.toLowerCase()}: ${t.mine} against ${t.who}\u2019s ${t.better}`).join('; ') + '.' });
  }
  const weak = weakestSlot(myGear);
  if (weak) out.push({ severity: 'low', title: `Upgrade your ${weak.slot.toLowerCase()}`, detail: `${weak.name ?? 'It'} is item level ${weak.itemLevel}, your weakest slot (your average is ${weak.average}).` });
  return out;
}

// ---------- Side by side: ability by ability, and what makes the comparison uneven ----------

export interface AbilityRow2 {
  name: string;
  me: { dps: number; casts: number; perMin: number; avg: number | null; crit: number | null } | null;
  them: { dps: number; casts: number; perMin: number; avg: number | null; crit: number | null } | null;
}

/**
 * Every ability either of you used, with damage per second, casts (and per minute: the fights can be
 * different lengths), damage per hit and crit, biggest difference first. Pets are added up as one row.
 */
export function abilitySideBySide(me: PlayerSnapshot, ref: PlayerSnapshot): AbilityRow2[] {
  const side = (s: PlayerSnapshot) => {
    const m = new Map<string, { total: number; hits: number; crits: number; casts: number }>();
    for (const a of s.abilities) {
      const k = a.isPet ? 'Pet (all abilities)' : base(a.name);
      const was = m.get(k) ?? { total: 0, hits: 0, crits: 0, casts: 0 };
      m.set(k, { total: was.total + a.total, hits: was.hits + a.hits, crits: was.crits + ((a.critPct ?? 0) / 100) * a.hits, casts: was.casts + (a.isPet ? 0 : s.castCounts[a.name] ?? a.casts) });
    }
    const minutes = (s.fightSeconds || 1) / 60;
    return new Map([...m].map(([k, v]) => [k, { dps: v.total / (s.fightSeconds || 1), casts: v.casts, perMin: v.casts / minutes, avg: v.hits ? v.total / v.hits : null, crit: v.hits ? (v.crits / v.hits) * 100 : null }]));
  };
  const a = side(me);
  const b = side(ref);
  return [...new Set([...a.keys(), ...b.keys()])]
    .map((name) => ({ name, me: a.get(name) ?? null, them: b.get(name) ?? null }))
    .sort((x, y) => Math.abs((y.them?.dps ?? 0) - (y.me?.dps ?? 0)) - Math.abs((x.them?.dps ?? 0) - (x.me?.dps ?? 0)));
}

/**
 * What makes a comparison uneven: the things that change the numbers that aren't how either of you
 * played (or are only partly). Shown next to the comparison so the gap isn't read as all one thing.
 */
export function comparisonCaveats(me: PlayerSnapshot, ref: PlayerSnapshot, myGear?: GearItem[], refGear?: GearItem[]): { title: string; detail: string }[] {
  const out: { title: string; detail: string }[] = [];
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  if (me.encounterId !== ref.encounterId) {
    out.push({ title: 'Different bosses', detail: `Yours was ${me.encounterName}, theirs ${ref.encounterName}. Bosses ask for different things (adds, movement, length), so most differences here won\u2019t be down to either of you.` });
  }
  const longer = Math.max(me.fightSeconds, ref.fightSeconds);
  const shorter = Math.min(me.fightSeconds, ref.fightSeconds);
  if (shorter > 0 && longer / shorter >= 1.25) {
    out.push({
      title: 'Fight length',
      detail: `Yours lasted ${mmss(me.fightSeconds)}, theirs ${mmss(ref.fightSeconds)}. In a shorter fight the opener (cooldowns, potion, trinkets and the first Aimed Shots) is a bigger part of the damage, so damage per second runs higher; spells on a cooldown get fewer uses in a short fight but count for more each. Casts a minute and damage per hit compare more fairly than DPS here.`,
    });
  }
  const hasAoE = (s: PlayerSnapshot) => s.abilities.some((a) => AOE.test(a.name) && a.hits >= 10);
  if (hasAoE(ref) !== hasAoE(me)) {
    out.push({ title: 'Number of targets', detail: `${hasAoE(ref) ? ref.name : 'You'} hit several targets at once. With adds up, AoE adds a lot of damage that a single-target fight can\u2019t, so part of the gap may be the pull, not the player.` });
  }
  const armor = (s: PlayerSnapshot) => armorDebuffs(s.raidDebuffs).filter((d) => d.uptimePct >= 40).map((d) => d.label);
  const myArmor = armor(me);
  const theirArmor = armor(ref);
  if (myArmor.length !== theirArmor.length) {
    out.push({ title: 'Boss armor', detail: `Armor debuffs on the boss: ${theirArmor.length ? theirArmor.join(', ') : 'none'} for them, ${myArmor.length ? myArmor.join(', ') : 'none'} for you. Physical damage (Auto Shot, Aimed Shot, pets, melee) changes with it; spells like Arcane Shot don\u2019t.` });
  }
  const names = (s: PlayerSnapshot) => new Set(s.buffs.filter((b) => b.uptimePct >= 50).map((b) => b.name));
  const mine = new Set([...names(me)].map(buffFamily));
  const theirs = names(ref);
  const extras = [...theirs].filter((n) => !mine.has(buffFamily(n)));
  const setOrTalent = extras.filter((n) => NOT_BRINGABLE.test(n)).map((n) => n.replace(/^[\d.]+ - Item - /, ''));
  if (setOrTalent.length) out.push({ title: 'Set bonuses and talents', detail: `They had ${setOrTalent.join(', ')}, and you didn\u2019t. These change the numbers without being anything you did differently in the fight.` });
  const raidBuffs = extras.filter((n) => !NOT_BRINGABLE.test(n) && /Blessing|Brilliance|Fortitude|Mark of|Prayer|Battle Shout|Trueshot|Totem|Aura$/.test(n));
  if (raidBuffs.length) out.push({ title: 'Raid buffs', detail: `They had ${raidBuffs.join(', ')} from their group; you didn\u2019t. That depends on who\u2019s in your raid and group.` });
  const myPet = me.abilities.filter((a) => a.isPet).reduce((t, a) => t + a.total, 0) / (me.total || 1);
  const theirPet = ref.abilities.filter((a) => a.isPet).reduce((t, a) => t + a.total, 0) / (ref.total || 1);
  if (Math.abs(myPet - theirPet) >= 0.1) out.push({ title: 'Pets', detail: `Pet damage was ${Math.round(myPet * 100)}% of yours and ${Math.round(theirPet * 100)}% of theirs${/Lone Wolf/.test([...theirs].join()) ? ' (they play without a pet, with Lone Wolf)' : ''}, so the rest of the damage isn\u2019t directly comparable.` });
  const lvl = (g?: GearItem[]) => {
    const xs = (g ?? []).map((x) => x.itemLevel).filter((v): v is number => !!v);
    return xs.length ? xs.reduce((t, v) => t + v, 0) / xs.length : null;
  };
  const myL = me.itemLevel ?? lvl(myGear);
  const theirL = ref.itemLevel ?? lvl(refGear);
  if (myL && theirL && Math.abs(theirL - myL) >= 2) out.push({ title: 'Gear', detail: `Item level ${Math.round(myL)} for you, ${Math.round(theirL)} for them. Better gear means bigger hits and more crits, which shows up in damage per hit.` });
  // Weapons (a different bow changes every Auto Shot and Aimed Shot)
  const weapons = (myGear ?? []).filter((g) => /^(main hand|off hand|one-hand|two-hand|ranged)$/i.test(g.slotName)).map((g) => ({ g, t: (refGear ?? []).find((x) => x.slotName === g.slotName) })).filter((x) => x.t && x.t.name !== x.g.name);
  if (weapons.length) out.push({ title: 'Weapons', detail: weapons.map(({ g, t }) => `${g.slotName.toLowerCase()}: your ${g.name ?? 'item'} (${g.itemLevel ?? '–'}) against their ${t!.name ?? 'item'} (${t!.itemLevel ?? '–'})`).join('; ') + '. Weapon damage feeds straight into ' + (me.className === 'Hunter' ? 'Auto Shot, Aimed Shot and Multi-Shot' : 'most of your damage') + '.' });
  const few = abilitySideBySide(me, ref).filter((r) => r.me && r.them && r.me.casts > 0 && r.them.casts > 0 && Math.min(r.me.casts, r.them.casts) < 8 && Math.max(r.me.dps, r.them.dps) > 20).map((r) => r.name);
  if (few.length) out.push({ title: 'Small numbers of casts', detail: `${few.slice(0, 3).join(', ')}: fewer than 8 casts each, so one or two crits (or misses) swing the average a lot.` });
  out.push({ title: 'One fight each', detail: 'This is one pull each. Luck with crits and procs, the boss\u2019s timing and where you stood all move the numbers; a pattern across several kills says more than one.' });
  return out;
}
