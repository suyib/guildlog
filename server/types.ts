// Shared between the API and the UI (imported with `import type` in src/).

export interface AbilityRow {
  name: string;
  id: number;
  total: number;
  share: number; // 0..1 of the player's damage
  casts: number;
  hits: number;
  critPct: number | null; // 0..100
  missPct: number | null; // 0..100
  avgHit: number | null;
  isPet: boolean;
  /** Which pet did it, when known (hunter and warlock pets). */
  petName?: string;
  /** Game icon file name from Warcraft Logs, e.g. ability_hunter_steadyshot.jpg */
  icon?: string;
}

export interface BuffRow { name: string; id: number; uptimePct: number; uses: number; icon?: string }
export interface CooldownUse {
  name: string; cooldownSec: number; uses: number; possible: number; times: number[]; icon?: string;
  /** Whole night: each boss on its own (times from that boss's pull). */
  perBoss?: { boss: string; uses: number; possible: number; times: number[] }[];
}
export interface Gap { start: number; end: number; seconds: number }
export interface BuffWindow { name: string; start: number; end: number; kind: 'cooldown'; icon?: string }

export interface PlayerSnapshot {
  /** Realm name, used to look up the character portrait. */
  server?: string | null;
  host: string;
  reportCode: string;
  fightId: number;
  encounterId: number;
  encounterName: string;
  kill: boolean;
  fightSeconds: number;
  name: string;
  className: string;
  specName: string;
  dps: number;
  total: number;
  parsePercent: number | null;
  activePct: number | null;
  itemLevel: number | null;
  abilities: AbilityRow[];
  castsPerMinute: Record<string, number>;
  castCounts: Record<string, number>;
  buffs: BuffRow[];
  cooldowns: CooldownUse[];
  gaps: Gap[];
  castSeconds: number[]; // non-auto cast times, seconds from pull (for timelines)
  /** Every cast with its name, auto attacks marked, for the timeline (missing on analyses saved before v0.11.2). */
  casts?: { t: number; name: string; auto?: boolean }[];
  /** When your own big cooldowns were up, seconds from pull. */
  windows?: BuffWindow[];
  deaths: DeathRecap[];
  damageTaken: { name: string; total: number }[];
  /** Potions and runes used (missing before v0.25.0, and for fights read before then). */
  potions?: PotionUse;
  /** Flask, elixirs and food (from v0.44.0). */
  consumes?: Consumes;
  /** Your damage-over-time spells' uptime on their main target. */
  dots?: DotUptime[];
  /** The boss's melee swings at you (tanks). */
  mitigation?: Mitigation;
  /** Debuffs the raid kept on the boss. */
  raidDebuffs?: RaidDebuff[];
  /** Set when the fight hasn't been read in full yet: why, so the page can say what's missing. */
  partial?: string;

  /** Healing for the fight (no over-time line), so healers can be compared on healing. Missing before v0.17.0. */
  healing?: Healing;
  /**
   * Hunters: the usual time between Auto Shots (median, pauses left out), theirs and the other hunters'
   * in the fight. A rough sign of ranged attack speed (quiver, bow, haste); the quiver itself isn't logged.
   */
  autoShot?: { interval: number; shots: number; others: { name: string; interval: number }[] };
}

export type ComparisonKind = 'chosen-player' | 'other-log';

/** What the user picked in the "Compare with" dropdown. */
export type CompareChoice =
  | { kind: 'none' }
  /** Someone in the same fight. */
  | { kind: 'player'; playerId: number }
  /** Someone in a different report: you pick the log, fight and player. */
  | { kind: 'log'; host: string; code: string; fight: FightRef; actor: ActorRef };

/** Just enough about a fight to fetch a player's data without re-reading the whole report. */
export interface FightRef { id: number; encounterID: number; name: string; startTime: number; endTime: number; kill: boolean }
export interface ActorRef { id: number; name: string; className: string }

/** One player's fight-wide numbers, fetched once per fight for everyone (damage table + rankings + details). */
export interface FightPlayerRow {
  id: number;
  name: string;
  className: string;
  specName: string;
  icon: string;
  total: number;
  activeTime: number | null;
  rankPercent: number | null;
  itemLevel: number | null;
  server: string | null;
}

