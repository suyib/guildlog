// GAME CONTENT (WoW Forever: no Bloodlust or Heroism).
// Buffs that any class can have, so they're fair to compare across classes.
export const GENERAL_BUFF_HINTS = [
  'Power Infusion', 'Leader of the Pack', 'Unleashed Rage', 'Trueshot Aura', 'Battle Shout',
  'Blessing', 'Fortitude', 'Mark of the Wild', 'Gift of the Wild', 'Arcane Brilliance', 'Arcane Intellect', 'Spirit',
  'Well Fed', 'Elixir', 'Flask', 'Potion', 'Haste', 'Agility', 'Strength', 'Drums', 'Totem', 'Windfury', 'Ferocious Inspiration',
];
export const isGeneralBuff = (name: string) => GENERAL_BUFF_HINTS.some((h) => name.includes(h));

/**
 * The same raid buff whatever version of it someone has: Greater Blessing of Kings is Blessing of
 * Kings, Prayer of Fortitude is Power Word: Fortitude, Gift of the Wild is Mark of the Wild. GAME CONTENT
 */
export function buffFamily(name: string): string {
  const n = name.replace(/^Greater /, '');
  if (/^(Prayer of Fortitude|Power Word: Fortitude)$/.test(n)) return 'Fortitude';
  if (/^(Gift of the Wild|Mark of the Wild)$/.test(n)) return 'Mark of the Wild';
  if (/^(Arcane Brilliance|Arcane Intellect)$/.test(n)) return 'Arcane Intellect';
  if (/^(Prayer of Spirit|Divine Spirit)$/.test(n)) return 'Divine Spirit';
  if (/^(Prayer of Shadow Protection|Shadow Protection)$/.test(n)) return 'Shadow Protection';
  return n;
}
