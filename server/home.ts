// The home page (the guild page) and each person's profile (their claimed characters).
// Built from what's already stored: Past raids cards, the bot's raid summaries, claims and saved
// analyses. Warcraft Logs is only asked for the guild's ranks (hourly) and a character's level.
import { listRaids } from './archive.js';
import { characterLevel } from './blizzard.js';
import { dbEnabled, listHistory, rest } from './db.js';
import { type FightDigest, type PlayerDigest, healsMost } from './discord/digest.js';
import { approvedClaimsFor, claimsFor, recentRaids } from './discord/store.js';
import { reportRegion, storedDigests } from './pack.js';
import { historyFor, trendFor } from './benchmarks.js';
import { goalsFor } from './goals.js';
import { rankings, roster, wclGuild, zoneProgress } from './guildPage.js';
import { discordGuild, guildSettings } from './guildSettings.js';
import type { Session } from './auth.js';
import type { HomeData, ProfileCharacter, ProfileData, ProfileVisibility, SavedRaid, SharedProfile, SideCard } from './types.js';
import { membership } from './officers.js';
import { LIMITS } from './coach.js';
import { milestones } from './milestones.js';
import { discordRank, effectiveRank } from './ranks.js';

const WEEK = 7 * 86_400_000;
const avg = (xs: number[]) => (xs.length ? xs.reduce((t, v) => t + v, 0) / xs.length : null);

/** The guild's Discord server: name, icon and member counts (via the bot). */
/** The guild for the home page: details set on the Admin page win over Discord's. */
async function guildInfo(): Promise<HomeData['guild']> {
  const [g, s] = await Promise.all([discordGuild(), guildSettings()]);
  if (!g && !s.name) return null;
  return { name: s.name ?? g?.name ?? '', icon: s.icon ?? g?.icon ?? null, about: s.about, members: g?.members ?? null, online: g?.online ?? null };
}

/** The next raid someone set a reminder for with /remind. */
async function nextRaid(): Promise<HomeData['nextRaid']> {
  const now = encodeURIComponent(new Date().toISOString());
  const rows: { payload: { message?: string; place?: string | null; gatherAt?: string } }[] =
    (await rest(`bot_reminders?select=payload&payload->>gatherAt=gt.${now}&order=send_at.asc&limit=1`).catch(() => [])) ?? [];
  const p = rows[0]?.payload;
  return p?.gatherAt ? { message: p.message ?? 'Raid', place: p.place ?? null, gatherAt: p.gatherAt } : null;
}

/**
 * The home page's data (and the Guild page's). `days`: the period for the numbers, roster, best
 * parses and schedule (8 weeks unless the Guild page picks another).
 */
