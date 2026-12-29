// A character from Warcraft Logs: their portrait (and full-body picture), level and raid rankings.
//   GET ?host=&code=&name=&server=[&zones=1,2&healer=1]
// code: one of their reports, for its region. zones: raids to rank them in (at most 4).
import { json, requireSession } from '../server/auth.js';
import { reportRegion } from '../server/pack.js';
import { wclCharacter } from '../server/wclCharacter.js';

const regionCache = new Map<string, string | null>();

export async function GET(req: Request): Promise<Response> {
  const denied = await requireSession(req);
  if (denied) return denied;
  const q = new URL(req.url).searchParams;
  const host = q.get('host') ?? '';
  const code = q.get('code') ?? '';
  const name = q.get('name') ?? '';
  const server = q.get('server') ?? '';
  const zones = (q.get('zones') ?? '').split(',').map(Number).filter((z) => Number.isInteger(z) && z > 0);
  if (!host || !code || !name || !server) return json({ url: null });
  try {
    if (!regionCache.has(code)) regionCache.set(code, await reportRegion(host, code));
    const region = regionCache.get(code);
    if (!region) return json({ url: null });
    const c = await wclCharacter(host, region, server, name, zones, q.get('healer') === '1');
    // Kept by the browser for an hour (rankings change after raids, pictures rarely), but not while
    // there's no picture yet: Blizzard can take a while to have one
    return json({ url: c.avatar, ...c }, 200, { 'Cache-Control': c.avatar ? 'private, max-age=3600' : 'no-store' });
  } catch {
    return json({ url: null });
  }
}