/** A player whose snapshot the browser should fetch as a comparison. */
export interface SnapshotTarget { kind: ComparisonKind; label: string; host: string; code: string; fight: FightRef; actor: ActorRef; sameClass: boolean }

export interface Comparison {
  kind: ComparisonKind;
  label: string;
  snapshot: PlayerSnapshot;
  /** False when the comparison is a different class or spec (say Balance vs Feral): only general stats are compared. */
  sameClass: boolean;
  /** Their gear and stats at the pull, for Gear & stats side by side (missing on analyses saved before v0.53.0). */
  gear?: GearItem[];
  stats?: { name: string; value: string }[];
}

/** Something that went well (the positive counterpart to a Finding). */
export interface Strength {
  title: string;
  detail: string;
}

export interface Finding {
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  /** Roughly how much damage per second it's worth, when that can be worked out (against a comparison). */
  dps?: number;
  /** Not down to the player: something the whole raid would fix (boss debuffs). */
  raid?: boolean;
}

export interface GearItem {
  slot: number;
  slotName: string;
  id: number;
  name: string | null;
  icon: string | null;
  itemLevel: number | null;
  /** 0 poor … 5 legendary */
  quality: number | null;
  enchant: string | null;
  enchantId: number | null;
  /** Whether this slot normally takes a permanent enchant. */
  enchantable: boolean;
  gems: { id: number; icon: string | null; itemLevel: number | null }[];
}

/** Extra personal data shown when nothing is compared ("Just my stats"). */
/** One point on a chart over the fight: seconds from the pull, a per-second value, and an optional note for the tooltip. */
export interface SeriesPoint { t: number; dps: number; note?: string }

export interface HealingAbility {
  name: string;
  id: number;
  /** Healing that landed (overheal not included). */
  total: number;
  share: number; // 0..1 of the player's healing
  overheal: number;
  overhealPct: number | null; // 0..100 of everything the spell tried to heal
  casts: number;
  hits: number;
  critPct: number | null;
  avgHeal: number | null;
  isPet: boolean;
  petName?: string;
  icon?: string;
}

/** The player's healing for the fight, shown on the Healing tab. */
export interface Healing {
  total: number;
  hps: number;
  overheal: number;
  overhealPct: number | null;
  /** Healing parse (percentile for the spec), when Warcraft Logs ranks it. */
  parse: number | null;
  activePct: number | null;
  /** Place among the raid's healers by healing done. */
  rank: { place: number; of: number } | null;
  abilities: HealingAbility[];
  /** Healing per second across the fight. */
  hpsSeries: SeriesPoint[];
}

export interface Dashboard {
  gear: GearItem[];
  stats: { name: string; value: string }[];
  /** DPS across the fight, seconds from the pull. */
  dpsSeries: SeriesPoint[];
  /** Healing done (missing on analyses saved before v0.16.0). */
  healing?: Healing;
  /** Damage taken per second across the fight, with what hit hardest each moment. */
  takenSeries?: SeriesPoint[];
  /** Damage taken against the rest of the raid (missing when Warcraft Logs doesn't break it down). */
  survival?: Survival;
}

export interface Survival {
  total: number;
  /** Damage from abilities that hit fewer than half of the non-tanks. */
  avoidableTotal: number;
  /** Median damage taken by the raid (other tanks if you're a tank, everyone else if not). */
  raidMedianTotal: number;
  /** 1 = took the least damage among the players compared. */
  rank: number;
  compared: number;
  isTank: boolean;
  abilities: {
    name: string;
    icon?: string;
    total: number;
    playersHit: number;
    raidSize: number;
    /** Median damage from this ability among the players it hit. */
    raidMedian: number;
    avoidable: boolean;
  }[];
}

