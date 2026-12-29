// A character's page on Warcraft Logs, through its API: level, the game's pictures of them, and their
// rankings for each raid (best and median performance, All Stars points and rank, boss by boss).
// The pictures come from Blizzard's render server, found from the game data Warcraft Logs keeps for
// the character; the Blizzard profile API is the fallback (when BLIZZARD_CLIENT_ID is set).
import { characterMedia, realmSlug } from './blizzard.js';
import { gql } from './wcl.js';

/** Blizzard's render server folder for this game version, before "-<region>". GAME CONTENT */
const RENDER_GAME = 'forever';

export interface WclZoneRanking {
  zoneId: number;
  bestAverage: number | null;
  medianAverage: number | null;
  /** All Stars points and rank (world). */
  allStars: { points: number; rank: number | null; regionRank: number | null } | null;
  bosses: {
    encounterId: number;
    name: string;
    best: number | null;
    median: number | null;
    kills: number;
    /** Highest DPS (or HPS). */
    bestAmount: number | null;
    /** Fastest kill, in seconds. */
    fastest: number | null;
    allStars: { points: number; rank: number | null } | null;
  }[];
}

export interface WclCharacter {
  level: number | null;
  /** Small square portrait. */
  avatar: string | null;
  /** The full-body picture (wide, transparent background). */
  render: string | null;
  /** The character's page on Warcraft Logs. */
  wclUrl: string;
  zones: WclZoneRanking[];
}

const cache = new Map<string, { at: number; value: WclCharacter }>();
const HOUR = 3_600_000;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Blizzard's render address for the character, from Warcraft Logs' copy of their game data: a
 * render.worldofwarcraft.com link or "thumbnail" in it, or else the character's and realm's IDs.
 */
export function renderBase(gameData: unknown, region: string): string | null {
  const text = JSON.stringify(gameData ?? null);
  const link = text.match(/https?:\\?\/\\?\/render\.worldofwarcraft\.com\\?\/[^"]+?\\?\/character\\?\/(\d+)\\?\/(\d+)\\?\/(\d+)-/);
  if (link) return `https://render.worldofwarcraft.com/${RENDER_GAME}-${region}/character/${link[1]}/${link[2]}/${link[3]}-`;
  const thumb = text.match(/"thumbnail"\s*:\s*"(\d+)\/(\d+)\/(\d+)-/);
  if (thumb) return `https://render.worldofwarcraft.com/${RENDER_GAME}-${region}/character/${thumb[1]}/${thumb[2]}/${thumb[3]}-`;
  // An object with the character's id and a realm with its own id
  let found: { id: number; realm: number } | null = null;
  const walk = (o: unknown) => {
    if (found || !o || typeof o !== 'object') return;
    const r = o as Record<string, unknown>;
    const realm = r.realm as Record<string, unknown> | undefined;
    if (num(r.id) && realm && typeof realm === 'object' && num(realm.id)) {
      found = { id: r.id as number, realm: realm.id as number };
      return;
    }
    for (const v of Object.values(r)) walk(v);
  };
  walk(gameData);
  if (!found) return null;
  const { id, realm } = found as { id: number; realm: number };
  return `https://render.worldofwarcraft.com/${RENDER_GAME}-${region}/character/${realm}/${id % 256}/${id}-`;
}

/** One zone's rankings, from Warcraft Logs' zoneRankings JSON. */
export function zoneFrom(zoneId: number, z: any): WclZoneRanking | null {
  if (!z || typeof z !== 'object' || !Array.isArray(z.rankings)) return null;
  const stars = Array.isArray(z.allStars) ? z.allStars[0] : null;
  return {
    zoneId,
    bestAverage: num(z.bestPerformanceAverage),
    medianAverage: num(z.medianPerformanceAverage),
    allStars: stars && num(stars.points) !== null ? { points: stars.points, rank: num(stars.rank), regionRank: num(stars.regionRank) } : null,
    bosses: z.rankings
      .filter((r: any) => r?.encounter?.name)
      .map((r: any) => ({
        encounterId: num(r.encounter.id) ?? 0,
        name: String(r.encounter.name),
        best: num(r.rankPercent),
        median: num(r.medianPercent),
        kills: num(r.totalKills) ?? 0,
        bestAmount: num(r.bestAmount),
        fastest: num(r.fastestKill) !== null && r.fastestKill > 0 ? Math.round(r.fastestKill / 1000) : null,
        allStars: r.allStars && num(r.allStars.points) !== null ? { points: r.allStars.points, rank: num(r.allStars.rank) } : null,
      })),
  };
}

/**
 * The character from Warcraft Logs (kept for an hour). zoneIds: the raids to rank (at most 4);
 * healers are ranked by healing.
 */
export async function wclCharacter(host: string, region: string, realm: string, name: string, zoneIds: number[], healer: boolean): Promise<WclCharacter> {
  const zones = [...new Set(zoneIds.filter((z) => Number.isInteger(z) && z > 0))].slice(0, 4);
  const key = [host, region, realm, name, zones.join('.'), healer].join('|').toLowerCase();
  const hit = cache.get(key);
  // Without a picture yet, ask again after 10 minutes
  if (hit && Date.now() - hit.at < (hit.value.avatar ? HOUR : HOUR / 6)) return hit.value;

  const url = `https://${host}/character/${region}/${realmSlug(realm)}/${encodeURIComponent(name.toLowerCase())}`;
  const metric = healer ? 'hps' : 'dps';
  const ranks = zones.map((z) => `z${z}: zoneRankings(zoneID: ${z}, metric: ${metric})`).join(' ');
  const query = (withGame: boolean) => `query($name:String!,$server:String!,$region:String!){characterData{character(name:$name,serverSlug:$server,serverRegion:$region){
    level ${withGame ? 'gameData' : ''} ${ranks}
  }}}`;
  type Raw = { characterData: { character: (Record<string, unknown> & { level?: number; gameData?: unknown }) | null } };
  const vars = { name, server: realmSlug(realm), region };
  // The game data is only for the pictures: without it the rankings still show
  const d = await gql<Raw>(host, query(true), vars, 15_000).catch(() => gql<Raw>(host, query(false), vars, 15_000));
  const c = d.characterData.character;

  // Pictures: from Warcraft Logs' copy of the game data, or else Blizzard's profile API
  const base = c ? renderBase(c.gameData, region) : null;
  const media = base ? null : await characterMedia(region, realm, name).catch(() => null);
  const avatar = base ? `${base}avatar.jpg` : media?.avatar ?? null;
  const render = base ? `${base}main-raw.png` : media?.render ?? null;
  const value: WclCharacter = {
    level: num(c?.level),
    avatar,
    render,
    wclUrl: url,
    zones: c ? zones.map((z) => zoneFrom(z, c[`z${z}`])).filter((x): x is WclZoneRanking => !!x && x.bosses.length > 0) : [],
  };
  cache.set(key, { at: Date.now(), value });
  return value;
}
