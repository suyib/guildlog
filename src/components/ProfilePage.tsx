// Your profile (opened from your name at the bottom of the menu): one character at a time, with a
// header and tabs. Overview: the latest raid and the basics. Raids: every guild raid they were in,
// each opening that night's pages. Progress & goals: the parse trend, each boss, the report officers
// see for you (worded for you) and your goals. Settings: who can see your profile, its share link,
// and your Discord account.
import { useEffect, useState } from 'react';
import type { CharacterRaid, PerformanceCharacter, PlayerGoal, ProfileCharacter, ProfileData, ProfileVisibility } from '../../server/types';
import { type PerfChoice, RANK_LABEL, addGoal, loadMyPerformance, loadPortrait, loadProfile, removeGoal, setProfileVisibility } from '../api';
import { n0 } from '../format';
import { go, hashParam } from '../url';
import { EmbedView } from './Embed';
import Glyph from './Glyph';
import { ShareButton } from './ResultView';
import { ClassIcon, EmptyNote, classCss, parseCss } from './icons';

const TABS = [
  ['overview', 'Overview'],
  ['raids', 'Raids'],
  ['progress', 'Progress & goals'],
  ['settings', 'Settings'],
] as const;
type Tab = (typeof TABS)[number][0];

const spaced = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { dateStyle: 'medium' });
const nightLink = (host: string, code: string, character: string) =>
  `/#/me/raid?host=${encodeURIComponent(host)}&raid=${encodeURIComponent(code)}&character=${encodeURIComponent(character)}`;
const address = (character: string | null, tab: Tab) => {
  const params = new URLSearchParams();
  if (character) params.set('character', character);
  if (tab !== 'overview') params.set('tab', tab);
  const query = params.toString();
  return `/#/me${query ? `?${query}` : ''}`;
};

export default function ProfilePage() {
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(hashParam('character'));
  const [tab, setTab] = useState<Tab>(TABS.find(([id]) => id === hashParam('tab'))?.[0] ?? 'overview');
  useEffect(() => {
    loadProfile().then(setData).catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <section className="panel"><h1>Your profile</h1><p className="error">{error}</p></section>;
  if (!data) return <section className="panel home-loading" aria-busy="true"><span className="spinner" aria-hidden="true" /><span className="muted">Reading your profile&hellip;</span></section>;

  const c = data.characters.find((x) => x.name === pick) ?? data.characters[0] ?? null;
  const show = (t: Tab, name = c?.name ?? null) => {
    setTab(t);
    setPick(name);
    go(address(name, t), true);
  };

  return (
    <>
      {c ? (
        <CharacterHero c={c} others={data.characters.map((x) => x.name)} onPick={(name) => show(tab, name)} />
      ) : (
        <section className="panel">
          <h1>Your profile</h1>
          <EmptyNote icon="inv_misc_groupneedmore">No characters yet. Use <strong>/claim</strong> in Discord, and once an officer approves it your character shows here with its raids.</EmptyNote>
        </section>
      )}

      <div className="seg tabs-seg" role="tablist" aria-label="Profile">
        {TABS.filter(([id]) => c || id === 'settings').map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => show(id)}>{label}</button>
        ))}
      </div>

      {c && tab === 'overview' && <Overview c={c} onTab={(t) => show(t)} />}
      {c && tab === 'raids' && <RaidsTab c={c} />}
      {c && tab === 'progress' && <ProgressTab c={c} />}
      {(tab === 'settings' || !c) && <SettingsTab data={data} onChange={setData} />}
    </>
  );
}

