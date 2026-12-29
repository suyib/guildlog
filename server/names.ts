// Character names. WoW Forever characters have a first and a last name ("Rune Tjaman"), and Warcraft
// Logs names them that way, so a claim needs both to match the logs. GAME CONTENT
// Safe in the browser too.

/** One part of a name: letters (accents too), with an apostrophe or hyphen inside, 2 to 16 long. */
const PART = /^\p{L}[\p{L}'’-]{0,14}\p{L}$/u;

export const NAME_RULE = 'a first and a last name, letters only (e.g. Rune Tjaman)';

/** A name part as the game writes it: "rune" or "RUNE" -> "Rune". Mixed case is kept as typed ("McRae"). */
export const nameCase = (part: string) =>
  part === part.toLowerCase() || part === part.toUpperCase() ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part;

/** "rune  tjaman" or a first and last name given separately -> "Rune Tjaman"; null when it isn't a first and last name. */
export function fullName(first: string, last?: string): string | null {
  const parts = (last === undefined ? first : `${first} ${last}`).trim().split(/\s+/);
  return parts.length === 2 && parts.every((p) => PART.test(p)) ? parts.map(nameCase).join(' ') : null;
}
