// Your profile (opened from your name at the bottom of the menu): one character at a time (your main
// first), with a header and tabs. Overview: the last 4 weeks against the 4 before, the next thing to
// work on, your bests and milestones. Raids: every guild raid they were in, each opening that
// night's pages. Progress & goals: the parse trend, each boss, the report officers see for you
// (worded for you), your goals and suggested ones. Gear: what you last wore and your item level raid
// by raid. Warcraft Logs: their rankings there, raid by raid (All Stars, best and median, boss by
// boss). Settings: your main character, goal DMs, who can see your profile and its share link.
import { useEffect, useState } from 'react';
import type { CharacterRaid, GoalKind, PerformanceCharacter, PlayerGoal, ProfileCharacter, ProfileData, ProfileVisibility } from '../../server/types';
import { goalText, milestones } from '../../server/milestones';
import type { WclCharacter } from '../../server/wclCharacter';
import { type PerfChoice, RANK_LABEL, addGoal, loadMyPerformance, loadProfile, loadWclCharacter, removeGoal, saveProfileSettings, setProfileVisibility } from '../api';
import { mmss, n0 } from '../format';
import { go, hashParam } from '../url';
import { GearTable } from './charts';
import { EmbedView, MdBlock } from './Embed';
import Glyph from './Glyph';
import { ShareButton } from './ResultView';
import { BossIcon, ClassIcon, EmptyNote, GameIcon, TileIcon, classCss, parseCss } from './icons';
import { useHome } from './Home';

const TABS = [
  ['overview', 'Overview'],
  ['raids', 'Raids'],
  ['progress', 'Progress & goals'],
  ['gear', 'Gear'],
  ['rankings', 'Warcraft Logs'],
  ['settings', 'Settings'],
] as const;
type Tab = (typeof TABS)[number][0];

const spaced = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { dateStyle: 'medium' });
const short = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const nightLink = (host: string, code: string, character: string) =>
  `/#/me/raid?host=${encodeURIComponent(host)}&raid=${encodeURIComponent(code)}&character=${encodeURIComponent(character)}`;