export interface AnalysisResult {
  /** Present for "Just my stats" analyses. */
  dashboard?: Dashboard;
  id?: string;
  /** Which comparison was chosen: 'none', 'p:<player name>' or 'l:<host>:<code>:<fight>:<player name>'. */
  compareKey?: string;
  createdAt?: string;
  player: PlayerSnapshot;
  comparisons: Comparison[];
  findings: Finding[];
  /** What went well. Missing on analyses saved before v0.7.0. */
  strengths?: Strength[];
  /** How you compare with the guild's other kills of this boss in your spec (Past raids only). */
  guild?: GuildContext;
  notes: string[]; // non-fatal problems (e.g. a comparison that couldn't be loaded)
}

export interface ReportSummary {
  host: string;
  code: string;
  title: string;
  /** When the log started, ms since epoch. */
  startTime?: number;
  /**
   * playerIds: who was in that fight (empty when Warcraft Logs doesn't say, so everyone is shown).
   * stored: read in full already, so picking it shows the analysis straight away.
   */
  fights: { id: number; name: string; encounterId: number; kill: boolean; seconds: number; startTime: number; endTime: number; playerIds: number[]; stored?: boolean }[];
  players: { id: number; name: string; className: string; server: string | null }[];
  suggestedFight?: number;
  suggestedPlayer?: number;
  /** Set when Warcraft Logs was unavailable and this came from the saved copy of the raid. */
  offline?: Offline;
}

/** A saved copy was used because Warcraft Logs didn't answer. */
export interface Offline { savedAt: string }

/** One raid night at a glance, for the Past raids calendar (built from the saved raid). */
export interface RaidCard {
  bosses: {
    name: string; encounterId: number; fightId: number | null; kill: boolean; seconds: number | null; wipes: number;
    /** Deaths on the kill, once it's been read (missing on older cards). */
    deaths?: number | null;
    /** Each wipe in order: how long it lasted, boss health left (0–100) and the phase reached, when Warcraft Logs says. */
    pulls?: { fightId: number; seconds: number; pct: number | null; phase: number | null }[];
  }[];
  /** From the first pull to the end of the last boss fight. */
  raidSeconds: number;
  wipes: number;
  /** Deaths on kills. */
  deaths: number;
  avgItemLevel: number | null;
  /** Everyone in at least one boss fight. bosses: how many of the kills they were in. */
  raiders: { name: string; className: string; specName: string; role: 'tank' | 'healer' | 'dps' | null; bosses: number }[];
  kills: number;
  /** How many kills have been read in full so far (deaths, item level, roles and feedback come from these). */
  summarized?: number;
  feedback: RaidFeedback;
}

/** A raid on the Past raids page. */
export interface SavedRaid {
  code: string;
  host: string;
  title: string | null;
  startTime: string | null;
  endTime: string | null;
  loggerName: string | null;
  source: 'discord' | 'site' | 'auto';
  /** queued: waiting; saving: in progress; saved: everything stored; partial: some parts couldn't be read; empty: no boss fights. */
  status: 'queued' | 'saving' | 'saved' | 'partial' | 'empty';
  saved: number;
  total: number;
  card: RaidCard | null;
}

export interface RaidsList { raids: SavedRaid[]; archiveDays: number }

export interface HistoryRow {
  id: string;
  created_at: string;
  report_code: string;
  fight_id: number;
  encounter_name: string;
  player_name: string;
  class_name: string;
  spec_name: string;
  dps: number;
  parse_percent: number | null;
  compare_key: string;
}

