// Milestones on a profile: things to be proud of, worked out from what the profile already has (no
// extra storage). Praise only, so the ones that need nothing private (personal bests, top parses,
// raids without a death) also show on a profile's share link. Safe in the browser too.
// GAME CONTENT: the icons (file names on the icon CDN).
import type { BossTrend, CharacterRaid, Milestone, PlayerGoal } from './types.js';

/** "75+ parse on Gruul", "No more than 1 death a raid", "Active 95%+ on any boss" */
export function goalText(g: Pick<PlayerGoal, 'kind' | 'target' | 'encounter'>): string {
  if (g.kind === 'deaths') return g.encounter ? `No more than ${g.target} death${g.target === 1 ? '' : 's'} on ${g.encounter}` : `No more than ${g.target} death${g.target === 1 ? '' : 's'} a raid`;
  if (g.kind === 'active') return `Active ${g.target}%+ on ${g.encounter ?? 'every boss in a raid'}`;
  return `${g.target}+ parse on ${g.encounter ?? 'any boss'}`;
}


const RECENT = 28 * 86_400_000;
const short = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function milestones(input: {
  bosses: BossTrend[];
  raids: Pick<CharacterRaid, 'code' | 'title' | 'date' | 'bosses' | 'deaths'>[];
  /** Only on your own profile: attendance and goals are yours alone. */
  attendance?: { attended: number; of: number } | null;
  goals?: PlayerGoal[];
}): Milestone[] {
  const out: Milestone[] = [];
  const now = Date.now();
  // A new personal best in the last 4 weeks (beating an earlier kill)
  for (const b of input.bosses) {
    if (b.best === null || !b.bestAt || b.kills < 2 || now - new Date(b.bestAt.date).getTime() > RECENT) continue;
    out.push({ key: `pb-${b.encounterId}`, icon: 'achievement_bg_topdps', title: `Personal best: ${b.name}`, sub: `${b.best} on ${short(b.bestAt.date)}` });
  }
  // Top parses: 95 and up
  for (const b of input.bosses.filter((x) => x.best !== null && x.best >= 95).slice(0, 3)) {
    out.push({ key: `top-${b.encounterId}`, icon: 'inv_misc_trophy_argent', title: `${b.best} on ${b.name}`, sub: 'A top parse' });
  }
  // The latest full raid without a single death
  const clean = input.raids.find((r) => r.bosses >= 3 && r.deaths === 0);
  if (clean) out.push({ key: `clean-${clean.code}`, icon: 'spell_holy_resurrection', title: 'Untouchable', sub: `No deaths in ${clean.title} (${short(clean.date)})` });
  const a = input.attendance;
  if (a && a.of >= 3 && a.attended === a.of) out.push({ key: 'attendance', icon: 'inv_misc_pocketwatch_01', title: 'Perfect attendance', sub: `Every raid in the last 8 weeks (${a.of})` });
  for (const g of (input.goals ?? []).filter((x) => x.achievedAt).slice(0, 2)) {
    out.push({ key: `goal-${g.id}`, icon: 'achievement_general', title: 'Goal reached', sub: `${g.character}: ${goalText(g)} (${short(g.achievedAt!)})` });
  }
  return out.slice(0, 6);
}
