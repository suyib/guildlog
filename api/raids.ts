// Past raids.
//   GET              every saved raid with its card (calendar, attendance, progress)
//   GET ?view=home[&days=N]  the home page (and Guild page): guild, next raid, latest raids, highlights, recent analyses; N days for the numbers (default 56)
//   GET ?view=profile  the signed-in person's profile and claimed characters
//   GET ?view=card     the sidebar's card (their main character) and which names open a profile
// (One function for all three, to stay within the free Vercel plan's function limit.)
//   POST { url }     officers: add a raid from a Warcraft Logs link; it's read over the next runs
//   POST { delete }  guild masters and admins: remove a raid and everything stored for it
//   GET ?view=boss&host=&encounter=&metric=progress|speed&scope=world|region|realm  a boss's guild rankings
//   GET ?view=check&code=  officers: what's stored for a raid, kill by kill, and why something might be missing
//   POST { read, fresh? }  officers: read a raid now (fresh, guild masters and admins: from the start again)
//   POST { goal } / { removeGoal }  anyone signed in with Discord: add or remove a personal goal for their own character
//   GET ?view=myraid&host=&raid=&character=  one character's raid: the bot's DM pages and more (anyone's numbers; the feedback for their owner, officers, raid leaders and loot council)
//   GET ?view=performance&range=raid|4w|8w[&host=&raid=]  officers, raid leaders and loot council: the /performance report
//   GET ?view=perfchar&…&character=        the same for one character, with who claimed them and the officer note
//   POST { perfDm: { range, host?, raid?, character? } }  …and sent to them as a DM
//   GET ?view=night&host=&raid=&character=   anyone signed in: one player's whole night as one analysis (the findings for their owner, officers, raid leaders and loot council)
//   GET ?view=myperf&range=…&character=     anyone signed in with Discord: the same for a character they've claimed, worded for them
//   GET ?view=char&id=<share id>            a profile's share link: bests only; open without signing in when its owner made it public
//   POST { visibility: private|guild|public }  anyone signed in with Discord: who can see their profile
//   POST { profileSettings: { mainCharacter?, goalDms? } }  …their main character, and whether goals DM them
import { waitUntil } from '@vercel/functions';
import { archiveNow, checkRaid, deleteRaid, forgetFights, isListed, listRaids, registerRaid, rereadRaid } from '../server/archive.js';
import { rest } from '../server/db.js';
import { json, readSession, requireSession } from '../server/auth.js';
import { bossRanks } from '../server/bossRanks.js';
import { addGoal, removeGoal } from '../server/goals.js';
import { approvedClaimsFor, claimsFor } from '../server/discord/store.js';
import { homeData, profileData, setProfileSettings, setVisibility, sharedProfile, sideCard, visibilityOf } from '../server/home.js';
import { auditTask } from '../server/discord/audit.js';
import { liveRank, requireAbility, requireOfficer, requireRank } from '../server/officers.js';
import { can } from '../server/ranks.js';
import { performanceCharacter, performanceDm, performancePage, yourRaid } from '../server/sitePages.js';
import { nightAnalysis } from '../server/nightAnalysis.js';
import type { PerfRequest } from '../server/discord/perfReport.js';
import { parseReportUrl } from '../server/wcl.js';

export const maxDuration = 60;