/** Whole-raid breakdown of one fight (no player chosen). */
export interface FightBreakdown {
  fight: { id: number; name: string; kill: boolean; seconds: number; encounterID: number };
  totals: { damage: number; dps: number; healing: number; hps: number; taken: number; deaths: number; raidSize: number; avgItemLevel: number | null };
  players: {
    id: number;
    name: string;
    className: string;
    specName: string;
    role: 'tank' | 'healer' | 'dps';
    total: number;
    dps: number;
    /** Damage parse, or healing parse for healers. */
    parse: number | null;
    itemLevel: number | null;
    activePct: number | null;
    healing: number;
    hps: number;
    overhealPct: number | null;
    taken: number;
    avoidable: number;
    deaths: number;
    interrupts: number;
    dispels: number;
    /** Their top 5 damage and healing spells, in percent of their own total (for the meter tooltips). */
    topDamage?: { name: string; pct: number; icon?: string }[];
    topHealing?: { name: string; pct: number; icon?: string }[];
  }[];
  deaths: (DeathRecap & { name: string; className: string })[];
  /** Why there are no parses, when they were asked for again and none came back. */
  parsesNote?: string;
  /** Debuffs the raid kept on the boss (missing for fights read before v0.25.0). */
  debuffs?: RaidDebuff[];
  takenByAbility: { name: string; icon?: string; total: number; playersHit: number; avoidable: boolean }[];
  /** Raid DPS across the fight, seconds from the pull (empty if Warcraft Logs didn't return a graph). */
  dpsSeries: { t: number; dps: number }[];
  /** Plain-language "what went well / what to work on" for the whole raid. */
  feedback: RaidFeedback;
}

export interface RaidPoint {
  title: string;
  detail: string;
  /** Who earned it (praise only). Shown on the site; left out of Discord channel posts. */
  who?: string[];
}

export interface RaidFeedback { good: RaidPoint[]; work: RaidPoint[] }

// ---------- Admin ----------

export type Rank = 'raider' | 'loot_council' | 'raid_assist' | 'raid_leader' | 'officer' | 'guild_master' | 'admin';

/** A stored site user row. */
export interface AdminUser {
  discord_id: string;
  username: string;
  name: string;
  avatar: string | null;
  guild_id: string | null;
  guild_name: string | null;
  officer: boolean;
  first_seen: string;
  last_seen: string;
  sign_ins: number;
  /** Rank set on the Admin page (wins over Discord); null when not set. */
  rank: Rank | null;
  /** What Discord said at their last sign-in. */
  discord_rank: Rank | null;
  display_name: string | null;
  note: string | null;
  blocked: boolean;
}

/** One person on the Admin page: site sign-ins and bot claims together. */
export interface AdminPerson {
  id: string;
  /** Display name if one is set, else their Discord name. */
  name: string;
  discordName: string;
  username: string | null;
  avatar: string | null;
  guild: string | null;
  rank: Rank;
  /** Where the rank comes from. */
  rankFrom: 'site admin' | 'set here' | 'discord';
  rankSet: Rank | null;
  displayName: string | null;
  note: string | null;
  blocked: boolean;
  firstSignIn: string | null;
  lastSignIn: string | null;
  signIns: number;
  firstClaim: string | null;
  characters: { id: string; name: string; realm: string | null; status: 'pending' | 'approved' | 'rejected' }[];
  /** Whether the person viewing may edit this person. */
  editable: boolean;
}

export interface AdminSignIn {
  id: string;
  at: string;
  kind: 'discord' | 'password';
  result: 'ok' | 'not_member' | 'wrong_password' | 'error';
  discord_id: string | null;
  username: string | null;
  guild_id: string | null;
  guild_name: string | null;
  detail: string | null;
}

export interface AdminOverview {
  /** The person viewing: their rank and the ranks they can give. */
  me: { id: string | null; rank: Rank; assignable: Rank[] };
  people: AdminPerson[];
  signIns: AdminSignIn[];
  signInLogDays: number;
  /** Bug reports, open ones first (missing until the bug_reports table exists). */
  bugs: BugReport[];
  /** The guild details as saved, and what Discord says (used when a detail isn't set). */
  guild: { settings: GuildSettings; discord: { name: string; icon: string | null } | null };
}

/** A bug report sent with the Report a bug button in Discord. */
export interface BugReport {
  id: string;
  at: string;
  discordId: string | null;
  username: string | null;
  /** Where it was sent from (a channel or DMs). */
  place: string | null;
  /** The raid summary it was sent from, if any. */
  raid: { host: string; code: string } | null;
  what: string;
  doing: string | null;
  status: 'open' | 'resolved';
  /** Officers' note: what was done about it. */
  note: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
}