export async function homeData(session: Session | null, days = 56): Promise<HomeData> {
  const [guild, next, list, recent, claims] = await Promise.all([
    guildInfo(),
    dbEnabled() ? nextRaid() : Promise.resolve(null),
    dbEnabled() ? listRaids().catch(() => ({ raids: [] as SavedRaid[], archiveDays: 90 })) : Promise.resolve({ raids: [] as SavedRaid[], archiveDays: 90 }),
    dbEnabled() ? listHistory(6).catch(() => []) : Promise.resolve([]),
    session?.uid && dbEnabled() ? claimsFor(session.uid).catch(() => []) : Promise.resolve([]),
  ]);
  const dated = list.raids.filter((r) => r.startTime && r.card);
  const within = (d: number) => dated.filter((r) => Date.now() - new Date(r.startTime!).getTime() <= d * 86_400_000);
  const last8 = within(days);
  // Active raiders: the last 4 weeks on the usual 8-week view, otherwise the whole period
  const last4 = within(days === 56 ? 28 : days);
  const raiders = new Set(last4.flatMap((r) => r.card!.raiders.map((p) => p.name)));
  // Highlights from the latest raid that's been read in full
  const latest = dated.find((r) => (r.card!.summarized ?? r.card!.kills) >= r.card!.kills) ?? null;
  // Progress in each raid, with the guild's Warcraft Logs ranks when they're available
  const zones = await zoneProgress(list.raids).catch(() => []);
  const { guild: wcl, ranks } = await wclGuild(zones.map((z) => z.id)).catch(() => ({ guild: null, ranks: new Map() }));
  for (const z of zones) z.ranks = ranks.get(z.id) ?? null;
  const people = roster(list.raids, days);
  const ranked = await rankings(zones, people, days).catch(() => []);
  return {
    guild,
    nextRaid: next,
    stats: {
      raids8w: last8.length,
      fullClears8w: last8.filter((r) => r.card!.kills > 0 && r.card!.bosses.every((b) => b.kill)).length,
      avgRaidSeconds: avg(last8.map((r) => r.card!.raidSeconds).filter((v) => v > 0)),
      activeRaiders4w: raiders.size,
    },
    // Including raids still being read, so a new raid shows up straight away
    latestRaids: list.raids.filter((r) => r.startTime).slice(0, 8),
    highlights: latest?.card?.feedback.good.slice(0, 3) ?? [],
    recentAnalyses: recent,
    myCharacters: claims.map((c) => ({ name: c.character, status: c.status })),
    wcl,
    zones,
    roster: people,
    rankings: ranked,
    schedule: last8.filter((r) => r.card!.raidSeconds > 0).map((r) => ({ start: r.startTime!, seconds: r.card!.raidSeconds })),
    days,
  };
}

// ---------- Profile ----------

