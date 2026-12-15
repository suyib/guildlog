// Character names. WoW Forever characters have a first and a last name ("Rune Tjaman"), and Warcraft
// Logs names them that way, so a claim needs both to match the logs. GAME CONTENT
// Safe in the browser too.

/** One part of a name: letters (accents too), with an apostrophe or hyphen inside, 2 to 16 long. */
const PART = /^\p{L}[\p{L}'’-]{0,14}\p{L}$/u;

export const NAME_RULE = 'a first and a last name, letters only (e.g. Rune Tjaman)';

/** "rune  tjaman" or a first and last name given separately -> "rune tjaman"; null when it isn't a first and last name. */
export function fullName(first: string, last?: string): string | null {
  const parts = (last === undefined ? first : `${first} ${last}`).trim().split(/\s+/);
  return parts.length === 2 && parts.every((p) => PART.test(p)) ? parts.join(' ') : null;
}