/** One change on the Admin page. */
export type AdminEdit =
  | { action: 'rank'; id: string; rank: Rank | null }
  | { action: 'name'; id: string; displayName: string | null }
  | { action: 'note'; id: string; note: string | null }
  | { action: 'blocked'; id: string; blocked: boolean }
  | { action: 'addCharacter'; id: string; character: string; realm: string | null }
  | { action: 'claim'; id: string; claimId: string; status: 'approved' | 'rejected' | 'removed' }
  /** Bug reports (id: the report's id). tell: DM the reporter that it's been fixed, with the note. */
  | { action: 'bug'; id: string; status?: 'open' | 'resolved'; note?: string | null; tell?: boolean }
  | { action: 'bugDelete'; id: string }
  /** The guild's details (guild masters and admins). Empty name or picture: use Discord's. */
  | { action: 'guild'; name: string | null; icon: string | null; about: string | null; wclGuildId?: number | null };

/** Guild details set on the Admin page; each overrides Discord's when set. icon: a small data: image. */
export interface GuildSettings {
  name: string | null;
  icon: string | null;
  about: string | null;
  /** The guild on Warcraft Logs (its ID); WCL_GUILD_ID in Vercel is the fallback. */
  wclGuildId?: number | null;
}

// ---------- Home page and profiles ----------

export interface HomeData {
  /** Name and picture from the Admin page when set, otherwise from Discord. */
  guild: { name: string; icon: string | null; about: string | null; members: number | null; online: number | null } | null;
  /** The next raid someone set a /remind for. */
  nextRaid: { message: string; place: string | null; gatherAt: string } | null;
  stats: { raids8w: number; fullClears8w: number; avgRaidSeconds: number | null; activeRaiders4w: number };
  latestRaids: SavedRaid[];
  /** "What went well" from the latest raid. */
  highlights: RaidPoint[];
  recentAnalyses: HistoryRow[];
  /** The signed-in person's claimed characters. */
  myCharacters: { name: string; status: string }[];
  /** The guild on Warcraft Logs (when GUILD_NAME, GUILD_REALM and GUILD_REGION, or WCL_GUILD_ID, are set). */
  wcl: { id: number; url: string; name: string; server: string | null; serverSlug: string | null; region: string | null; faction: string | null } | null;
  /** Progress in each raid, from Past raids, with Warcraft Logs ranks when available. Newest raid first. */
  zones: ZoneProgress[];
  /** When raids started and how long they ran, last 8 weeks (the page works out the usual days and times). */
  schedule: { start: string; seconds: number }[];
  /** Everyone in a raid in the last 8 weeks, most raids first. */
  roster: { name: string; className: string; specName: string; role: 'tank' | 'healer' | 'dps' | null; raids: number; of: number; itemLevel: number | null }[];
  /** Everyone's best parse on each boss of each raid, last 8 weeks (healers by healing), in the order of zones. */
  rankings: GuildRankings[];
  /** The period the numbers, roster, best parses and schedule cover, in days (56 unless asked for another). */
  days?: number;
}

/** One boss's guild rankings on Warcraft Logs: by first kill (progress) or fastest kill (speed). */
export interface BossRanks {
  encounterId: number;
  metric: 'progress' | 'speed';
  scope: 'world' | 'region' | 'realm';
  top: { rank: number; guild: string; server: string | null; region: string | null; at: number | null; seconds: number | null; mine: boolean }[];
  /** This guild's place, if it was in the places checked. */
  mine: { rank: number; at: number | null; seconds: number | null } | null;
  /** How many places were checked for this guild. */
  checked: number;
}

export interface GuildRankings {
  zoneId: number;
  zone: string;
  bosses: { id: number; name: string }[];
  players: { name: string; className: string; role: 'tank' | 'healer' | 'dps'; best: (number | null)[]; avg: number | null }[];
}

/** World, region and realm rank on Warcraft Logs. */
export interface RankSet { world: WclRank | null; region: WclRank | null; server: WclRank | null }
export interface WclRank { number: number; color: string | null }