const fightLink = (host: string, code: string, fightId: number, playerId?: number) =>
  `/?log=${encodeURIComponent(`https://${host}/reports/${code}?fight=${fightId}${playerId ? `&source=${playerId}` : ''}`)}`;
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
  // Their page on Warcraft Logs: pictures, level and rankings in the guild's raids
  const home = useHome();
  const [wcl, setWcl] = useState<WclCharacter | null>(null);
  const current = data?.characters.find((x) => x.name.toLowerCase() === pick?.toLowerCase()) ?? data?.characters[0] ?? null;
  const zoneIds = (home?.zones ?? []).map((z) => z.id).slice(0, 4);
  useEffect(() => {
    setWcl(null);
    const r = current?.lastRaid;
    if (!current || !r || !current.realm || home === undefined) return;
    let live = true;
    loadWclCharacter({ host: r.host, reportCode: r.code, name: current.name, server: current.realm, zones: zoneIds, healer: current.healer }).then((w) => live && setWcl(w));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.name, current?.realm, current?.lastRaid?.code, home === undefined, zoneIds.join(',')]);

  if (error) return <section className="panel"><h1>Your profile</h1><p className="error">{error}</p></section>;
  if (!data) return <section className="panel home-loading" aria-busy="true"><span className="spinner" aria-hidden="true" /><span className="muted">Reading your profile&hellip;</span></section>;

  // Your main character first (the server sends it first)
  const c = data.characters.find((x) => x.name.toLowerCase() === pick?.toLowerCase()) ?? data.characters[0] ?? null;
  const show = (t: Tab, name = c?.name ?? null) => {
    setTab(t);
    setPick(name);
    go(address(name, t), true);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      {c ? (
        <CharacterHero c={c} wcl={wcl} zoneName={(id) => home?.zones.find((z) => z.id === id)?.name ?? 'Raid'} main={data.mainCharacter?.toLowerCase() === c.name.toLowerCase()} mainName={data.mainCharacter} all={data.characters} onPick={(name) => show(tab, name)} />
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
      {c && tab === 'gear' && <GearTab c={c} />}
      {c && tab === 'rankings' && <WclTab c={c} wcl={wcl} zoneName={(id) => home?.zones.find((z) => z.id === id)?.name ?? 'Raid'} />}
      {(tab === 'settings' || !c) && <SettingsTab data={data} onChange={setData} />}
    </>
  );
}

/** The character's name, class and spec, their portrait from the game, their All Stars in each raid, and a switcher for anyone with more than one. */
function CharacterHero({ c, wcl, zoneName, main, mainName, all, onPick }: { c: ProfileCharacter; wcl: WclCharacter | null; zoneName: (id: number) => string; main: boolean; mainName: string | null; all: ProfileCharacter[]; onPick: (name: string) => void }) {
  const portrait = wcl?.avatar ?? null;
  const level = c.level ?? wcl?.level ?? null;
  const stars = (wcl?.zones ?? []).filter((z) => z.allStars);
  return (
    <header className={`panel char-hero ${c.className ? `${classCss(c.className)}-border` : ''}`}>
      {portrait ? <img className="portrait big" src={portrait} width={72} height={72} alt="" /> : c.className ? <ClassIcon className={c.className} spec={c.specName} size={72} /> : <span className="kpi-icon big"><Glyph name="users" size={28} /></span>}
      <div className="char-hero-text">
        <div className="eyebrow">{main ? 'Main character' : 'Character'}{c.realm ? ` · ${c.realm}` : ''}</div>
        <h1 className={c.className ? classCss(c.className) : ''}>{c.name}</h1>
        <div className="char-hero-facts">
          {c.className && <span className="with-icon"><ClassIcon className={c.className} spec={c.specName} size={18} />{c.specName ? `${spaced(c.specName)} ` : ''}{c.className}</span>}
          {level && <span>Level {level}</span>}
          {c.itemLevel && <span>Item level <strong>{c.itemLevel}</strong></span>}
          {!c.className && <span className="muted">Not seen in a raid yet</span>}
          {c.status !== 'approved' && <span className="badge badge-warn">Claim waiting for an officer</span>}
          {wcl && <a href={wcl.wclUrl} target="_blank" rel="noreferrer" className="small">On Warcraft Logs</a>}
        </div>
      </div>
      {stars.length > 0 && (
        <div className="char-hero-stars">
          {stars.map((z) => (
            <div key={z.zoneId} className="star-chip" title={`All Stars in ${zoneName(z.zoneId)} on Warcraft Logs`}>
              <span className="star-chip-zone">{zoneName(z.zoneId)}</span>
              <span className="star-chip-cell"><span className="muted small">All Stars</span><strong>{Math.round(z.allStars!.points)}</strong></span>
              <span className="star-chip-cell"><span className="muted small">Rank</span><strong className="rank-num">{z.allStars!.rank ? n0(z.allStars!.rank) : '–'}</strong></span>
            </div>
          ))}
        </div>
      )}
      <div className="char-hero-side">
        <label className="char-pick">
          <span className="sr-only">Character</span>
          <select value={c.name} onChange={(e) => onPick(e.target.value)} disabled={all.length < 2}>
            {all.map((x) => (
              <option key={x.name} value={x.name}>
                {x.name}{x.name.toLowerCase() === mainName?.toLowerCase() ? ' (main)' : ''}{x.status !== 'approved' ? ' (waiting for approval)' : ''}
              </option>
            ))}
          </select>
          {all.length < 2 && <span className="muted small">Add another with /claim in Discord</span>}
        </label>
        {c.lastRaid && c.status === 'approved' && <a className="button" href={nightLink(c.lastRaid.host, c.lastRaid.code, c.name)}>Your latest night</a>}
      </div>
    </header>
  );
}

// ---------- Overview ----------

/** The last 4 weeks against the 4 before, the next thing to work on, your bests and milestones. */
function Overview({ c, onTab }: { c: ProfileCharacter; onTab: (t: Tab) => void }) {
  const o = c.overview;
  const bests = (c.bosses ?? []).filter((b) => b.best !== null).sort((a, b) => b.best! - a.best!).slice(0, 8);
  const marks = milestones({ bosses: c.bosses ?? [], raids: c.raids ?? [], attendance: c.attendance, goals: c.goals });
  const r = c.lastRaid;
  return (
    <>
      {o && (
        <div className="kpis">
          <Kpi glyph="bars" label={c.healer ? 'Healing parse' : 'Average parse'} value={o.parse === null ? '–' : String(o.parse)} valueCls={parseCss(o.parse)} change={o.parse !== null && o.parseBefore !== null ? o.parse - o.parseBefore : null} sub={o.kills ? `${o.kills} kill${o.kills === 1 ? '' : 's'}, last 4 weeks` : 'no kills in the last 4 weeks'} />
          <Kpi glyph="calendar" label="Attendance" value={o.of ? `${o.attended} of ${o.of}` : '–'} sub="guild raids, last 4 weeks" />
          <Kpi glyph="alert" label="Deaths per kill" value={o.deathsPerKill === null ? '–' : o.deathsPerKill.toFixed(2)} change={o.deathsPerKill !== null && o.deathsBefore !== null ? Math.round((o.deathsPerKill - o.deathsBefore) * 100) / 100 : null} lowerIsBetter sub="last 4 weeks" />
          <Kpi glyph="shield" label="Consumables" value={o.consumables === null ? '–' : `${o.consumables}%`} sub="kills with flask and potion" />
        </div>
      )}
      {c.status === 'approved' && c.lastRaid && <NextUp c={c} onTab={onTab} />}
      <div className="grid-2">
        <section className="panel">
          <h2 className="panel-title">Your bests</h2>
          {bests.length ? (
            <div className="scroll">
              <table className="grid">
                <thead><tr><th>Boss</th><th className="r">Best</th><th>When</th><th aria-label="Open" /></tr></thead>
                <tbody>
                  {bests.map((b) => {
                    const at = b.bestAt;
                    const link = at?.host ? fightLink(at.host, at.code, at.fightId, at.playerId) : null;
                    return (
                      <tr key={b.encounterId} className={link ? 'clickable' : ''} onClick={() => link && (window.location.href = link)}>
                        <td>{link ? <a className="perf-link" href={link} onClick={(e) => e.stopPropagation()}>{b.name}</a> : b.name}</td>
                        <td className={`r strong ${parseCss(b.best)}`}>{b.best}</td>
                        <td className="muted">{at ? short(at.date) : '–'}</td>
                        <td className="r">{link && <span className="chev" aria-hidden="true" />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="muted small">Your best parse on each boss shows here once your raids are on Past raids.</p>}
          {bests.length > 0 && <p className="muted small">Click a boss to open that fight&rsquo;s analysis.</p>}
        </section>
        <div className="stack">
          <section className="panel">
            <h2 className="panel-title">Milestones</h2>
            {marks.length ? (
              <div className="milestones">
                {marks.map((m) => (
                  <div key={m.key} className="ach">
                    <span className="ach-badge"><GameIcon file={m.icon} size={40} /></span>
                    <div className="ach-text"><div className="ach-name">{m.title}</div><div className="ach-sub">{m.sub}</div></div>
                  </div>
                ))}
              </div>
            ) : <p className="muted small">New personal bests, top parses, raids without a death, perfect attendance and goals you reach show here.</p>}
          </section>
          {r && (
            <section className="panel">
              <h2 className="panel-title">Latest raid</h2>
              <div className="char-last">
                <a href={nightLink(r.host, r.code, c.name)}><strong>{r.title}</strong></a>
                <span className="muted small">{day(r.date)} · {r.bosses} boss{r.bosses === 1 ? '' : 'es'} · {n0(r.perSecond)} {c.healer ? 'HPS' : 'DPS'} · {r.deaths} death{r.deaths === 1 ? '' : 's'}</span>
                <span className="small">{c.healer ? 'Healing parse' : 'Average parse'} <strong className={parseCss(r.avgParse)}>{r.avgParse ?? '–'}</strong></span>
                <button type="button" className="ghost" onClick={() => onTab('raids')}>Every raid</button>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

// ---------- Warcraft Logs ----------

/** Their rankings on Warcraft Logs, raid by raid: best and median performance, All Stars, and each boss. */
function WclTab({ c, wcl, zoneName }: { c: ProfileCharacter; wcl: WclCharacter | null; zoneName: (id: number) => string }) {
  const zones = wcl?.zones ?? [];
  const [zoneId, setZoneId] = useState<number | null>(null);
  const z = zones.find((x) => x.zoneId === zoneId) ?? zones[0];
  const unit = c.healer ? 'HPS' : 'DPS';
  if (!c.lastRaid || !c.realm) return <section className="panel"><EmptyNote icon="inv_misc_book_09">Their Warcraft Logs rankings show here once they&rsquo;ve been in a guild raid.</EmptyNote></section>;
  if (!wcl) return <section className="panel home-loading" aria-busy="true"><span className="spinner" aria-hidden="true" /><span className="muted">Reading Warcraft Logs&hellip;</span></section>;
  if (!z) return <section className="panel"><EmptyNote icon="inv_misc_book_09">No rankings on Warcraft Logs yet for the guild&rsquo;s raids. <a href={wcl.wclUrl} target="_blank" rel="noreferrer">Open their page on Warcraft Logs</a>.</EmptyNote></section>;
  const ranked = z.bosses.filter((b) => b.kills > 0);
  return (
    <>
      {zones.length > 1 && (
        <div className="seg" role="tablist" aria-label="Raid">
          {zones.map((x) => <button key={x.zoneId} type="button" role="tab" aria-selected={x === z} className={x === z ? 'on' : ''} onClick={() => setZoneId(x.zoneId)}>{zoneName(x.zoneId)}</button>)}
        </div>
      )}
      <div className="kpis">
        <Kpi glyph="bars" label="Best performance average" value={z.bestAverage === null ? '–' : z.bestAverage.toFixed(1)} valueCls={parseCss(z.bestAverage)} sub={`${zoneName(z.zoneId)}, by ${unit}`} />
        <Kpi glyph="pulse" label="Median performance" value={z.medianAverage === null ? '–' : z.medianAverage.toFixed(1)} valueCls={parseCss(z.medianAverage)} sub={`${ranked.reduce((t, b) => t + b.kills, 0)} kills logged`} />
        <Kpi glyph="check" label="All Stars points" value={z.allStars ? z.allStars.points.toFixed(1) : '–'} sub="for the best kill of each boss" />
        <Kpi glyph="target" label="All Stars rank" value={z.allStars?.rank ? n0(z.allStars.rank) : '–'} sub={z.allStars?.regionRank ? `${n0(z.allStars.regionRank)} in the region` : 'in the world'} />
      </div>
      <div className={wcl.render ? 'wcl-layout' : ''}>
      <section className="panel">
        <h2 className="panel-title">{zoneName(z.zoneId)} on Warcraft Logs</h2>
        <div className="scroll">
          <table className="grid">
            <thead><tr><th>Boss</th><th className="r">Best %</th><th className="r">Highest {unit}</th><th className="r">Kills</th><th className="r">Fastest</th><th className="r">Median</th><th className="r">All Stars</th><th className="r">Rank</th></tr></thead>
            <tbody>
              {z.bosses.map((b) => (
                <tr key={b.encounterId} className={b.kills ? '' : 'muted'}>
                  <td><span className="with-icon"><BossIcon id={b.encounterId} size="small" />{b.name}</span></td>
                  <td className={`r strong ${parseCss(b.best)}`}>{b.best === null ? '–' : Math.floor(b.best)}</td>
                  <td className="r">{b.bestAmount === null ? '–' : n0(b.bestAmount)}</td>
                  <td className="r">{b.kills}</td>
                  <td className="r">{b.fastest === null ? '–' : mmss(b.fastest)}</td>
                  <td className={`r ${parseCss(b.median)}`}>{b.median === null ? '–' : Math.floor(b.median)}</td>
                  <td className="r">{b.allStars ? b.allStars.points.toFixed(1) : '–'}</td>
                  <td className="r">{b.allStars?.rank ? n0(b.allStars.rank) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">From Warcraft Logs, read at most once an hour. <a href={wcl.wclUrl} target="_blank" rel="noreferrer">Open their page on Warcraft Logs</a>.</p>
      </section>
      {/* The game's full-body picture of the character, as on Warcraft Logs */}
      {wcl.render && <figure className="panel char-render"><img src={wcl.render} alt={`${c.name} in the game`} loading="lazy" /></figure>}
      </div>
    </>
  );
}

function Kpi({ glyph, label, value, sub, valueCls = '', change = null, lowerIsBetter = false }: { glyph: string; label: string; value: string; sub: string; valueCls?: string; change?: number | null; lowerIsBetter?: boolean }) {
  const better = change !== null && change !== 0 && (change > 0) !== lowerIsBetter;
  return (
    <div className="kpi">
      <div className="kpi-head"><TileIcon glyph={glyph} />{label}</div>
      <div className={`kpi-value ${valueCls}`}>{value}</div>
      {change !== null && change !== 0
        ? <div className={`kpi-sub ${better ? 'up' : 'down'}`}>{change > 0 ? '▲' : '▼'} {Math.abs(change)} on the 4 weeks before</div>
        : <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

/** The first point from "room to improve" in the report officers see, as the next thing to work on. */
function NextUp({ c, onTab }: { c: ProfileCharacter; onTab: (t: Tab) => void }) {
  const name = c.name;
  const [point, setPoint] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setPoint(null);
    loadMyPerformance(choiceFor(c, startRange(c)), name).then((d) => {
      const room = d.embeds.find((e) => e.title === 'Room to improve')?.description ?? '';
      const first = room.split('\n').map((l) => l.replace(/^\s*[•\-*]\s*/, '').trim()).find(Boolean);
      if (live) setPoint(first ?? null);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [name]);
  if (!point) return null;
  return (
    <section className="next-up">
      <Glyph name="target" size={20} />
      <div>
        <strong>Next thing to work on:</strong> <MdBlock text={point} className="inline-md" />
        <div className="row wrap-center">
          <button type="button" className="link-button small" onClick={() => onTab('progress')}>See your progress and set a goal</button>
        </div>
      </div>
    </section>
  );
}

// ---------- Raids ----------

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
                <MonthRows key={r.code} month={i === 0 || month(list[i - 1]) !== month(r) ? month(r) : null}>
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
                </MonthRows>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Click a raid for your night: the same pages the bot DMs you, boss by boss.</p>
    </section>
  );
}

function MonthRows({ month, children }: { month: string | null; children: React.ReactNode }) {
  return (
    <>
      {month && <tr className="group"><td colSpan={6}>{month}</td></tr>}
      {children}
    </>
  );
}

// ---------- Progress & goals ----------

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
      {c.status === 'approved' && c.lastRaid && <YourPerformance c={c} />}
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

const PERIODS: [PerfChoice['range'], string][] = [['raid', 'Your last raid'], ['4w', '4 weeks'], ['8w', '8 weeks']];

/**
 * The period to read: "last raid" is this character's own latest raid (not the guild's), and the
 * report opens on 4 weeks when they've raided in that time, else on their last raid.
 */
const choiceFor = (c: ProfileCharacter, range: PerfChoice['range']): PerfChoice =>
  range === 'raid' && c.lastRaid ? { range, host: c.lastRaid.host, raid: c.lastRaid.code } : { range };
const startRange = (c: ProfileCharacter): PerfChoice['range'] => (c.overview?.kills ? '4w' : 'raid');

/** The report officers see for you on the Performance page, worded for you. */
function YourPerformance({ c }: { c: ProfileCharacter }) {
  const name = c.name;
  const [range, setRange] = useState<PerfChoice['range']>(startRange(c));
  const [data, setData] = useState<PerformanceCharacter | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    loadMyPerformance(choiceFor(c, range), name).then((d) => live && setData(d)).catch((e) => live && setError((e as Error).message));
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

/** Each kind of goal: its label in the form, and the target's range. */
const KINDS: { id: GoalKind; label: string; min: number; max: number; start: number; unit: string }[] = [
  { id: 'parse', label: 'Parse', min: 1, max: 100, start: 75, unit: 'or more' },
  { id: 'deaths', label: 'Deaths a raid', min: 0, max: 10, start: 1, unit: 'at most' },
  { id: 'active', label: 'Active time', min: 50, max: 100, start: 95, unit: '% or more' },
];

/** A few goals worth setting, from your own numbers; leaves out ones you already have. */
function suggestions(c: ProfileCharacter, open: PlayerGoal[]): { kind: GoalKind; target: number; encounterId: number | null; encounter: string | null; why: string }[] {
  const out: ReturnType<typeof suggestions> = [];
  const bosses = (c.bosses ?? []).filter((b) => b.latest !== null);
  const weakest = [...bosses].sort((a, b) => a.latest! - b.latest!)[0];
  if (weakest && weakest.latest! < 95) {
    const target = Math.min(100, Math.ceil((weakest.latest! + 5) / 5) * 5);
    out.push({ kind: 'parse', target, encounterId: weakest.encounterId, encounter: weakest.name, why: `Your lowest latest parse: ${weakest.latest}.` });
  }
  if (!bosses.some((b) => (b.best ?? 0) >= 75)) out.push({ kind: 'parse', target: 75, encounterId: null, encounter: null, why: 'A strong parse on any boss.' });
  const recent = (c.raids ?? []).slice(0, 4);
  if (recent.some((r) => r.deaths > 1)) out.push({ kind: 'deaths', target: 1, encounterId: null, encounter: null, why: `You died ${recent.reduce((t, r) => t + r.deaths, 0)} times in your last ${recent.length} raids.` });
  out.push({ kind: 'active', target: 95, encounterId: null, encounter: null, why: 'Fewer gaps is usually the easiest damage to win back.' });
  return out.filter((s) => !open.some((g) => g.kind === s.kind && (g.encounterId ?? null) === s.encounterId)).slice(0, 3);
}

/** Personal goals for this character: a parse, at most so many deaths, or an active time. The bot DMs when one's reached. */
function Goals({ c }: { c: ProfileCharacter }) {
  const [goals, setGoals] = useState<PlayerGoal[]>(c.goals ?? []);
  const [kind, setKind] = useState<GoalKind>('parse');
  const [boss, setBoss] = useState('');
  const [target, setTarget] = useState(75);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setGoals(c.goals ?? []), [c.name]);
  const bosses = c.bosses ?? [];
  const open = goals.filter((g) => !g.achievedAt);
  const done = goals.filter((g) => g.achievedAt).slice(0, 3);
  const k = KINDS.find((x) => x.id === kind)!;
  async function save(g: { kind: GoalKind; target: number; encounterId: number | null; encounter: string | null }) {
    setBusy(true);
    setError(null);
    try {
      const made = await addGoal({ character: c.name, ...g });
      setGoals((list) => [made, ...list]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const b = bosses.find((x) => String(x.encounterId) === boss);
    await save({ kind, target, encounterId: b?.encounterId ?? null, encounter: b?.name ?? null });
  }
  async function remove(id: string) {
    setGoals((list) => list.filter((g) => g.id !== id));
    await removeGoal(id).catch(() => undefined);
  }
  const progress = (g: PlayerGoal) => {
    if (g.kind !== 'parse') return 'checked after each raid';
    const best = bosses.filter((b) => !g.encounterId || b.encounterId === g.encounterId).reduce<number | null>((m, b) => (b.best !== null && (m === null || b.best > m) ? b.best : m), null);
    return best === null ? 'not fought yet' : `best so far ${best}`;
  };
  const ideas = suggestions(c, open);
  return (
    <div className="grid-2">
      <section className="panel goals">
        <h2 className="panel-title">Your goals</h2>
        {open.length === 0 && done.length === 0 && <p className="muted small">Pick something to aim for. When a raid gets you there, the bot sends you a DM.</p>}
        {open.length > 0 && (
          <ul className="goal-list">
            {open.map((g) => (
              <li key={g.id}>
                <span>{goalText(g)} <span className="muted small">· {progress(g)}</span></span>
                <button type="button" className="link-button small goal-remove" onClick={() => remove(g.id)} aria-label={`Remove the goal: ${goalText(g)}`}>Remove</button>
              </li>
            ))}
          </ul>
        )}
        {done.length > 0 && (
          <ul className="goal-list done">
            {done.map((g) => (
              <li key={g.id}><span><Glyph name="check" size={14} /> {goalText(g)}: reached{g.kind === 'parse' && g.achievedParse !== null ? <> with <strong className={parseCss(g.achievedParse)}>{g.achievedParse}</strong></> : ''} on {day(g.achievedAt!)}</span></li>
            ))}
          </ul>
        )}
        <form className="goal-form" onSubmit={add}>
          <select value={kind} onChange={(e) => {
            const next = KINDS.find((x) => x.id === e.target.value)!;
            setKind(next.id);
            setTarget(next.start);
          }} aria-label="Kind of goal">
            {KINDS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
          <select value={boss} onChange={(e) => setBoss(e.target.value)} aria-label="Boss">
            <option value="">{kind === 'parse' ? 'Any boss' : 'Whole raid'}</option>
            {bosses.map((b) => <option key={b.encounterId} value={b.encounterId}>{b.name}</option>)}
          </select>
          <span className="with-icon">
            {kind === 'deaths' && <span className="muted small">{k.unit}</span>}
            <input type="number" min={k.min} max={k.max} value={target} onChange={(e) => setTarget(Number(e.target.value))} aria-label="Target" />
            {kind !== 'deaths' && <span className="muted small">{k.unit}</span>}
          </span>
          <button type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add goal'}</button>
        </form>
        {error && <p className="error small">{error}</p>}
      </section>
      <section className="panel">
        <h2 className="panel-title">Suggested for you</h2>
        {ideas.length ? ideas.map((s) => (
          <div key={`${s.kind}-${s.encounterId}`} className="suggest">
            <div><strong>{goalText(s)}</strong><div className="muted small">{s.why}</div></div>
            <button type="button" className="ghost" disabled={busy} onClick={() => save(s)}>Add</button>
          </div>
        )) : <p className="muted small">Nothing to suggest right now: you&rsquo;ve got goals for the usual ones.</p>}
      </section>
    </div>
  );
}

// ---------- Gear ----------

/** What you wore in your latest raid, and your item level raid by raid next to the raid's. */
function GearTab({ c }: { c: ProfileCharacter }) {
  const raids = (c.raids ?? []).filter((r) => r.itemLevel !== null).slice(0, 10);
  const top = Math.max(...raids.flatMap((r) => [r.itemLevel ?? 0, r.raidItemLevel ?? 0]), 1);
  const low = Math.min(...raids.flatMap((r) => [r.itemLevel ?? top, r.raidItemLevel ?? top]), top);
  // Bars start a little under the lowest value, so small differences show
  const scale = top - low + 2;
  const at = (v: number) => v - low + 2;
  return (
    <div className="grid-2">
      <section className="panel">
        <h2 className="panel-title">Gear{c.lastRaid ? <span className="muted small"> · {c.lastRaid.title}, {short(c.lastRaid.date)}</span> : null}</h2>
        {c.gear?.length ? <GearTable gear={c.gear} /> : <p className="muted small">No gear read for this character yet. It comes from the latest raid once its fights are read in full.</p>}
        {c.stats.length > 0 && (
          <div className="char-stats">
            {c.stats.map((s) => <span key={s.name} className="admin-char">{s.name} <strong>{s.value}</strong></span>)}
          </div>
        )}
      </section>
      <section className="panel">
        <h2 className="panel-title">Item level, raid by raid</h2>
        {raids.length ? (
          <ul className="ilvl-list">
            {raids.map((r) => (
              <li key={r.code}>
                <span className="muted small">{short(r.date)}</span>
                <span className="ilvl-bars">
                  <progress className={`bar mine ${c.className ? `${classCss(c.className)}-bar` : ''}`} max={scale} value={at(r.itemLevel!)} aria-label={`Your item level ${r.itemLevel}`} />
                  {r.raidItemLevel ? <progress className="bar raid" max={scale} value={at(r.raidItemLevel)} aria-label={`The raid's average ${r.raidItemLevel}`} /> : null}
                </span>
                <span className="small"><strong>{r.itemLevel}</strong>{r.raidItemLevel ? <span className="muted"> / {r.raidItemLevel}</span> : null}</span>
              </li>
            ))}
          </ul>
        ) : <p className="muted small">Shows once your raids are on Past raids.</p>}
        <p className="muted small">Yours, and the raid&rsquo;s average after the slash (the thinner bar).</p>
      </section>
    </div>
  );
}

// ---------- Settings ----------

const VISIBILITY: [ProfileVisibility, string, string][] = [
  ['private', 'Private', 'Only you can open your profile link (officers, raid leaders and loot council can too).'],
  ['guild', 'Guild', 'Anyone signed in from the guild can open your profile link.'],
  ['public', 'Anyone with the link', 'Anyone you send the link to can open it, no sign-in needed.'],
];

/** Your main character, goal DMs, who can see your profile and its share link, and your Discord account. */
function SettingsTab({ data, onChange }: { data: ProfileData; onChange: (d: ProfileData) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (job: () => Promise<Partial<ProfileData>>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChange({ ...data, ...(await job()) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const names = data.characters.map((c) => c.name);
  return (
    <div className="grid-2">
      <section className="panel">
        <h2 className="panel-title">Who can see your profile</h2>
        <div className="seg" role="group" aria-label="Who can see your profile">
          {VISIBILITY.map(([id, label]) => <button key={id} type="button" disabled={busy} className={data.visibility === id ? 'on' : ''} aria-pressed={data.visibility === id} onClick={() => id !== data.visibility && run(() => setProfileVisibility(id))}>{label}</button>)}
        </div>
        <p className="small">{VISIBILITY.find(([id]) => id === data.visibility)![2]}</p>
        <p className="muted small">Others only ever see your best parse on each boss (75 and up) and your milestones. Averages, deaths, consumables, attendance and advice stay with you and the officers.</p>
        {data.shareId ? (
          <div className="row wrap-center">
            <code className="muted small">{window.location.host}/c/{data.shareId.slice(0, 8)}&hellip;</code>
            <ShareButton path={`/c/${data.shareId}`} label="Copy link" />
            <a className="button ghost" href={`/c/${data.shareId}`}>See what others see</a>
          </div>
        ) : <p className="muted small">Pick Guild or Anyone with the link to get a link you can share.</p>}
      </section>
      <section className="panel">
        <h2 className="panel-title">Preferences</h2>
        <div className="setting-row">
          <div><strong>Main character</strong><div className="muted small">Your profile opens on it.</div></div>
          {names.length > 1 ? (
            <select value={data.mainCharacter ?? ''} disabled={busy} onChange={(e) => run(async () => {
              const r = await saveProfileSettings({ mainCharacter: e.target.value || null });
              const main = data.characters.find((c) => c.name.toLowerCase() === r.mainCharacter?.toLowerCase())?.name ?? null;
              return { mainCharacter: main, characters: main ? [...data.characters.filter((c) => c.name === main), ...data.characters.filter((c) => c.name !== main)] : data.characters };
            })} aria-label="Main character">
              <option value="">First claimed</option>
              {names.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          ) : <span className="muted small">{names[0] ?? 'None claimed yet'}</span>}
        </div>
        <div className="setting-row">
          <div><strong>Goal reached DMs</strong><div className="muted small">The bot messages you when a raid gets you to a goal.</div></div>
          <div className="seg" role="group" aria-label="Goal reached DMs">
            <button type="button" disabled={busy} className={data.goalDms ? 'on' : ''} aria-pressed={data.goalDms} onClick={() => !data.goalDms && run(() => saveProfileSettings({ goalDms: true }))}>On</button>
            <button type="button" disabled={busy} className={!data.goalDms ? 'on' : ''} aria-pressed={!data.goalDms} onClick={() => data.goalDms && run(() => saveProfileSettings({ goalDms: false }))}>Off</button>
          </div>
        </div>
        {error && <p className="error small">{error}</p>}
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