/** Raids to look through for a character: Past raids first, then any the bot knows. */
async function raidCodes(): Promise<{ host: string; code: string; title: string; date: string }[]> {
  const [list, bot] = await Promise.all([listRaids().catch(() => ({ raids: [] as SavedRaid[] })), recentRaids(10).catch(() => [])]);
  const out = new Map<string, { host: string; code: string; title: string; date: string }>();
  for (const r of list.raids) if (r.startTime) out.set(r.code, { host: r.host, code: r.code, title: r.title ?? r.code, date: r.startTime });
  for (const r of bot) if (!out.has(r.report_code)) out.set(r.report_code, { host: r.host, code: r.report_code, title: r.title ?? r.report_code, date: r.started_at });
  return [...out.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
}

export async function profileData(session: Session): Promise<ProfileData> {
  if (!session.uid) throw new Error('Sign in with Discord to see your profile.');
  const [claims, raids, me, users, list, goals] = await Promise.all([
    claimsFor(session.uid).catch(() => []),
    raidCodes(),
    membership(session.uid, session.gid).catch(() => null),
    rest(`site_users?discord_id=eq.${encodeURIComponent(session.uid)}&select=*`).catch(() => []),
    listRaids().catch(() => ({ raids: [] as SavedRaid[] })),
    goalsFor(session.uid).catch(() => []),
  ]);
  // Each raid's stored summaries, read once and shared by all of this person's characters
  const fightsByCode = new Map<string, Promise<FightDigest[]>>();
  const fightsOf = (code: string) => {
    if (!fightsByCode.has(code)) fightsByCode.set(code, storedDigests(code).catch(() => []));
    return fightsByCode.get(code)!;
  };
  const cards = list.raids.filter((r) => r.startTime && r.card);
  const ago = (r: SavedRaid) => Date.now() - new Date(r.startTime!).getTime();
  const recent8 = cards.filter((r) => ago(r) <= 8 * WEEK);
  const recent4 = cards.filter((r) => ago(r) <= 4 * WEEK);
  // Each raid's address, name and average item level, for the Raids and Gear tabs
  const raidInfo = new Map<string, { host: string; title: string; itemLevel: number | null }>();
  for (const r of raids) raidInfo.set(r.code, { host: r.host, title: r.title, itemLevel: null });
  for (const r of list.raids) raidInfo.set(r.code, { host: r.host, title: r.title ?? r.code, itemLevel: r.card?.avgItemLevel ?? null });

  const characters = await Promise.all(claims.map(async (c): Promise<ProfileCharacter> => {
    const key = c.character.toLowerCase();
    const mineIn = (fights: FightDigest[]) => fights
      .map((f) => ({ f, p: f.players.find((p) => p.name.toLowerCase() === key && (!c.realm || !p.server || p.server.toLowerCase() === c.realm.toLowerCase())) }))
      .filter((x): x is { f: FightDigest; p: PlayerDigest } => !!x.p);
    const history = await historyFor(c.character).catch(() => null);
    const inCard = (r: SavedRaid) => r.card!.raiders.find((p) => p.name.toLowerCase() === key);
    const fromCard = cards.map(inCard).find(Boolean);
    const charRaids = (history?.raids ?? []).map((r) => {
      const info = raidInfo.get(r.code);
      return { ...r, host: info?.host ?? null, title: info?.title ?? r.code, raidItemLevel: info?.itemLevel ?? null };
    });
    // Best parses with what's needed to open that fight's analysis
    const bosses = await Promise.all((history?.bosses ?? []).map(async (b) => {
      const at = b.bestAt;
      const host = at ? raidInfo.get(at.code)?.host : undefined;
      if (!at || !host) return b;
      const p = mineIn((await fightsOf(at.code)).filter((f) => f.id === at.fightId))[0]?.p;
      return { ...b, bestAt: { ...at, host, ...(p ? { playerId: p.id } : {}) } };
    }));
    // Consumables over the last 4 weeks, from the fight summaries
    const lastCodes = charRaids.filter((r) => Date.now() - new Date(r.date).getTime() <= 4 * WEEK).map((r) => r.code);
    const recentRows = (await Promise.all(lastCodes.map(async (code) => mineIn((await fightsOf(code)).filter((f) => f.kill))))).flat();
    const base: ProfileCharacter = {
      // As the game writes it, not as it was typed in /claim
      name: history?.latest?.name || c.character, realm: c.realm, status: c.status,
      className: fromCard?.className ?? history?.latest?.className ?? null, specName: fromCard?.specName ?? history?.latest?.specName ?? null, role: fromCard?.role ?? null,
      level: null, itemLevel: history?.latest?.itemLevel ?? null, healer: fromCard?.role === 'healer',
      attendance: { attended: recent8.filter(inCard).length, of: recent8.length },
      raidsAttended: cards.filter(inCard).length,
      lastRaid: null, stats: [],
      trend: await trendFor(c.character).catch(() => []),
      bosses,
      goals: goals.filter((g) => g.character.toLowerCase() === key),
      raids: charRaids,
      overview: {
        parse: history?.recent.parse ?? null, parseBefore: history?.before.parse ?? null,
        deathsPerKill: history?.recent.deathsPerKill ?? null, deathsBefore: history?.before.deathsPerKill ?? null,
        kills: history?.recent.kills ?? 0,
        attended: recent4.filter(inCard).length, of: recent4.length,
        consumables: consumablesPct(recentRows),
      },
    };
    // The most recent raid this character was in, from the bot's summaries
    for (const r of raids) {
      const rows = mineIn(await fightsOf(r.code));
      if (!rows.length) continue;
      const last = rows.at(-1)!.p;
      const healer = rows.filter((x) => healsMost(x.p)).length * 2 > rows.length;
      const parseOf = (p: PlayerDigest) => (healer ? p.healing?.parse ?? null : p.parse);
      const parses = rows.map((x) => parseOf(x.p)).filter((v): v is number => v !== null);
      const best = [...rows].sort((a, b) => (parseOf(b.p) ?? -1) - (parseOf(a.p) ?? -1))[0];
      const seconds = rows.reduce((t, x) => t + x.f.seconds, 0) || 1;
      const realm = c.realm || last.server;
      const region = realm ? await reportRegion(r.host, r.code).catch(() => null) : null;
      const level = region && realm ? await characterLevel(region, realm, c.character).catch(() => null) : null;
      const withStats = [...rows].reverse().find((x) => x.p.stats?.length)?.p;
      const withGear = [...rows].reverse().find((x) => x.p.gear?.length)?.p;
      return {
        ...base,
        name: last.name || base.name,
        realm: c.realm ?? last.server ?? null,
        className: last.className || base.className,
        specName: last.specName || base.specName,
        role: last.role ?? base.role,
        healer,
        level,
        itemLevel: last.itemLevel,
        stats: withStats?.stats?.slice(0, 8) ?? [],
        gear: withGear?.gear,
        lastRaid: {
          host: r.host, code: r.code, title: r.title, date: r.date,
          bosses: rows.length,
          avgParse: parses.length ? Math.round(parses.reduce((t, v) => t + v, 0) / parses.length) : null,
          perSecond: healer ? rows.reduce((t, x) => t + (x.p.healing?.total ?? 0), 0) / seconds : rows.reduce((t, x) => t + x.p.total, 0) / seconds,
          deaths: rows.reduce((t, x) => t + x.p.deaths.length, 0),
          best: { fightId: best.f.id, playerId: best.p.id, boss: best.f.name, parse: parseOf(best.p) },
        },
      };
    }
    return base;
  }));

  const u = users?.[0] ?? {};
  const main = typeof u.main_character === 'string' ? characters.find((c) => c.name.toLowerCase() === u.main_character.toLowerCase())?.name ?? null : null;
  return {
    name: u.display_name || session.name || 'You',
    rank: effectiveRank(session.uid, u.rank, me ? discordRank(me) : session.officer ? 'officer' : 'raider'),
    avatar: session.avatar ? `https://cdn.discordapp.com/avatars/${session.uid}/${session.avatar}.png?size=128` : null,
    officer: me?.officer ?? session.officer,
    server: me?.guildName ?? null,
    firstSeen: u.first_seen ?? null,
    signIns: u.sign_ins ?? null,
    // The main character first
    characters: main ? [...characters.filter((c) => c.name === main), ...characters.filter((c) => c.name !== main)] : characters,
    visibility: visibilityOf(u.profile_visibility),
    shareId: u.profile_share ?? null,
    mainCharacter: main,
    goalDms: u.goal_dms !== false,
  };
}

/**
 * The sidebar's card: their main character with a few numbers, and links from character names to
 * profiles (their own, plus everyone whose profile is open to the guild or public). Kept small: it's
 * asked for on every page load. It also fixes the spelling of their claims to match the logs
 * ("suy bean" -> "Suy Bean").
 */
export async function sideCard(session: Session): Promise<SideCard> {
  const uid = session.uid;
  const [claims, user, sharers, goals, raids, list] = await Promise.all([
    uid ? claimsFor(uid).catch(() => []) : [],
    uid ? rest(`site_users?discord_id=eq.${encodeURIComponent(uid)}&select=main_character`).then((r: any[]) => r?.[0] ?? {}).catch(() => ({})) : {},
    dbEnabled() ? rest('site_users?profile_share=not.is.null&profile_visibility=in.(guild,public)&select=discord_id,profile_share').catch(() => []) : [],
    uid ? goalsFor(uid).catch(() => []) : [],
    raidCodes().catch(() => []),
    listRaids().catch(() => ({ raids: [] as SavedRaid[] })),
  ]);

  // Names that open a profile: other people's share links first, then your own characters
  const links: Record<string, string> = {};
  const shared = ((sharers ?? []) as { discord_id: string; profile_share: string }[]).filter((r) => r.discord_id !== uid && /^[0-9a-f-]{36}$/i.test(r.profile_share));
  if (shared.length) {
    const share = new Map(shared.map((r) => [r.discord_id, r.profile_share]));
    const ids = shared.map((r) => encodeURIComponent(r.discord_id)).join(',');
    const theirs: { discord_id: string; character: string }[] = (await rest(`bot_claims?status=eq.approved&discord_id=in.(${ids})&select=discord_id,character`).catch(() => [])) ?? [];
    for (const c of theirs) links[c.character.toLowerCase()] = `/c/${share.get(c.discord_id)}`;
  }

  // Each of your characters' kills, to spell them as the logs do and to pick the one to show
  const live = claims.filter((c) => c.status !== 'rejected');
  const histories = await Promise.all(live.map((c) => historyFor(c.character).catch(() => null)));
  await Promise.all(live.map((c, i) => {
    const game = histories[i]?.latest?.name;
    if (!game || game === c.character || game.toLowerCase() !== c.character.toLowerCase()) return null;
    c.character = game;
    return rest(`bot_claims?id=eq.${encodeURIComponent(c.id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ character: game }) }).catch(() => null);
  }));
  const approved = live.map((c, i) => ({ c, h: histories[i] })).filter((x) => x.c.status === 'approved');
  for (const { c } of approved) links[c.character.toLowerCase()] = `/#/me?character=${encodeURIComponent(c.character)}`;

  const empty = { character: null, characters: [], parse: null, attended: 0, of: 0, latestNight: null, openGoals: 0, links };
  if (!approved.length) return { state: live.some((c) => c.status === 'pending') ? 'pending' : 'none', ...empty };

  // Your main character; without one, whoever raided most recently
  const wanted = String((user as { main_character?: string }).main_character ?? '').toLowerCase();
  const lastKill = (x: (typeof approved)[number]) => x.h?.raids[0]?.date ?? '';
  const pick = approved.find((x) => x.c.character.toLowerCase() === wanted) ?? [...approved].sort((a, b) => lastKill(b).localeCompare(lastKill(a)))[0];
  const { c: main, h: history } = pick;
  const key = main.character.toLowerCase();
  const recent4 = list.raids.filter((r) => r.startTime && r.card && Date.now() - new Date(r.startTime).getTime() <= 4 * WEEK);
  const last = history?.raids[0];
  const host = last ? raids.find((r) => r.code === last.code)?.host ?? list.raids.find((r) => r.code === last.code)?.host : undefined;
  return {
    state: 'ready',
    character: {
      name: main.character, realm: main.realm ?? history?.latest?.realm ?? null,
      className: history?.latest?.className ?? null, specName: history?.latest?.specName ?? null, itemLevel: history?.latest?.itemLevel ?? null,
    },
    characters: approved.map((x) => x.c.character),
    parse: history?.recent.parse ?? null,
    attended: recent4.filter((r) => r.card!.raiders.some((p) => p.name.toLowerCase() === key)).length,
    of: recent4.length,
    latestNight: last && host ? { host, code: last.code, date: last.date } : null,
    openGoals: goals.filter((g) => g.character.toLowerCase() === key && !g.achievedAt).length,
    links,
  };
}

/** Kills with a flask (or elixirs) and, on fights long enough to need one, a potion. Null when none were read in full. */
function consumablesPct(rows: { f: FightDigest; p: PlayerDigest }[]): number | null {
  const judged = rows.filter(({ p }) => p.consumes || p.potions);
  if (!judged.length) return null;
  const covered = judged.filter(({ f, p }) => {
    const flask = !p.consumes || p.consumes.flask || p.consumes.elixirs > 0;
    const pot = !p.potions || f.seconds < LIMITS.potionFight || p.potions.used.length > 0 || p.potions.prePot;
    return flask && pot;
  });
  return Math.round((covered.length / judged.length) * 100);
}

/** Your main character and whether you get goal DMs. */
export async function setProfileSettings(uid: string, claims: string[], s: { mainCharacter?: string | null; goalDms?: boolean }): Promise<{ mainCharacter: string | null; goalDms: boolean }> {
  const patch: Record<string, unknown> = {};
  if (s.mainCharacter !== undefined) {
    const main = s.mainCharacter ? claims.find((c) => c.toLowerCase() === String(s.mainCharacter).toLowerCase()) : null;
    if (s.mainCharacter && !main) throw new Error('Pick one of your own characters.');
    patch.main_character = main ?? null;
  }
  if (s.goalDms !== undefined) patch.goal_dms = !!s.goalDms;
  await rest(`site_users?discord_id=eq.${encodeURIComponent(uid)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
  const row = (await rest(`site_users?discord_id=eq.${encodeURIComponent(uid)}&select=main_character,goal_dms`))?.[0] ?? {};
  return { mainCharacter: row.main_character ?? null, goalDms: row.goal_dms !== false };
}

// ---------- Who can see a profile ----------

const VISIBILITY: ProfileVisibility[] = ['private', 'guild', 'public'];
export const visibilityOf = (v: unknown): ProfileVisibility => (VISIBILITY.includes(v as ProfileVisibility) ? (v as ProfileVisibility) : 'private');

/** Change who can see your profile. The share link's ID is made the first time, and kept after. */
export async function setVisibility(uid: string, visibility: ProfileVisibility): Promise<{ visibility: ProfileVisibility; shareId: string | null }> {
  const row = (await rest(`site_users?discord_id=eq.${encodeURIComponent(uid)}&select=profile_share`))?.[0];
  if (!row) throw new Error('Sign in again to change this.');
  const shareId: string = row.profile_share ?? crypto.randomUUID();
  await rest(`site_users?discord_id=eq.${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ profile_visibility: visibility, profile_share: shareId }),
  });
  return { visibility, shareId };
}

/**
 * A profile from its share link, as others see it: each claimed character's best parse on each
 * boss (75 and up), and nothing else. Who may open it depends on the owner's setting; the owner,
 * officers, raid leaders and loot council always can.
 */
export async function sharedProfile(id: string, viewer: { uid: string | null; guild: boolean; lookup: boolean }): Promise<SharedProfile | { error: string; status: number }> {
  if (!dbEnabled() || !/^[0-9a-f-]{36}$/i.test(id)) return { error: 'This profile link doesn\u2019t exist.', status: 404 };
  const row = (await rest(`site_users?profile_share=eq.${encodeURIComponent(id)}&select=discord_id,profile_visibility`).catch(() => null))?.[0];
  if (!row) return { error: 'This profile link doesn\u2019t exist.', status: 404 };
  const visibility = visibilityOf(row.profile_visibility);
  const own = !!viewer.uid && viewer.uid === row.discord_id;
  const allowed = own || viewer.lookup || visibility === 'public' || (visibility === 'guild' && viewer.guild);
  if (!allowed) {
    return visibility === 'guild' && !viewer.guild
      ? { error: 'This profile is only for the guild. Sign in with Discord to see it.', status: 401 }
      : { error: 'This profile is private.', status: 403 };
  }
  const [claims, owner] = await Promise.all([
    approvedClaimsFor(row.discord_id).catch(() => []),
    rest(`site_users?discord_id=eq.${encodeURIComponent(row.discord_id)}&select=*`).then((r: any[]) => r?.[0] ?? {}).catch(() => ({})),
  ]);
  const main = String(owner.main_character ?? '').toLowerCase();
  const ordered = [...claims].sort((a, b) => Number(b.character.toLowerCase() === main) - Number(a.character.toLowerCase() === main));
  const characters = await Promise.all(ordered.map(async (c) => {
    const h = await historyFor(c.character).catch(() => null);
    return {
      name: h?.latest?.name || c.character,
      className: h?.latest?.className ?? '',
      specName: h?.latest?.specName ?? '',
      itemLevel: h?.latest?.itemLevel ?? null,
      bests: (h?.bosses ?? [])
        .filter((b) => b.best !== null && b.best >= 75 && b.bestAt)
        .map((b) => ({ encounterId: b.encounterId, name: b.name, parse: b.best!, date: b.bestAt!.date }))
        .sort((a, b) => b.parse - a.parse),
      // Praise only: nothing about attendance or goals
      milestones: milestones({ bosses: h?.bosses ?? [], raids: (h?.raids ?? []).map((r) => ({ ...r, title: r.code })) }).filter((m) => !m.key.startsWith('clean-')),
    };
  }));
  return { own, visibility, characters };
}