export interface ZoneProgress {
  id: number;
  name: string;
  /** The Warcraft Logs site its raids were logged on. */
  host: string;
  killed: number;
  total: number;
  bosses: {
    name: string;
    encounterId: number;
    /** First kill and the fastest one (with where to open it), or null if not killed yet. */
    firstKill: string | null;
    kills: number;
    best: { seconds: number; host: string; code: string; fightId: number } | null;
    /** The lowest boss health a wipe got it to (0–100), when known. */
    bestPct?: number | null;
  }[];
  ranks: { progress: RankSet | null; speed: RankSet | null } | null;
  /** How many saved raids went here. */
  visits?: number;
  /** The latest raid here: when, how long, and its kills and wipes on this raid's bosses. */
  lastRaid?: { code: string; host: string; title: string | null; date: string; seconds: number; kills: number; wipes: number } | null;
  /** The quickest night that killed every boss here (first pull to last kill). */
  fastestClear?: { code: string; host: string; date: string; seconds: number } | null;
}

export interface ProfileCharacter {
  name: string;
  realm: string | null;
  status: 'pending' | 'approved' | 'rejected';
  className: string | null;
  specName: string | null;
  role: 'tank' | 'healer' | 'dps' | null;
  /** From the Blizzard profile API, when set up. */
  level: number | null;
  itemLevel: number | null;
  healer: boolean;
  /** Raids in the last 8 weeks. */
  attendance: { attended: number; of: number };
  raidsAttended: number;
  stats: { name: string; value: string }[];
  lastRaid: {
    host: string; code: string; title: string; date: string;
    bosses: number; avgParse: number | null; perSecond: number; deaths: number;
    best: { fightId: number; playerId: number; boss: string; parse: number | null };
  } | null;
  /** Week by week over the last 8 weeks of guild raids (missing before v0.25.0). */
  trend?: TrendWeek[];
  /** Each boss across every guild raid: first and latest parse, best, and kills (v0.41.0). */
  bosses?: BossTrend[];
  /** Their goals for this character (only ever sent to its owner). */
  goals?: PlayerGoal[];
  /** Every guild raid they were in, newest first. */
  raids?: CharacterRaid[];
  overview?: ProfileOverview;
  /** What they wore in their latest raid. */
  gear?: GearItem[];
}

export interface BossTrend {
  encounterId: number; name: string; first: number | null; latest: number | null; best: number | null; kills: number;
  /** The kill the best parse came from (host and their ID in the fight once known, to open its analysis). */
  bestAt?: { date: string; code: string; fightId: number; host?: string; playerId?: number };
}

/** One guild raid a character was in, for the Raids tab on their profile. */
export interface CharacterRaid {
  host: string | null;
  code: string;
  title: string;
  date: string;
  bosses: number;
  avgParse: number | null;
  best: { boss: string; parse: number | null } | null;
  deaths: number;
  /** Their average item level that night, and the raid's. */
  itemLevel: number | null;
  raidItemLevel?: number | null;
}

/** The last 4 weeks next to the 4 before, for the profile's Overview. */
export interface ProfileOverview {
  parse: number | null;
  parseBefore: number | null;
  deathsPerKill: number | null;
  deathsBefore: number | null;
  kills: number;
  /** Guild raids attended in the last 4 weeks. */
  attended: number;
  of: number;
  /** Share of kills with a flask (or elixirs) and, on longer fights, a potion. */
  consumables: number | null;
}

/** Something to be proud of, shown on the profile (and the praise-only ones on its share link). */
export interface Milestone { key: string; icon: string; title: string; sub: string }

/** Who can see someone's profile: only them (and officers), signed-in guild members, or anyone with the link. */
export type ProfileVisibility = 'private' | 'guild' | 'public';

/** A profile as others see it (the share link): praise only, never averages, deaths or advice. */
export interface SharedProfile {
  /** It's your own: you're seeing what others see. */
  own: boolean;
  visibility: ProfileVisibility;
  characters: {
    name: string;
    className: string;
    specName: string;
    itemLevel: number | null;
    /** Best parse on each boss, 75 and up. */
    bests: { encounterId: number; name: string; parse: number; date: string }[];
    milestones: Milestone[];
  }[];
}

/** What a goal measures: a parse to reach, at most this many deaths, or an active time to reach. */
export type GoalKind = 'parse' | 'deaths' | 'active';

