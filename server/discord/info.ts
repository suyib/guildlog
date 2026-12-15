// GAME CONTENT (WoW Forever). /info content. Edit freely: this is plain data, shown as-is in Discord.
// WoW Forever's consumables aren't settled yet (its items differ from Classic's and Burning Crusade's),
// so this says what to look for by role and links to Wowhead's WoW Forever database for the items.
// Links go to Wowhead searches; the bot doesn't copy Wowhead's pages (their terms don't allow scraping).
import { BRAND, type MessageBody, linkButton, row } from './api.js';

const WOWHEAD = (process.env.WOWHEAD_BASE?.trim() || 'https://www.wowhead.com/forever').replace(/\/$/, '');
const search = (q: string) => `${WOWHEAD}/search?q=${encodeURIComponent(q)}`;

export type Role = 'physical' | 'caster' | 'healer' | 'tank';

interface Kit { flask: string; elixirs: string; food: string; potions: string; weapon: string; other: string }

/** What each role wants from each kind of consumable. Name items here once the guild settles on them. */
const CONSUMABLES: Record<Role, { label: string; kit: Kit }> = {
  physical: {
    label: 'Physical DPS (melee and hunters)',
    kit: {
      flask: 'One for attack power or Agility/Strength, if your level of flask exists.',
      elixirs: 'An Agility or Strength elixir, plus one for crit or attack power if they stack.',
      food: 'Agility, Strength or attack power food.',
      potions: 'A damage or haste potion during the fight; a mana potion for hunters.',
      weapon: 'A sharpening stone or weightstone (melee).',
      other: 'Explosives for engineers, and scrolls for Agility or Strength.',
    },
  },
  caster: {
    label: 'Caster DPS',
    kit: {
      flask: 'One for spell damage.',
      elixirs: 'A spell damage elixir (your school’s, if there is one), plus one for mana or Intellect.',
      food: 'Spell damage or mana regeneration food.',
      potions: 'A mana potion, and a damage potion if there is one for your school.',
      weapon: 'A wizard oil.',
      other: 'Runes that restore mana (they don’t share the potion cooldown).',
    },
  },
  healer: {
    label: 'Healers',
    kit: {
      flask: 'One for mana or healing.',
      elixirs: 'A healing elixir, plus one for mana regeneration.',
      food: 'Mana regeneration or healing food.',
      potions: 'Mana potions.',
      weapon: 'A mana oil.',
      other: 'Runes that restore mana.',
    },
  },
  tank: {
    label: 'Tanks',
    kit: {
      flask: 'One for Stamina or health.',
      elixirs: 'Armor or defense, plus Agility or Strength for threat.',
      food: 'Stamina food.',
      potions: 'Healing and armor potions.',
      weapon: 'A sharpening stone or weightstone.',
      other: 'Scrolls for armor or Stamina.',
    },
  },
};

export const ROLE_CHOICES = (Object.keys(CONSUMABLES) as Role[]).map((r) => ({ name: CONSUMABLES[r].label, value: r }));

export function consumablesMessage(role: Role): MessageBody {
  const { label, kit } = CONSUMABLES[role];
  return {
    embeds: [
      {
        title: `Raid consumables: ${label}`,
        color: BRAND,
        description: 'A flask, or elixirs instead, then food, a potion during the fight and a weapon buff. What to look for:',
        fields: [
          { name: 'Flask', value: kit.flask },
          { name: 'Elixirs (instead of a flask)', value: kit.elixirs },
          { name: 'Food', value: kit.food },
          { name: 'Potions', value: kit.potions },
          { name: 'Weapon', value: kit.weapon },
          { name: 'Also useful', value: kit.other },
        ],
        footer: { text: 'WoW Forever. Search Wowhead’s WoW Forever database for the items, and check your class guide for spec-specific picks.' },
      },
    ],
    components: [row(
      linkButton('Flasks on Wowhead', search('flask')),
      linkButton('Elixirs', search('elixir')),
      linkButton('Potions', search('potion')),
    )],
  };
}

/** /info lookup: links straight to Wowhead's WoW Forever search for anything else (items, spells, quests). */
export function lookupMessage(query: string): MessageBody {
  return {
    content: `Wowhead results for **${query}**:`,
    components: [row(linkButton(`Search "${query.slice(0, 60)}"`, search(query)))],
  };
}

export const RAID_CHECKLIST = ['Flask or elixirs', 'Food buff', 'Potions', 'Weapon oil or stone', 'Repaired gear', 'Reagents and ammo'];