export async function GET(req: Request): Promise<Response> {
  // A profile's share link answers before the sign-in check: it decides itself who may see it
  if (new URL(req.url).searchParams.get('view') === 'char') return charView(req);
  const denied = await requireSession(req);
  if (denied) return denied;
  try {
    const params = new URL(req.url).searchParams;
    const view = params.get('view');
    if (view === 'check') {
      const check = await requireOfficer(req);
      if ('denied' in check) return check.denied;
      return json(await checkRaid(params.get('code') ?? ''));
    }
    if (view === 'myraid') {
      const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
      if (!session) return json({ error: 'Sign in to see raid nights.' }, 403);
      // Anyone signed in can open anyone's night (the numbers); the feedback is for its owner and officers
      const lookup = session.uid ? can((await liveRank(session)).rank, 'lookup') : false;
      try {
        return json(await yourRaid(session.uid ?? null, lookup, { host: params.get('host') ?? '', code: params.get('raid') ?? '', character: params.get('character') }));
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }
    }
    if (view === 'night') {
      const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
      if (!session) return json({ error: 'Sign in to see raid nights.' }, 403);
      const character = params.get('character') ?? '';
      const own = session.uid ? (await claimsFor(session.uid).catch(() => [])).some((c) => c.status === 'approved' && c.character.toLowerCase() === character.toLowerCase()) : false;
      const lookup = !own && session.uid ? can((await liveRank(session)).rank, 'lookup') : false;
      try {
        return json(await nightAnalysis(params.get('host') ?? '', params.get('raid') ?? '', character, own || lookup));
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }
    }
    if (view === 'myperf') {
      const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
      if (!session?.uid) return json({ error: 'Sign in with Discord to see your performance.' }, 403);
      const character = params.get('character') ?? '';
      const mine = (await approvedClaimsFor(session.uid)).some((c) => c.character.toLowerCase() === character.toLowerCase());
      if (!mine) return json({ error: 'You can only see characters you\u2019ve claimed (and an officer has approved).' }, 403);
      try {
        return json(await performanceCharacter({ ...perfRequest(params.get('range'), params.get('host'), params.get('raid')), character, you: true }));
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }
    }
    if (view === 'performance' || view === 'perfchar') {
      const check = await requireAbility(req, 'lookup');
      if ('denied' in check) return check.denied;
      const r = perfRequest(params.get('range'), params.get('host'), params.get('raid'));
      try {
        if (view === 'perfchar') return json(await performanceCharacter({ ...r, character: params.get('character') ?? '' }));
        return json(await performancePage(r));
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }
    }
    if (view === 'boss') {
      return json(await bossRanks(params.get('host') ?? '', Number(params.get('encounter')), params.get('metric') ?? '', params.get('scope') ?? ''), 200, { 'Cache-Control': 'private, max-age=600' });
    }
    if (view === 'card') {
      const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
      if (!session) return json({ error: 'Sign in first.' }, 403);
      return json(await sideCard(session), 200, { 'Cache-Control': 'private, max-age=60' });
    }
    if (view === 'home' || view === 'profile') {
      const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
      if (view === 'home') {
        const days = Math.min(Math.max(Number(params.get('days')) || 56, 1), 36_500);
        return json(await homeData(session, days));
      }
      if (!session?.uid) return json({ error: 'Sign in with Discord to see your profile.' }, 403);
      return json(await profileData(session));
    }
    return json(await listRaids());
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request): Promise<Response> {
  const started = Date.now();
  const body = (await req.json().catch(() => ({}))) as { url?: string; delete?: string; read?: string; fresh?: boolean; goal?: Parameters<typeof addGoal>[1]; removeGoal?: string; visibility?: string; profileSettings?: { mainCharacter?: string | null; goalDms?: boolean }; perfDm?: { range?: string; host?: string; raid?: string; character?: string } };
  if (body.goal || body.removeGoal) return goal(req, body);
  if (body.profileSettings) {
    const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
    if (!session?.uid) return json({ error: 'Sign in with Discord to change this.' }, 403);
    try {
      const claims = (await claimsFor(session.uid)).filter((c) => c.status !== 'rejected').map((c) => c.character);
      return json(await setProfileSettings(session.uid, claims, body.profileSettings));
    } catch (e) {
      return json({ error: (e as Error).message }, 400);
    }
  }
  if (body.visibility !== undefined) {
    const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
    if (!session?.uid) return json({ error: 'Sign in with Discord to change this.' }, 403);
    if (!['private', 'guild', 'public'].includes(String(body.visibility))) return json({ error: 'Pick private, guild or public.' }, 400);
    try {
      return json(await setVisibility(session.uid, visibilityOf(body.visibility)));
    } catch (e) {
      return json({ error: (e as Error).message }, 400);
    }
  }
  if (body.perfDm) {
    const check = await requireAbility(req, 'lookup');
    if ('denied' in check) return check.denied;
    if (!check.session.uid) return json({ error: 'Sign in with Discord to get DMs.' }, 403);
    try {
      const d = body.perfDm;
      const ok = await performanceDm(check.session.uid, { ...perfRequest(d.range ?? null, d.host ?? null, d.raid ?? null), character: d.character?.trim() || null });
      return ok ? json({ ok: true }) : json({ error: 'Your DMs from server members are turned off, so it couldn\u2019t be sent.' }, 400);
    } catch (e) {
      return json({ error: (e as Error).message }, 400);
    }
  }
  if (body.delete) return remove(req, body.delete);
  if (body.read) return readNow(req, body.read, !!body.fresh, started);
  const check = await requireOfficer(req);
  if ('denied' in check) return check.denied;
  const { session } = check;
  try {
    const { url } = body;
    if (!url) return json({ error: 'Paste a Warcraft Logs link.' }, 400);
    const { host, code } = parseReportUrl(url);
    const raid = await registerRaid({ host, code, source: 'site', addedBy: session.uid ?? null });
    waitUntil(auditTask(`${session.uid ? `<@${session.uid}> (${session.name})` : 'Someone with the guild password'} added ${raid.title ?? code} to Past raids on the site`));
    // Make a start now (the report and first kills), then the 5-minute job carries on
    waitUntil(archiveNow(code, started + 55_000).catch((e) => console.error('saving raid failed', e)));
    return json(raid);
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}

/** A profile's share link (/c/<id>). Signed in or not; sharedProfile checks who may see it. */
async function charView(req: Request): Promise<Response> {
  try {
    const id = new URL(req.url).searchParams.get('id') ?? '';
    const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
    const guild = !!session && (await requireSession(req)) === null;
    const lookup = guild && can((await liveRank(session!)).rank, 'lookup');
    const out = await sharedProfile(id, { uid: guild ? session!.uid ?? null : null, guild, lookup });
    return 'error' in out ? json({ error: out.error }, out.status) : json(out, 200, { 'Cache-Control': 'private, no-store' });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
}

/** Personal goals: add or remove one for your own character (Discord sign-in only). */
async function goal(req: Request, body: { goal?: Parameters<typeof addGoal>[1]; removeGoal?: string }): Promise<Response> {
  const denied = await requireSession(req);
  if (denied) return denied;
  const session = await readSession(req.headers.get('cookie'), process.env.SESSION_SECRET!);
  if (!session?.uid) return json({ error: 'Sign in with Discord to set goals.' }, 403);
  try {
    if (body.removeGoal) {
      await removeGoal(session.uid, body.removeGoal);
      return json({ ok: true });
    }
    return json(await addGoal(session.uid, body.goal!));
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}

/** Guild masters and admins: remove a raid from Past raids, leaving nothing of it behind. */
async function remove(req: Request, code: string): Promise<Response> {
  const check = await requireRank(req, 'guild_master');
  if ('denied' in check) return check.denied;
  const { session } = check;
  try {
    const title = await deleteRaid(code);
    waitUntil(auditTask(`<@${session.uid}> (${session.name}) deleted ${title ?? code} from Past raids on the site`));
    // A reading run that was already under way could still store a fight: clear up once it's had time to finish
    waitUntil(sleep(55_000).then(async () => {
      if (!(await isListed(code))) await forgetFights(code);
    }).catch(() => undefined));
    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}

/** Officers: read a raid now instead of waiting for the 5-minute job; guild masters and admins can start it again from scratch. */
async function readNow(req: Request, code: string, fresh: boolean, started: number): Promise<Response> {
  const check = await requireRank(req, fresh ? 'guild_master' : 'officer');
  if ('denied' in check) return check.denied;
  const { session } = check;
  try {
    if (!(await isListed(code))) return json({ error: 'That raid isn\u2019t on Past raids.' }, 400);
    if (fresh) {
      await rereadRaid(code);
      waitUntil(auditTask(`<@${session.uid}> (${session.name}) started reading ${code} again from scratch on Past raids`));
    } else {
      // A raid that gave up ("partly stored"), or one already stored by an older version, gets another go
      await rest(`guild_raids?report_code=eq.${encodeURIComponent(code)}&status=in.(partial,saved)`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'saving', runs: 0 }) });
    }
    await archiveNow(code, started + 50_000);
    return json(await checkRaid(code));
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}

/** The period or raid for the Performance page, from the address. */
function perfRequest(range: string | null, host: string | null, raid: string | null): PerfRequest {
  return {
    range: range === 'raid' || range === '8w' ? range : '4w',
    raid: host && raid && /^[A-Za-z0-9]+$/.test(raid) ? { host, code: raid } : null,
  };
}