/** A personal goal: a parse on a boss (or any boss), at most so many deaths, or an active time. */
export interface PlayerGoal {
  id: string;
  character: string;
  kind: GoalKind;
  encounterId: number | null;
  encounter: string | null;
  target: number;
  createdAt: string;
  achievedAt: string | null;
  achievedParse: number | null;
}

export interface ProfileData {
  name: string;
  rank: Rank;
  avatar: string | null;
  officer: boolean;
  server: string | null;
  firstSeen: string | null;
  signIns: number | null;
  characters: ProfileCharacter[];
  /** Who can see their profile, and its share link's ID (once they've picked guild or public). */
  visibility: ProfileVisibility;
  shareId: string | null;
  /** The character the profile opens on. */
  mainCharacter: string | null;
  /** Whether the bot DMs them when a goal is reached. */
  goalDms: boolean;
}

/** The sidebar's "you" card, and which names on the site open a profile. */
export interface SideCard {
  /** none: nothing claimed; pending: waiting for an officer; ready: a character to show. */
  state: 'none' | 'pending' | 'ready';
  /** Their main character (or first approved one). */
  character: { name: string; realm: string | null; className: string | null; specName: string | null; itemLevel: number | null } | null;
  /** All their approved characters, to pick which one the card (and profile) opens on. */
  characters: string[];
  /** Average parse over the last 4 weeks (healers by healing). */
  parse: number | null;
  /** Guild raids attended in the last 4 weeks. */
  attended: number;
  of: number;
  /** The latest guild raid that character was in, for "Your latest night". */
  latestNight: { host: string; code: string; date: string } | null;
  /** Goals not reached yet, for that character. */
  openGoals: number;
  /** Lowercased character name to its profile: your own, and anyone who shares theirs with the guild. */
  links: Record<string, string>;
}

/** The whole night: the raid card plus everyone's numbers across all the boss kills. */
export interface RaidOverview {
  host: string;
  code: string;
  title: string;
  /** The raid's zone on Warcraft Logs (for its picture). */
  zone?: { id: number; name: string } | null;
  startTime: number;
  card: RaidCard;
  players: {
    id: number;
    name: string;
    className: string;
    specName: string;
    role: 'tank' | 'healer' | 'dps';
    healer: boolean;
    bosses: number;
    avgParse: number | null;
    /** DPS, or HPS for healers. */
    perSecond: number;
    deaths: number;
    itemLevel: number | null;
    best: { fightId: number; playerId: number; boss: string; parse: number | null };
  }[];
  /** Kills not read yet; asking again fills them in. */
  pending: number;
}

/** What's stored for a raid, for officers checking why something isn't showing. */
export interface RaidCheck {
  code: string;
  title: string | null;
  /** null: not on Past raids. */
  status: SavedRaid['status'] | null;
  saved: number;
  total: number;
  runs: number;
  onCalendar: boolean;
  hasCard: boolean;
  /** The report's fight list: stored once the log is finished. */
  report: 'finished' | 'live' | 'not stored';
  kills: {
    fightId: number;
    boss: string;
    /** full: every event read; tables: only the summary tables so far; null: not read. */
    stage: string | null;
    players: number;
    tanksWithSwings: number;
    withDots: number;
    problem: string | null;
  }[];
  /** Rows in the guild benchmarks for this raid (null: the kill_stats table is missing, run the migration). */
  benchmarkRows: number | null;
  advice: string[];
}

// ---------- Insights from the stored fight (v0.25.0) ----------

/** A death, with what happened in the 10 seconds before it (missing for fights read before v0.25.0). */
export interface DeathRecap {
  seconds: number;
  by: string;
  /** The last hits taken, oldest first. t: seconds from the pull. */
  hits?: { t: number; name: string; amount: number; from: string }[];
  /** Healing received in those 10 seconds. */
  healed?: number;
}

export interface PotionUse {
  /** Used during the fight (seconds from the pull). */
  used: { name: string; seconds: number }[];
  /** A potion was already running at the pull. */
  prePot: boolean;
}

export interface DotUptime { name: string; uptimePct: number; sharePct: number }