/** The character's name, class and spec, with a switcher for anyone with more than one. */
function CharacterHero({ c, others, onPick }: { c: ProfileCharacter; others: string[]; onPick: (name: string) => void }) {
  const [portrait, setPortrait] = useState<string | null>(null);
  useEffect(() => {
    setPortrait(null);
    if (!c.lastRaid || !c.realm) return;
    let live = true;
    loadPortrait({ host: c.lastRaid.host, reportCode: c.lastRaid.code, name: c.name, server: c.realm }).then((u) => live && setPortrait(u));
    return () => { live = false; };
  }, [c.name, c.realm, c.lastRaid?.code]);
  const r = c.lastRaid;
  return (
    <header className={`panel char-hero ${c.className ? `${classCss(c.className)}-border` : ''}`}>
      {portrait ? <img className="portrait big" src={portrait} width={72} height={72} alt="" /> : c.className ? <ClassIcon className={c.className} spec={c.specName} size={72} /> : <span className="kpi-icon big"><Glyph name="users" size={28} /></span>}
      <div className="char-hero-text">
        <div className="eyebrow">Character{c.realm ? ` · ${c.realm}` : ''}</div>
        <h1 className={c.className ? classCss(c.className) : ''}>{c.name}</h1>
        <div className="char-hero-facts">
          {c.className && <span className="with-icon"><ClassIcon className={c.className} spec={c.specName} size={18} />{c.specName ? `${spaced(c.specName)} ` : ''}{c.className}</span>}
          {c.level && <span>Level {c.level}</span>}
          {c.itemLevel && <span>Item level <strong>{c.itemLevel}</strong></span>}
          {!c.className && <span className="muted">Not seen in a raid yet</span>}
          {c.status !== 'approved' && <span className="badge badge-warn">Claim waiting for an officer</span>}
        </div>
      </div>
      <div className="char-hero-side">
        {others.length > 1 && (
          <select value={c.name} onChange={(e) => onPick(e.target.value)} aria-label="Character">
            {others.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        )}
        {r && c.status === 'approved' && <a className="button" href={nightLink(r.host, r.code, c.name)}>Your latest night</a>}
      </div>
    </header>
  );
}

/** For now: the basics and the latest raid (headline numbers and your bests come next). */
function Overview({ c, onTab }: { c: ProfileCharacter; onTab: (t: Tab) => void }) {
  const r = c.lastRaid;
  const unit = c.healer ? 'HPS' : 'DPS';
  return (
    <div className="grid-2">
      <section className="panel">
        <h2 className="panel-title">Latest raid</h2>
        {r ? (
          <div className="char-last">
            <a href={nightLink(r.host, r.code, c.name)}><strong>{r.title}</strong></a>
            <span className="muted small">{day(r.date)} · {r.bosses} boss{r.bosses === 1 ? '' : 'es'} · {n0(r.perSecond)} {unit} · {r.deaths} death{r.deaths === 1 ? '' : 's'}</span>
            <span className="small">
              {c.healer ? 'Healing parse' : 'Average parse'} <strong className={parseCss(r.avgParse)}>{r.avgParse ?? '–'}</strong>
              {r.best.parse !== null && <> · best on {r.best.boss} <strong className={parseCss(r.best.parse)}>{Math.round(r.best.parse)}</strong></>}
            </span>
            <span className="row wrap-center">
              <a className="button" href={nightLink(r.host, r.code, c.name)}>Your night</a>
              <button type="button" className="ghost" onClick={() => onTab('raids')}>Every raid</button>
            </span>
          </div>
        ) : <p className="muted small">No raids with this character yet. It fills in after the next /raidend.</p>}
      </section>
      <section className="panel char-basics">
        <h2 className="panel-title">The basics</h2>
        <dl className="facts">
          <div><dt>Role</dt><dd>{c.role === 'tank' ? 'Tank' : c.role === 'healer' ? 'Healer' : c.role === 'dps' ? 'Damage' : '–'}</dd></div>
          <div><dt>Item level</dt><dd>{c.itemLevel ?? '–'}</dd></div>
          <div><dt>Last 8 weeks</dt><dd>{c.attendance.of ? `${c.attendance.attended} of ${c.attendance.of}` : '–'}</dd></div>
          <div><dt>All raids</dt><dd>{c.raidsAttended}</dd></div>
        </dl>
        {c.attendance.of > 0 && (
          <progress className={`bar ${c.className ? `${classCss(c.className)}-bar` : ''}`} max={c.attendance.of} value={c.attendance.attended} aria-label={`Attended ${c.attendance.attended} of ${c.attendance.of} raids`} />
        )}
        {c.stats.length > 0 && (
          <div className="char-stats">
            {c.stats.map((s) => <span key={s.name} className="admin-char">{s.name} <strong>{s.value}</strong></span>)}
          </div>
        )}
      </section>
    </div>
  );
}

/** Every guild raid this character was in, newest first; each opens that night's pages. */
function RaidsTab({ c }: { c: ProfileCharacter }) {
  const [period, setPeriod] = useState<'8w' | 'all'>('8w');
  const all = c.raids ?? [];
  const since = Date.now() - 56 * 86_400_000;
  const list = period === 'all' ? all : all.filter((r) => new Date(r.date).getTime() >= since);
  const month = (r: CharacterRaid) => new Date(r.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const open = (r: CharacterRaid) => {
    if (r.host) window.location.href = nightLink(r.host, r.code, c.name);
  };
  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{c.name}&rsquo;s raids ({list.length})</h2>
        <div className="seg" role="group" aria-label="Period">
          <button type="button" className={period === '8w' ? 'on' : ''} aria-pressed={period === '8w'} onClick={() => setPeriod('8w')}>8 weeks</button>
          <button type="button" className={period === 'all' ? 'on' : ''} aria-pressed={period === 'all'} onClick={() => setPeriod('all')}>All</button>
        </div>
      </div>
      {list.length === 0 ? (
        <EmptyNote icon="inv_misc_book_09">{all.length ? 'No raids in the last 8 weeks. Pick All to see older ones.' : 'No raids read for this character yet. They show here once raids are on Past raids.'}</EmptyNote>
      ) : (
        <div className="scroll">
          <table className="grid">
            <thead><tr><th>Raid</th><th className="r">Bosses</th><th className="r">{c.healer ? 'Healing parse' : 'Avg parse'}</th><th>Best</th><th className="r">Deaths</th><th aria-label="Open" /></tr></thead>
            <tbody>
              {list.map((r, i) => (
                <FragmentRows key={r.code} month={i === 0 || month(list[i - 1]) !== month(r) ? month(r) : null}>
                  <tr className={r.host ? 'clickable' : ''} onClick={() => open(r)}>
                    <td>
                      {r.host ? <a className="perf-link" href={nightLink(r.host, r.code, c.name)} onClick={(e) => e.stopPropagation()}><strong>{r.title}</strong></a> : <strong>{r.title}</strong>}
                      <div className="muted small">{new Date(r.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
                    </td>
                    <td className="r">{r.bosses}</td>
                    <td className={`r strong ${parseCss(r.avgParse)}`}>{r.avgParse ?? '–'}</td>
                    <td>{r.best && r.best.parse !== null ? <><strong className={parseCss(r.best.parse)}>{r.best.parse}</strong> <span className="muted small">{r.best.boss}</span></> : '–'}</td>
                    <td className={`r${r.deaths ? ' warn-text' : ''}`}>{r.deaths}</td>
                    <td className="r">{r.host && <span className="chev" aria-hidden="true" />}</td>
                  </tr>
                </FragmentRows>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Click a raid for your night: the same pages the bot DMs you, boss by boss.</p>
    </section>
  );
}

function FragmentRows({ month, children }: { month: string | null; children: React.ReactNode }) {
  return (
    <>
      {month && <tr className="group"><td colSpan={6}>{month}</td></tr>}
      {children}
    </>
  );
}

/** The trend, each boss, what officers see for you, and your goals: what to work on next to what you're aiming for. */
function ProgressTab({ c }: { c: ProfileCharacter }) {
  return (
    <>
      <div className="grid-2">
        <section className="panel">
          <h2 className="panel-title">Your parse, week by week</h2>
          <TrendHeadline c={c} />
          {c.trend && c.trend.length > 1 && (
            <ol className="trend">
              {c.trend.map((w) => (
                <li key={w.week}>
                  <span className="muted">{new Date(`${w.week}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</span>
                  <progress className={`bar ${parseCss(w.parse)}`} max={100} value={w.parse ?? 0} aria-label={`Average parse ${w.parse ?? 'unknown'}`} />
                  <strong className={parseCss(w.parse)}>{w.parse ?? '–'}</strong>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="panel">
          <h2 className="panel-title">Each boss</h2>
          <BossProgress c={c} />
        </section>
      </div>
      {c.status === 'approved' && c.lastRaid && <YourPerformance name={c.name} />}
      {c.status === 'approved' && <Goals c={c} />}
    </>
  );
}

/**
 * "Up 12 points since Oct 6", from the weekly averages; with only one week, from each boss's first
 * and latest parse; with nothing yet, what will show here.
 */
function TrendHeadline({ c }: { c: ProfileCharacter }) {
  const weeks = (c.trend ?? []).filter((w) => w.parse !== null);
  if (weeks.length >= 2) {
    const change = weeks.at(-1)!.parse! - weeks[0].parse!;
    const since = new Date(`${weeks[0].week}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    if (Math.abs(change) < 3) return <p className="small muted trend-head">Steady since {since} ({weeks.at(-1)!.parse} average this week).</p>;
    return <p className={`small trend-head ${change > 0 ? 'up' : 'down'}`}>{change > 0 ? `Up ${change} points since ${since}. Keep it going.` : `Down ${-change} points since ${since}. Each boss shows where.`}</p>;
  }
  const bosses = (c.bosses ?? []).filter((b) => b.kills > 1 && b.first !== null && b.latest !== null);
  if (bosses.length) {
    const change = Math.round(bosses.reduce((t, b) => t + (b.latest! - b.first!), 0) / bosses.length);
    if (Math.abs(change) < 3) return <p className="small muted trend-head">About the same as your first kills on each boss.</p>;
    return <p className={`small trend-head ${change > 0 ? 'up' : 'down'}`}>{change > 0 ? `Up ${change} points on average since your first kill of each boss.` : `Down ${-change} points on average since your first kill of each boss.`}</p>;
  }
  return <p className="small muted trend-head">{(c.bosses ?? []).length ? 'Kill a boss a second time to see whether you’re going up or down.' : 'This fills in after your raids are on Past raids: whether your parse is going up or down, week by week and boss by boss.'} The week-by-week view needs raids in two different weeks out of the last 8.</p>;
}

/** Each boss across every guild raid: first parse to latest, and the best. */
function BossProgress({ c }: { c: ProfileCharacter }) {
  const list = (c.bosses ?? []).filter((b) => b.latest !== null);
  if (!list.length) return <p className="muted small">Shows once you have a parse on a boss.</p>;
  return (
    <div className="scroll">
      <table className="grid boss-trend">
        <thead><tr><th>Boss</th><th className="r">First</th><th className="r">Latest</th><th className="r">Best</th><th className="r">Kills</th></tr></thead>
        <tbody>
          {list.map((b) => {
            const change = b.first !== null && b.latest !== null && b.kills > 1 ? b.latest - b.first : null;
            return (
              <tr key={b.encounterId}>
                <td>{b.name}</td>
                <td className={`r ${parseCss(b.first)}`}>{b.first ?? '–'}</td>
                <td className={`r strong ${parseCss(b.latest)}`}>{b.latest ?? '–'}{change !== null && change !== 0 && <span className={`trend-delta ${change > 0 ? 'up' : 'down'}`}>{change > 0 ? `+${change}` : change}</span>}</td>
                <td className={`r ${parseCss(b.best)}`}>{b.best ?? '–'}</td>
                <td className="r muted">{b.kills}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const PERIODS: [PerfChoice['range'], string][] = [['raid', 'Last raid'], ['4w', '4 weeks'], ['8w', '8 weeks']];

/** The report officers see for you on the Performance page, worded for you. */
function YourPerformance({ name }: { name: string }) {
  const [range, setRange] = useState<PerfChoice['range']>('4w');
  const [data, setData] = useState<PerformanceCharacter | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    loadMyPerformance({ range }, name).then((d) => live && setData(d)).catch((e) => live && setError((e as Error).message));
    return () => { live = false; };
  }, [name, range]);
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">What officers see for you</h2>
          <p className="help">What&rsquo;s going well, what to work on and where there&rsquo;s room to improve, worded for you.</p>
        </div>
        <div className="seg" role="group" aria-label="Period">
          {PERIODS.map(([id, label]) => <button key={id} type="button" className={range === id ? 'on' : ''} aria-pressed={range === id} onClick={() => setRange(id)}>{label}</button>)}
        </div>
      </div>
      {error && <EmptyNote icon="inv_misc_note_01">{error}</EmptyNote>}
      {!data && !error && <p className="muted small"><span className="spinner small" aria-hidden="true" /> Reading your raids&hellip;</p>}
      {data && data.embeds.map((e, i) => <EmbedView key={i} embed={e} />)}
    </section>
  );
}

/** Personal goals for this character: a parse to reach on a boss (or any boss). The bot DMs when one's reached. */
function Goals({ c }: { c: ProfileCharacter }) {
  const [goals, setGoals] = useState<PlayerGoal[]>(c.goals ?? []);
  const [boss, setBoss] = useState('');
  const [target, setTarget] = useState(75);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setGoals(c.goals ?? []), [c.name]);
  const bosses = c.bosses ?? [];
  const open = goals.filter((g) => !g.achievedAt);
  const done = goals.filter((g) => g.achievedAt).slice(0, 3);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const b = bosses.find((x) => String(x.encounterId) === boss);
      const g = await addGoal({ character: c.name, encounterId: b?.encounterId ?? null, encounter: b?.name ?? null, target });
      setGoals((list) => [g, ...list]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    setGoals((list) => list.filter((g) => g.id !== id));
    await removeGoal(id).catch(() => undefined);
  }
  return (
    <section className="panel goals">
      <h2 className="panel-title">Your goals</h2>
      {open.length === 0 && done.length === 0 && <p className="muted small">Pick a parse to aim for. When a raid gets you there, the bot sends you a DM.</p>}
      {open.length > 0 && (
        <ul className="goal-list">
          {open.map((g) => {
            const best = bosses.filter((b) => !g.encounterId || b.encounterId === g.encounterId).reduce<number | null>((m, b) => (b.best !== null && (m === null || b.best > m) ? b.best : m), null);
            return (
              <li key={g.id}>
                <span><strong className={parseCss(g.target)}>{g.target}+</strong> on {g.encounter ?? 'any boss'}{best !== null && <span className="muted small"> · best so far {best}</span>}</span>
                <button type="button" className="link-button small goal-remove" onClick={() => remove(g.id)} aria-label={`Remove the goal ${g.target}+ on ${g.encounter ?? 'any boss'}`}>Remove</button>
              </li>
            );
          })}
        </ul>
      )}
      {done.length > 0 && (
        <ul className="goal-list done">
          {done.map((g) => (
            <li key={g.id}><span><Glyph name="check" size={14} /> {g.target}+ on {g.encounter ?? 'any boss'}: reached with <strong className={parseCss(g.achievedParse)}>{g.achievedParse}</strong> on {day(g.achievedAt!)}</span></li>
          ))}
        </ul>
      )}
      <form className="goal-form" onSubmit={add}>
        <select value={boss} onChange={(e) => setBoss(e.target.value)} aria-label="Boss">
          <option value="">Any boss</option>
          {bosses.map((b) => <option key={b.encounterId} value={b.encounterId}>{b.name}</option>)}
        </select>
        <input type="number" min={1} max={100} value={target} onChange={(e) => setTarget(Number(e.target.value))} aria-label="Parse to reach" />
        <button type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add goal'}</button>
      </form>
      {error && <p className="error small">{error}</p>}
    </section>
  );
}

const VISIBILITY: [ProfileVisibility, string, string][] = [
  ['private', 'Private', 'Only you can open your profile link (officers, raid leaders and loot council can too).'],
  ['guild', 'Guild', 'Anyone signed in from the guild can open your profile link.'],
  ['public', 'Anyone with the link', 'Anyone you send the link to can open it, no sign-in needed.'],
];

/** Who can see your profile, its share link, and your Discord account. */
function SettingsTab({ data, onChange }: { data: ProfileData; onChange: (d: ProfileData) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (v: ProfileVisibility) => {
    if (v === data.visibility || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await setProfileVisibility(v);
      onChange({ ...data, ...r });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid-2">
      <section className="panel">
        <h2 className="panel-title">Who can see your profile</h2>
        <div className="seg" role="group" aria-label="Who can see your profile">
          {VISIBILITY.map(([id, label]) => <button key={id} type="button" disabled={busy} className={data.visibility === id ? 'on' : ''} aria-pressed={data.visibility === id} onClick={() => pick(id)}>{label}</button>)}
        </div>
        <p className="small">{VISIBILITY.find(([id]) => id === data.visibility)![2]}</p>
        <p className="muted small">Others only ever see your best parse on each boss (75 and up). Averages, deaths, consumables, attendance and advice stay with you and the officers.</p>
        {error && <p className="error small">{error}</p>}
        {data.shareId ? (
          <div className="row wrap-center">
            <code className="muted small">{window.location.host}/c/{data.shareId.slice(0, 8)}&hellip;</code>
            <ShareButton path={`/c/${data.shareId}`} label="Copy link" />
            <a className="button ghost" href={`/c/${data.shareId}`}>See what others see</a>
          </div>
        ) : <p className="muted small">Pick Guild or Anyone with the link to get a link you can share.</p>}
      </section>
      <section className="panel">
        <h2 className="panel-title">Your account</h2>
        <div className="profile-head">
          {data.avatar ? <img src={data.avatar} width={48} height={48} alt="" /> : <span className="kpi-icon big"><Glyph name="users" size={22} /></span>}
          <div>
            <strong>{data.name}</strong> <span className={`badge rank-${data.rank}`}>{RANK_LABEL[data.rank]}</span>
            <div className="muted small">{data.server ?? 'Discord'}{data.firstSeen ? ` · connected ${day(data.firstSeen)}` : ''}{data.signIns ? ` · ${data.signIns} sign-in${data.signIns === 1 ? '' : 's'}` : ''}</div>
          </div>
          <a className="button ghost profile-out" href="/api/login?logout=1">Sign out</a>
        </div>
        <p className="muted small">Claim another character with <strong>/claim</strong> in Discord.</p>
      </section>
    </div>
  );
}
