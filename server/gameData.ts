import { GAME } from './game.js';
// GAME CONTENT: spell lists and rules that depend on the game version (WoW Forever, level 60). IDs
// are Warcraft Logs ability IDs (the game's spell IDs); names are checked too, since WoW Forever has
// its own items.

/** Combat potions and runes by spell ID, where it's known. Everything else is found by name (below). */
export const POTION_IDS = new Set([
  17531, // Major Mana Potion ("Restore Mana")
  17534, // Major Healing Potion
  27869, // Dark Rune
  16666, // Demonic Rune
]);

/** A potion or rune: by ID, or by name ("Major Frenzy Potion", "Dark Rune", a mana potion's "Restore Mana"). */
export const isPotion = (id: number, name?: string) => POTION_IDS.has(id) || /\bpotion\b|\brune\b|^restore mana$/i.test(name ?? '');

/** Flasks, battle and guardian elixirs, and food buffs, by buff name. GAME CONTENT (Classic-style names). */
export const isFlask = (name: string) => /^flask\b|\bflask of\b|^supreme power$|^distilled wisdom$|^chromatic resistance$|^titans$/i.test(name.trim());
export const isElixir = (name: string) => /\belixir\b|^greater arcane elixir$|^mongoose$|^giants$|^greater agility$|^arcane elixir$/i.test(name.trim());
export const isFood = (name: string) => /^well fed$|^increased (stamina|agility|intellect|spirit|strength)$|^mana regeneration$/i.test(name.trim());

/**
 * Debuffs the raid keeps on the boss, grouped by effect (any one of a group counts). Only groups
 * someone applied during the fight are judged, so a raid without that class isn't marked down.
 */
export const MAINTENANCE: { label: string; names: string[] }[] = [
  { label: 'Armor reduction (Sunder / Expose Armor)', names: ['Sunder Armor', 'Expose Armor', 'Weakened Armor'] },
  { label: 'Faerie Fire', names: ['Faerie Fire', 'Faerie Fire (Feral)'] },
  { label: 'Curse of Recklessness', names: ['Curse of Recklessness'] },
  { label: 'Spell damage taken (Curse of the Elements)', names: ['Curse of the Elements', 'Master Poisoner', 'Fire Breath', 'Lightning Breath'] },
  { label: 'Misery', names: ['Misery'] },
  { label: 'Shadow Weaving', names: ['Shadow Weaving'] },
  { label: 'Improved Scorch', names: ['Fire Vulnerability'] },
  { label: 'Judgement of Wisdom', names: ['Judgement of Wisdom'] },
  { label: 'Judgement of Light', names: ['Judgement of Light'] },
  { label: "Hunter's Mark", names: ["Hunter's Mark"] },
  { label: 'Attack power reduction (Demoralizing Shout / Roar)', names: ['Demoralizing Shout', 'Demoralizing Roar'] },
  { label: 'Attack speed reduction (Thunder Clap)', names: ['Thunder Clap', 'Weakened Blows'] },
  { label: 'Physical damage taken (Blood Frenzy / Mangle)', names: ['Blood Frenzy', 'Physical Vulnerability'] },
  { label: 'Mangle', names: ['Mangle (Bear)', 'Mangle (Cat)', 'Mangle', 'Trauma'] },
  { label: 'Expose Weakness', names: ['Expose Weakness'] },
  { label: 'Healing taken reduction (Mortal Wounds)', names: ['Mortal Wounds'] },
];

/**
 * Ticking damage that isn't a damage-over-time spell you keep up (channels, ground effects and
 * passive procs), so its "uptime" says nothing about how you played.
 */
export const NOT_A_DOT = new Set([
  'Mind Flay', 'Drain Life', 'Drain Soul', 'Drain Mana', 'Arcane Missiles', 'Blizzard', 'Rain of Fire', 'Hurricane', 'Volley',
  'Consecration', 'Hellfire', 'Hellfire Effect', 'Death and Decay', 'Flamestrike', 'Explosive Trap Effect', 'Immolation Trap Effect',
  'Deep Wounds', 'Ignite', 'Seed of Corruption', 'Mind Sear',
]);

/**
 * Tanks: being critically hit by a boss's melee means the tank is short of the defense needed to stop
 * it. Only for this site's own game version.
 */
export const tankCanBeCritCapped = (host: string) => GAME.hosts.includes(host);
export const DEFENSE_CAP_NOTE = 'More defense stops bosses critting you: check your class guide for how much WoW Forever needs.';

/** A boss's auto attack. */
export const MELEE_ID = 1;

/** Auto attacks: never "avoidable", since tanks and melee are meant to take them. */
export const MELEE = /^(melee|auto attack|attack)$/i;

/**
 * Damage players do to themselves: never "avoidable" and never a reason to move. Shadow Word: Death
 * hits the priest who cast it, Hellfire burns the warlock channeling it, and so on. GAME CONTENT (Forever)
 */
const SELF_DAMAGE = /^(shadow word: death|hellfire( effect)?|life tap|bloodrage|demonic rune|goblin sapper charge)$/i;
export const isSelfDamage = (name: string) => SELF_DAMAGE.test(name.replace(/\s*\(rank \d+\)$/i, '').trim());

/** Damage taken that could count as "likely avoidable" (not melee, not self-inflicted). */
export const canBeAvoidable = (name: string) => !MELEE.test(name) && !isSelfDamage(name);
