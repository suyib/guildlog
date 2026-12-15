// GAME CONTENT: WoW Forever (level 60). Major cooldowns to audit, by cast name, with the cooldown in
// seconds. A cooldown here is counted whenever someone casts it; only the ones in EXPECTED below
// also count when never pressed. Add Forever's own as they're confirmed in the logs.
import { LIMITS } from './coach.js';
const FOREVER: Record<string, number> = {
  // Hunter
  'Bestial Wrath': 120,
  'Rapid Fire': 300,
  // Paladin
  'Divine Favor': 120,
  // Warrior / rogue / others (common)
  'Recklessness': 1800,
  'Death Wish': 180,
  'Adrenaline Rush': 300,
  'Blade Flurry': 120,
  'Arcane Power': 180,
  'Combustion': 180,
  'Presence of Mind': 180,
  // Shaman: Elemental Mastery is Lightning Mastery in WoW Forever
  'Lightning Mastery': 120,
  'Inner Focus': 180,
  'Power Infusion': 180,
  // Racials
  'Blood Fury': 120,
  'Berserking': 180,
  // Common on-use trinkets (cast name)
  'Lust for Battle': 120,
  'Kiss of the Spider': 120,
  'Earthstrike': 120,
  'Badge of the Swarmguard': 180,
  'Jom Gabbar': 120,
};


/** Names compared without case or curly apostrophes ("Nature’s Vigil" = "Nature's Vigil"). */
const key = (name: string) => name.toLowerCase().replace(/[\u2018\u2019]/g, "'").trim();
const index = (table: Record<string, number>) => new Map(Object.entries(table).map(([n, s]) => [key(n), s]));
const BY_NAME = index(FOREVER);

/**
 * The big cooldowns every player of a class (or spec) has, so one that's never pressed still
 * counts as "0 of N" rather than going unnoticed. Only baseline and core spec spells: talents
 * outside the spec's own tree, racials and trinkets vary by player, so they're only counted when
 * used. Keys are "class" or "class-spec" as Warcraft Logs names them (lower case, no spaces).
 * GAME CONTENT (WoW Forever).
 */
const EXPECTED: Record<string, string[]> = {
  // Only cooldowns confirmed in WoW Forever (seen in its logs or its patch notes)
  hunter: ['Rapid Fire'],
  'hunter-beastmastery': ['Bestial Wrath'],
  'warrior-arms': ['Recklessness'],
  'warrior-fury': ['Recklessness'],
  'rogue-combat': ['Blade Flurry'],
  'shaman-elemental': ['Lightning Mastery'],
  'priest-discipline': ['Power Infusion'],
};

/** The cooldowns this class and spec are expected to use (see EXPECTED). */
export function expectedCooldowns(className: string, specName: string): string[] {
  const c = className.toLowerCase().replace(/\s+/g, '');
  const s = specName.toLowerCase().replace(/\s+/g, '');
  return [...new Set([...(EXPECTED[c] ?? []), ...(s ? EXPECTED[`${c}-${s}`] ?? [] : [])])].filter((n) => cooldownFor(n) !== undefined);
}

/** Cooldown in seconds for a cast, or undefined if it isn't a tracked cooldown. */
export function cooldownFor(name: string): number | undefined {
  return BY_NAME.get(key(name));
}

// Casts that don't count as "doing something" for gap detection.
export const IGNORE_FOR_GAPS = new Set(['Auto Shot', 'Shoot', 'Melee', 'Auto Attack', 'Attack']);

// A gap is any stretch with no non-auto casts longer than this many seconds.
export const GAP_SECONDS = LIMITS.gapSeconds;
