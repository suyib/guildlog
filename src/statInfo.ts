// What each character stat does, shown as a tooltip on "Stats at the pull".
// GAME CONTENT (WoW Forever, level 60). Its exact conversions (how much of a stat gives 1%) aren't
// published, so these say what each stat does without the level-70 numbers they used to give.

const CASTERS = new Set(['Mage', 'Warlock', 'Priest']);
const HYBRID_CASTERS = new Set(['Paladin', 'Shaman', 'Druid']);


function strength(cls: string): string {
  if (cls === 'Warrior' || cls === 'Paladin' || cls === 'Shaman' || cls === 'Druid') {
    return `Each point gives 2 melee attack power${cls === 'Warrior' || cls === 'Paladin' ? ', plus a little block value with a shield' : ''}${cls === 'Druid' ? ' (in Cat and Bear Form)' : ''}.`;
  }
  if (cls === 'Hunter') return 'Each point gives 1 melee attack power. It does nothing for your shots, so it’s a low priority.';
  if (cls === 'Rogue') return 'Each point gives 1 attack power. Agility is better: it gives the same attack power plus crit.';
  return 'Gives a small amount of melee attack power, which you don’t use. Not useful for you.';
}

function agility(cls: string): string {
  const critPart = ['Hunter', 'Rogue', 'Druid'].includes(cls) ? ' Also adds crit chance.' : '';
  if (cls === 'Hunter') return `Your best stat. Each point gives 1 ranged attack power and 1 melee attack power.${critPart} Also adds armor and dodge.`;
  if (cls === 'Rogue') return `Each point gives 1 attack power.${critPart} Also adds armor and dodge.`;
  if (cls === 'Druid') return `In Cat Form each point gives 1 attack power.${critPart} Also adds armor and dodge, which matters in Bear Form.`;
  if (cls === 'Warrior' || cls === 'Paladin' || cls === 'Shaman') return 'Adds crit chance, armor and dodge.';
  return 'Adds armor and a little dodge. Not useful for your damage.';
}

function intellect(cls: string): string {
  if (cls === 'Hunter') return 'Each point gives 15 mana, so you can keep shooting longer. Marksmanship hunters with Careful Aim also gain ranged attack power from it.';
  if (cls === 'Warrior' || cls === 'Rogue') return 'Does nothing for you.';
  return 'Each point gives 15 mana and adds a little spell crit.';
}

function spirit(cls: string): string {
  if (CASTERS.has(cls) || HYBRID_CASTERS.has(cls)) return 'Regenerates mana while you aren’t casting (outside the five seconds after a spell), and health out of combat.';
  return 'Regenerates health and mana out of combat. Very little value in a raid for you.';
}

const RATING: Record<string, (cls: string) => string> = {
  Strength: strength,
  Agility: agility,
  Intellect: intellect,
  Spirit: spirit,
  Stamina: () => 'Each point gives 10 health. Helps you survive damage you can’t avoid.',
  Armor: () => 'Reduces physical damage you take.',
  'Attack Power': (cls) =>
    cls === 'Hunter'
      ? 'Melee attack power: only matters for Raptor Strike and melee swings. Ranged attack power is what powers your shots.'
      : 'Increases melee damage: 14 attack power adds 1 damage per second to your weapon, and many abilities scale with it.',
  'Ranged Attack Power': () => 'Powers every shot: 14 ranged attack power adds 1 damage per second, and many shots scale with it directly.',
  'Spell Power': () => 'Increases the damage (and usually healing) of your spells.',
  'Spell Damage': () => 'Increases the damage of your spells.',
  Healing: () => 'Increases the healing done by your spells.',
  Crit: (cls) =>
    CASTERS.has(cls)
      ? 'Melee and ranged crit chance. Spell crit is the one that matters for you.'
      : 'Chance for attacks to deal double damage.',
  'Spell Crit': () => 'Chance for spells to deal 150% damage (or healing).',
  Hit: (cls) =>
    CASTERS.has(cls)
      ? 'Melee and ranged hit. Spell hit is the one that matters for you.'
      : `Reduces misses, so fewer ${cls === 'Hunter' ? 'shots' : 'special attacks'} miss raid bosses (talents with hit count toward it).`,
  'Spell Hit': () => 'Reduces resisted spells against raid bosses (talents with spell hit count toward it).',
  Haste: (cls) =>
    cls === 'Hunter'
      ? 'Makes Auto Shot fire faster.'
      : 'Makes you attack faster.',
  'Spell Haste': () => 'Shortens cast times.',
  Expertise: () => 'Reduces the chance your melee attacks are dodged or parried.',
  'Armor Penetration': () => 'Ignores some of the target’s armor, so physical attacks hit harder.',
  Mp5: () => 'Mana restored every 5 seconds, even while casting.',
  Defense: () => 'Tank stat: reduces the chance to be crit, hit, and adds dodge, parry and block. Tanks need enough to stop raid bosses critting them.',
  Dodge: () => 'Chance to dodge melee attacks.',
  Parry: () => 'Chance to parry melee attacks from the front.',
  Block: () => 'Chance to block melee attacks with a shield.',
  Resilience: () => 'Player-versus-player stat: reduces crits and damage from other players. Does nothing against bosses.',
};

/** Tooltip text for a stat, tailored to the class where it matters. Null when there's nothing useful to say. */
export function statTooltip(stat: string, className: string): string | null {
  const fn = RATING[stat] ?? RATING[stat.replace(/ Rating$/i, '')];
  return fn ? fn(className) : null;
}
