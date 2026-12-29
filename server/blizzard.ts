// Character portraits from the Blizzard profile API (optional).
// Needs BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET from https://develop.battle.net/access/clients.
// WoW Forever's namespace (profile-forever-<region>, no realms) is tried first, then the Classic ones.
// Characters show up from level 10, after logging out, and only if the account allows community
// sites (Account Settings > Privacy > Game Data & Profile); pictures can take a day to appear.
// Set BLIZZARD_PROFILE_NAMESPACES (comma-separated) once you know which one WoW Forever uses.

const DEFAULT_NAMESPACES = ['profile-forever', 'profile-classicann', 'profile-classic1x', 'profile-classic'];
let token: { value: string; exp: number } | null = null;

async function getToken(): Promise<string | null> {
  const id = process.env.BLIZZARD_CLIENT_ID;
  const secret = process.env.BLIZZARD_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (token && token.exp > Date.now() + 60_000) return token.value;
  const res = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, exp: Date.now() + body.expires_in * 1000 };
  return token.value;
}

export const realmSlug = (realm: string) =>
  realm
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const portraitsEnabled = () => !!(process.env.BLIZZARD_CLIENT_ID && process.env.BLIZZARD_CLIENT_SECRET);

/**
 * The character's address on the profile API in a namespace. WoW Forever has no realms in the API:
 * a character is just "first-last" (lowercase, hyphenated). Classic namespaces use realm/name.
 */
function characterPaths(ns: string, realm: string, name: string): string[] {
  const hyphen = encodeURIComponent(name.toLowerCase().trim().replace(/\s+/g, '-'));
  if (ns.startsWith('profile-forever')) return [hyphen];
  return [...new Set([hyphen, encodeURIComponent(name.toLowerCase())])].map((n) => `${realmSlug(realm)}/${n}`);
}

const namespacesToTry = () => {
  const configured = (process.env.BLIZZARD_PROFILE_NAMESPACES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return configured.length ? configured : DEFAULT_NAMESPACES;
};

/** The character's pictures: the square avatar and the full-body render (transparent background). */
export async function characterMedia(region: string, realm: string, name: string): Promise<{ avatar: string | null; render: string | null } | null> {
  const t = await getToken();
  if (!t || !/^(us|eu|kr|tw)$/.test(region)) return null;
  for (const ns of namespacesToTry()) for (const path of characterPaths(ns, realm, name)) {
    try {
      const url = `https://${region}.api.blizzard.com/profile/wow/character/${path}/character-media?namespace=${ns}-${region}&locale=en_US`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(4000) });
      if (!res.ok) continue;
      const body = (await res.json()) as { assets?: { key: string; value: string }[]; avatar_url?: string; render_url?: string };
      const asset = (key: string) => body.assets?.find((a) => a.key === key)?.value ?? null;
      const avatar = asset('avatar') ?? asset('inset') ?? body.avatar_url ?? null;
      const render = asset('main-raw') ?? asset('main') ?? body.render_url ?? null;
      if (avatar || render) return { avatar, render };
    } catch {
      /* try the next one */
    }
  }
  return null;
}

/** Returns the character's avatar image URL, or null if it can't be found. */
export async function characterPortrait(region: string, realm: string, name: string): Promise<string | null> {
  return (await characterMedia(region, realm, name))?.avatar ?? null;
}

/** Character level from the Blizzard profile API, or null if it can't be found. */
export async function characterLevel(region: string, realm: string, name: string): Promise<number | null> {
  const t = await getToken();
  if (!t || !/^(us|eu|kr|tw)$/.test(region)) return null;
  for (const ns of namespacesToTry()) for (const path of characterPaths(ns, realm, name)) {
    try {
      const url = `https://${region}.api.blizzard.com/profile/wow/character/${path}?namespace=${ns}-${region}&locale=en_US`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(4000) });
      if (!res.ok) continue;
      const body = (await res.json()) as { level?: number };
      if (typeof body.level === 'number') return body.level;
    } catch {
      /* try the next one */
    }
  }
  return null;
}
