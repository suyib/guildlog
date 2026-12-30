// Where a damage gap comes from: you against someone of your class (a comparison on the site, or the
// raid's top player of your class in the bot's DMs). Each point says how much damage per second is
// at stake when that can be worked out, so the list reads biggest first, like a coach going through
// the log with you. GAME CONTENT: the AoE spells and their advice.
import type { Finding, GearItem, PlayerSnapshot, RaidDebuff } from './types.js';

/** Spells that hit several targets: the big gains on fights with adds. GAME CONTENT */
const AOE = /^(Volley|Explosive Trap( Effect)?|Multi-Shot|Blizzard|Arcane Explosion|Flamestrike|Cone of Cold|Consecration|Holy Nova|Hurricane|Swipe|Whirlwind|Cleave|Blade Flurry|Hellfire( Effect)?|Rain of Fire|Seed of Corruption|Chain Lightning|Magma Totem|Fire Nova( Totem)?|Thunder Clap|Goblin Sapper Charge|Shadowfury)\b/i;
/** Physical damage: boss armor lowers it, so armor debuffs explain a gap here. */
const PHYSICAL = /^(Auto Shot|Melee|Shoot|Attack|Aimed Shot|Multi-Shot|Steady Shot|Raptor Strike|Mongoose Bite|Heroic Strike|Mortal Strike|Bloodthirst|Whirlwind|Cleave|Sinister Strike|Backstab|Eviscerate|Shred|Claw|Rake|Ferocious Bite|Maul|Swipe|Crusader Strike|Stormstrike)\b/i;
/** Boss debuffs that lower armor, so physical hits land harder. */
const ARMOR = /Armor reduction|Faerie Fire|Curse of Recklessness/;

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const base = (name: string) => name.replace(/\s*\(Rank \d+\)$/i, '').replace(/\s*\(pet[^)]*\)$/i, '').trim();
const severityOf = (dps: number, myDps: number): Finding['severity'] => (dps >= Math.max(40, myDps * 0.1) ? 'high' : dps >= Math.max(15, myDps * 0.04) ? 'medium' : 'low');

export interface AbilityGap { name: string; aoe: boolean; theirDps: number; myDps: number; theirShare: number; myCasts: number; theirCasts: number }

/**
 * Abilities that did more damage per second for them than for you, biggest first. totals: damage
 * by ability; seconds: fight time (several fights added up is fine).
 */
export function abilityGaps(
  mine: { totals: Map<string, number>; casts: Map<string, number>; seconds: number },
  theirs: { totals: Map<string, number>; casts: Map<string, number>; seconds: number },
): AbilityGap[] {
  const theirTotal = [...theirs.totals.values()].reduce((t, v) => t + v, 0) || 1;
  const theirAll = theirTotal / theirs.seconds;
  const out: AbilityGap[] = [];
  for (const [name, total] of theirs.totals) {
    const theirDps = total / theirs.seconds;
    const myDps = (mine.totals.get(name) ?? 0) / mine.seconds;
    if (theirDps - myDps < Math.max(15, theirAll * 0.03)) continue;
    out.push({ name, aoe: AOE.test(name), theirDps, myDps, theirShare: total / theirTotal, myCasts: mine.casts.get(name) ?? 0, theirCasts: theirs.casts.get(name) ?? 0 });
  }
  return out.sort((a, b) => b.theirDps - b.myDps - (a.theirDps - a.myDps));
}

/** Totals and casts by ability name (ranks and pet names left out, so they line up between players). */
export function byAbility(rows: { name: string; total: number }[], casts: Record<string, number> | { name: string; count: number }[]) {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(base(r.name), (totals.get(base(r.name)) ?? 0) + r.total);
  const c = new Map<string, number>();
  const list = Array.isArray(casts) ? casts.map((x) => [x.name, x.count] as const) : Object.entries(casts);
  for (const [name, count] of list) c.set(base(name), (c.get(base(name)) ?? 0) + count);
  return { totals, casts: c };
}

/** One ability gap as a line of advice. */
export function abilityPoint(g: AbilityGap, who: string): { title: string; detail: string } {
  const theirs = `${who} did ${n0(g.theirDps)} DPS with it (${Math.round(g.theirShare * 100)}% of their damage)`;
  const yours = g.myCasts === 0 && g.myDps < 1 ? 'you didn’t cast it' : `you did ${n0(g.myDps)} DPS${g.myCasts ? ` from ${g.myCasts} cast${g.myCasts === 1 ? '' : 's'}${g.theirCasts ? ` against their ${g.theirCasts}` : ''}` : ''}`;
  if (g.aoe) {
    return {
      title: `AoE: ${g.name}`,
      detail: `${theirs}; ${yours}. On fights with adds or totems, AoE is where the big numbers are: use it whenever several targets are up.`,
    };
  }
  return {
    title: g.myCasts === 0 && g.myDps < 1 ? `${g.name}: not used` : `More from ${g.name}`,
    detail: `${theirs}; ${yours}.${g.theirCasts > g.myCasts * 1.15 ? ' Most of the difference is casting it more often.' : g.theirCasts ? ' You cast it about as often, so theirs hit harder (gear, crits or the boss’s armor).' : ''}`,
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
  ).slice(0, 4);
  for (const g of gaps) out.push({ severity: severityOf(g.theirDps - g.myDps, me.dps), dps: Math.round(g.theirDps - g.myDps), ...abilityPoint(g, who) });

  // 2. Your own buffs (aspects, auras, stances) up for less of the fight
  const mine = new Map(me.buffs.map((b) => [b.name, b.uptimePct]));
  for (const b of ref.buffs.filter((x) => x.uptimePct >= 50)) {
    const m = mine.get(b.name) ?? 0;
    if (m < 5 || b.uptimePct - m < 30) continue; // never up is in "Buffs they had that you didn't"
    if (/Flask|Elixir|Well Fed|Potion|Blessing|Prayer|Mark of|Arcane Brilliance|Fortitude|Totem|Battle Shout|Trueshot Aura/i.test(b.name)) continue;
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
  // "Fewer X casts" says the same as the ability points above
  const rest = base.filter((f) => !(/^Fewer (.+) casts than/.test(f.title) && covered.has(f.title.replace(/^Fewer (.+) casts than.*$/, '$1'))));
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