/** Flask, elixirs and food on a boss: up for at least half of the fight. */
export interface Consumes { flask: boolean; elixirs: number; food: boolean }


export interface Mitigation {
  swings: number;
  dodged: number;
  parried: number;
  missed: number;
  blocked: number;
  crits: number;
  /** Dodged, parried or missed, in percent of swings. */
  avoidPct: number;
}

export interface RaidDebuff { label: string; uptimePct: number }

/** One kill in the guild's record (Past raids): for benchmarks and trends. */
export interface GuildKill { date: string; name: string; perSecond: number; parse: number | null; code: string; fightId: number }

export interface GuildContext {
  unit: 'DPS' | 'HPS';
  spec: string;
  encounter: string;
  /** Guild kills of this boss in this spec. */
  kills: number;
  /** Players of this spec who've killed it. */
  players: number;
  best: GuildKill | null;
  median: number | null;
  /** Your place among them (by each player's best), 1 = best. */
  place: number | null;
  /** Your own kills of this boss, newest first. */
  mine: GuildKill[];
}

/** A character's raids week by week. */
export interface TrendWeek { week: string; parse: number | null; perSecond: number | null; kills: number }

// ---------- Your raid, and the officers' Performance page (the bot's pages on the site) ----------

/** A Discord message's embed, as the bot sends it: the site shows the same thing. */
export interface SiteEmbed {
  title?: string;
  description?: string;
  fields?: { name: string; value: string; inline?: boolean }[];
  footer?: { text: string };
}

/** One character's raid: the bot's five DM pages plus the site's own extras. */
export interface YourRaid {
  host: string;
  code: string;
  title: string;
  startTime: number;
  zone: { id: number; name: string } | null;
  card: RaidCard;
  character: string;
  className: string;
  specName: string;
  role: 'tank' | 'healer' | 'dps';
  healer: boolean;
  itemLevel: number | null;
  /** Their other characters in this raid (the switcher), and whether this one is someone else's (an officer looking). */
  others: string[];
  lookingAtSomeoneElse: boolean;
  /** Someone else's night, opened by a guild member: the numbers only, without the feedback. */
  dataOnly?: boolean;
  /** The bot's pages, exactly as they're DMed. */
  pages: { summary: SiteEmbed; rotation: SiteEmbed; damage: SiteEmbed; gear: SiteEmbed; survival: SiteEmbed };
  bosses: {
    fightId: number;
    playerId: number;
    name: string;
    encounterId: number;
    seconds: number;
    parse: number | null;
    perSecond: number;
    activePct: number | null;
    deaths: number;
    consumes: Consumes | null;
    potion: boolean | null;
  }[];
  /** Against their previous raid (from the guild's kills). */
  vsLast: { title: string | null; date: string; parse: number | null; perSecond: number | null; parseNow: number | null; perSecondNow: number | null } | null;
  /** Their goals for this character (only for their own). */
  goals: PlayerGoal[];
  /** Kills still being read. */
  pending: number;
}

/** The officers' Performance page: the /performance report, structured. */
export interface PerformancePage {
  label: string;
  oneNight: boolean;
  minKills: number;
  kills: number;
  raids: number;
  itemLevel: number | null;
  skipped: number;
  players: {
    name: string; spec: string; className: string; role: 'tank' | 'healer' | 'dps'; kills: number; parse: number | null; best: number | null; deaths: number; deathsPerKill: number; itemLevel: number | null;
    /** From the fight summaries, when they're read: average active time, and the share of kills with a flask or elixir (and a potion on long fights). */
    activePct: number | null;
    consumesPct: number | null;
    /** Raids they were in, of the raids in the period. */
    attended: number;
  }[];
  high: string[];
  low: { name: string; why: string[]; help: string[] }[];
  watch: string[];
  caveat: string;
  pending: number;
}

/** One character on the Performance page: the bot's /performance message for them, plus who claimed them. */
export interface PerformanceCharacter {
  embeds: SiteEmbed[];
  claimedBy: string | null;
  note: string | null;
  latestRaid: { host: string; code: string } | null;
}
