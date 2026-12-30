import { useEffect, useRef, useState } from 'react';
import type { AnalysisResult, CompareChoice, FightBreakdown, RaidOverview, ReportSummary, SavedRaid } from '../../server/types';
import { type Progress, loadBreakdown, loadNightAnalysis, loadMe, loadOverall, loadRaids, loadReport, runAnalysis } from '../api';
import { mmss } from '../format';
import { useNav } from '../nav';
import Glyph from './Glyph';
import Breakdown from './Breakdown';
import { HomeExtras, HomeHero } from './Home';
import NightView from './NightView';
import ResultView from './ResultView';
import { go } from '../url';
import { GAME } from '../../server/game';

/** "Whole night" in the boss list (fight IDs start at 1, so 0 is free). */
const OVERALL = 0;

// Compare dropdown values: "none", "p:<playerId>" (someone in this fight) or "log" (someone in another log).
type ReportPlayer = ReportSummary['players'][number];

/** People who were in the chosen fight (everyone in the report when Warcraft Logs doesn't say). */
function playersIn(report: ReportSummary | null, fightId: number | ''): ReportPlayer[] {
  if (!report) return [];
  const ids = report.fights.find((f) => f.id === fightId)?.playerIds ?? [];
  return ids.length ? report.players.filter((p) => ids.includes(p.id)) : report.players;
}

/** "DeathKnight" -> "Death Knight" */
const cls = (c: string) => c.replace(/([a-z])([A-Z])/g, '$1 $2');

const fightRef = (f: ReportSummary['fights'][number]) => ({ id: f.id, encounterID: f.encounterId, name: f.name, startTime: f.startTime, endTime: f.endTime, kill: f.kill });
const dateOf = (r: ReportSummary) => (r.startTime ? new Date(r.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : r.title);

/** Same class first, then by name. */
const byClassThenName = (className?: string) => (a: ReportPlayer, b: ReportPlayer) =>
  Number(b.className === className) - Number(a.className === className) || a.name.localeCompare(b.name);

/**
 * The analyze form. On a shared link (/a/<id>) it's given the saved result, so the person
 * opening the link sees the same report, fight and player selected and can change who to compare with.
 */
export default function AnalyzePage({ initial }: { initial?: AnalysisResult }) {
  const initialUrl = initial ? `https://${initial.player.host}/reports/${initial.player.reportCode}?fight=${initial.player.fightId}` : '';
  const [url, setUrl] = useState(initialUrl);
  const [report, setReport] = useState<ReportSummary | null>(null);
  const [fightId, setFightId] = useState<number | ''>('');
  const [playerId, setPlayerId] = useState<number | ''>('');
  /** Whose whole night you can open: everyone, once signed in. */
  const [nightPeople, setNightPeople] = useState<'all' | string[]>([]);
  const [compareWith, setCompareWith] = useState('none');
  // Comparing with someone else is easy to miss in a dropdown: these let the hint and the result open it
  const cardRef = useRef<HTMLElement>(null);
  const compareRef = useRef<HTMLSelectElement>(null);
  const otherUrlRef = useRef<HTMLInputElement>(null);
  const [focusOther, setFocusOther] = useState(false);
  const compareOtherLog = () => {
    setCompareWith('log');
    setFocusOther(true);
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  useEffect(() => {
    if (focusOther && compareWith === 'log') {
      otherUrlRef.current?.focus({ preventScroll: true });
      setFocusOther(false);
    }
  }, [focusOther, compareWith]);
  // A second log to compare against
  const [otherUrl, setOtherUrl] = useState('');
  const [other, setOther] = useState<ReportSummary | null>(null);
  const [otherFightId, setOtherFightId] = useState<number | ''>('');
  const [otherPlayerId, setOtherPlayerId] = useState<number | ''>('');
  const [otherBusy, setOtherBusy] = useState(false);
  const [otherError, setOtherError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'report' | 'analysis' | null>(null);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(initial ?? null);
  const [breakdown, setBreakdown] = useState<FightBreakdown | null>(null);
  const [night, setNight] = useState<RaidOverview | null>(null);
  const [nightBusy, setNightBusy] = useState(false);
  // Clicking a player in the breakdown picks them and analyzes their fight
  const [pendingPick, setPendingPick] = useState(false);
  const [autoBreakdown, setAutoBreakdown] = useState(false);
  // A choice was changed: show it straight away if the fight has already been read (no Analyze click)
  const [autoRun, setAutoRun] = useState(false);
  const nav = useNav();
  // Tell the sidebar which analysis is on screen, so it can list its sections.
  useEffect(() => {
    nav.setResult(result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  useEffect(() => () => nav.setResult(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  const fightPlayers = playersIn(report, fightId);
  /** On "Whole night", the people whose night you can open (their "Your night" page). */
  // A whole night is built from the boss kills, so a log of wipes only has none to open
  const hasKills = !!report?.fights.some((f) => f.kill);
  const nightPlayers = fightId === OVERALL && hasKills ? fightPlayers.filter((p) => nightPeople === 'all' || nightPeople.includes(p.name.toLowerCase())) : [];
  /** Why no one can be picked on Whole night, said in the (disabled) Player list. */
  const nightNone = !hasKills ? 'Whole raid (no boss kills in this log)' : nightPeople === 'all' ? 'Whole raid' : 'Whole raid (sign in to open anyone\u2019s night)';
  const me = fightPlayers.find((p) => p.id === playerId);
  const myFight = report?.fights.find((f) => f.id === fightId);
  const otherFight = other?.fights.find((f) => f.id === otherFightId);
  const chosen = compareWith.startsWith('p:') ? fightPlayers.find((p) => p.id === Number(compareWith.slice(2))) : undefined;
  const otherPlayers = playersIn(other, otherFightId);
  const otherMe = compareWith === 'log' ? otherPlayers.find((p) => p.id === otherPlayerId) : undefined;
  const target = chosen ?? otherMe;
  const crossClass = !!(me && target && me.className !== target.className);

  // Keep the picks valid when the fight changes: they must have been in it.
  useEffect(() => {
    if (!report) return;
    if (playerId !== '' && !fightPlayers.some((p) => p.id === playerId)) setPlayerId('');
    if (compareWith.startsWith('p:') && !fightPlayers.some((p) => `p:${p.id}` === compareWith)) setCompareWith('none');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fightId, report]);
  useEffect(() => {
    if (other && otherPlayerId !== '' && !otherPlayers.some((p) => p.id === otherPlayerId)) setOtherPlayerId('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherFightId, other]);

  /** Load the second log and pre-pick the same boss and, where possible, someone of your class. */
  async function loadOther(link: string, pick?: { fightId?: number; name?: string }) {
    setOtherError(null);
    setOtherBusy(true);
    try {
      const r = await loadReport(link);
      setOther(r);
      const mine = report?.fights.find((f) => f.id === fightId);
      // The same boss as yours (a kill first), so the comparison is like for like
      const same = r.fights.filter((f) => f.encounterId === mine?.encounterId);
      const fid = pick?.fightId ?? r.suggestedFight ?? (same.find((f) => f.kill) ?? same[0])?.id ?? r.fights.at(-1)?.id ?? '';
      setOtherFightId(fid);
      const inFight = playersIn(r, fid);
      const byName = pick?.name ? inFight.find((p) => p.name === pick.name) : undefined;
      const suggested = inFight.find((p) => p.id === r.suggestedPlayer);
      const sameClass = [...inFight].sort(byClassThenName(me?.className)).find((p) => p.className === me?.className);
      setOtherPlayerId((byName ?? suggested ?? sameClass)?.id ?? '');
    } catch (err) {
      setOtherError((err as Error).message);
      setOther(null);
    } finally {
      setOtherBusy(false);
    }
  }

  // Shared link: load the report behind it and pre-select the saved fight, player and comparison.
  useEffect(() => {
    if (!initial) return;
    let cancelled = false;
    setBusy('report');
    loadReport(initialUrl)
      .then((r) => {
        if (cancelled) return;
        setReport(r);
        setFightId(initial.player.fightId);
        setPlayerId(r.players.find((p) => p.name === initial.player.name)?.id ?? '');
        const key = initial.compareKey ?? '';
        if (key.startsWith('p:')) {
          const p = r.players.find((x) => x.name === key.slice(2));
          setCompareWith(p ? `p:${p.id}` : 'none');
        } else if (key.startsWith('l:')) {
          const [, host, code, fid, ...name] = key.split(':');
          const link = `https://${host}/reports/${code}?fight=${fid}`;
          setCompareWith('log');
          setOtherUrl(link);
          loadOther(link, { fightId: Number(fid), name: name.join(':') });
        } else {
          setCompareWith('none');
        }
      })
      .catch((err) => {
        // The saved analysis still shows even if Warcraft Logs has archived the report.
        if (!cancelled) setError(`Showing the saved analysis. The report couldn\u2019t be reloaded, so the choices can\u2019t be changed (${(err as Error).message}).`);
      })
      .finally(() => !cancelled && setBusy(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial?.id]);

  // Raids on Past raids, newest first, to open without copying a link from Warcraft Logs
  const [pastRaids, setPastRaids] = useState<SavedRaid[]>([]);
  useEffect(() => {
    loadRaids()
      .then((r) => setPastRaids(r.raids.filter((x) => x.startTime).sort((a, b) => b.startTime!.localeCompare(a.startTime!))))
      .catch(() => setPastRaids([]));
  }, []);

  async function onLoad(e: React.FormEvent) {
    e.preventDefault();
    await loadMain(url);
  }

  // Opened from a link with a log in it (Discord, Past raids): skip the home page while it loads
  const [openedWithLog] = useState(() => new URLSearchParams(window.location.search).has('log'));

  // Everyone's whole night is open to the guild: the numbers for anyone, the feedback only for its owner (and officers)
  useEffect(() => {
    let live = true;
    loadMe().then((m) => live && setNightPeople(m.signedIn ? 'all' : [])).catch(() => undefined);
    return () => { live = false; };
  }, []);

  // Links from the Discord bot open the site with ?log=<Warcraft Logs link> and load it straight away
  useEffect(() => {
    if (initial) return;
    const params = new URLSearchParams(window.location.search);
    const log = params.get('log');
    if (!log) return;
    setUrl(log);
    // &player=<name>: that player's whole night (from names on Past raids)
    loadMain(log, params.get('player'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMain(link: string, playerName?: string | null) {
    setError(null);
    setResult(null);
    setBreakdown(null);
    setNight(null);
    setBusy('report');
    try {
      const loaded = await loadReport(link);
      const named = playerName ? loaded.players.find((p) => p.name.toLowerCase() === playerName.toLowerCase()) : undefined;
      const r = named && !loaded.suggestedPlayer ? { ...loaded, suggestedPlayer: named.id } : loaded;
      setReport(r);
      // A link to a specific fight opens it; otherwise the whole night
      setFightId(r.suggestedFight ?? (r.fights.length ? OVERALL : ''));
      setPlayerId(r.suggestedPlayer ?? '');
      setCompareWith('none');
      setOther(null);
      setOtherUrl('');
      // No player in the link: show the whole raid's breakdown straight away; with one, their
      // analysis (straight away if the fight is stored)
      if (!r.suggestedPlayer && r.fights.length) setAutoBreakdown(true);
      else if (r.suggestedPlayer) setAutoRun(true);
    } catch (err) {
      setError((err as Error).message);
      setReport(null);
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    if (!pendingPick || playerId === '') return;
    setPendingPick(false);
    onAnalyze();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPick, playerId]);

  useEffect(() => {
    if (!autoBreakdown || !report || fightId === '' || busy) return;
    setAutoBreakdown(false);
    if (fightId === OVERALL) onAnalyze();
    else runBreakdown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBreakdown, report, fightId, busy]);

  /**
   * Put what's shown in the address (/?log=<report link with fight and player>), so it can be shared
   * and Back returns to the view before. The same view again (just opened from its link) replaces it.
   */
  function showAddress(fid: number | '', pid: number | '') {
    if (!report) return;
    const params = new URLSearchParams();
    if (fid !== '' && fid !== OVERALL) params.set('fight', String(fid));
    if (pid !== '') params.set('source', String(pid));
    const query = params.toString();
    const link = `https://${report.host}/reports/${report.code}${query ? `?${query}` : ''}`;
    const view = (l: string | null) => {
      try {
        const u = new URL(l ?? '');
        return `${u.pathname}|${u.searchParams.get('fight') ?? ''}|${u.searchParams.get('source') ?? ''}`;
      } catch {
        return null;
      }
    };
    go(`/?log=${encodeURIComponent(link)}`, view(new URLSearchParams(window.location.search).get('log')) === view(link));
  }

  /** "Whole night": every boss and everyone's numbers, like /raidend. */
  async function runNight(again = false) {
    if (!report) return;
    if (!again) showAddress(OVERALL, '');
    setError(null);
    setResult(null);
    if (!again) {
      setBreakdown(null);
      setNight(null);
      setProgress([{ label: 'Reading every boss kill', state: 'loading' }]);
      setBusy('analysis');
    }
    setNightBusy(true);
    const started = performance.now();
    try {
      const data = await loadOverall({ host: report.host, code: report.code });
      setNight(data);
      setProgress([]);
    } catch (err) {
      if (!again) setProgress([{ label: 'Reading every boss kill', state: 'failed', seconds: Math.round((performance.now() - started) / 100) / 10 }]);
      setError((err as Error).message);
    } finally {
      setNightBusy(false);
      if (!again) setBusy(null);
    }
  }

  // Bosses still being read: keep reading in the background while the page is open
  useEffect(() => {
    if (!night?.pending || nightBusy) return;
    const t = window.setTimeout(() => runNight(true), 4000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [night, nightBusy]);

  /** No player chosen: the whole-raid breakdown of the fight. */
  async function runBreakdown() {
    const f = report?.fights.find((x) => x.id === fightId);
    if (!report || !f) return;
    showAddress(f.id, '');
    setError(null);
    setResult(null);
    setBreakdown(null);
    setNight(null);
    setProgress([{ label: 'Reading the whole raid', state: 'loading' }]);
    setBusy('analysis');
    const started = performance.now();
    try {
      setBreakdown(await loadBreakdown({ host: report.host, code: report.code, fight: fightRef(f) }));
      setProgress([]);
      markStored(f.id);
    } catch (err) {
      setProgress([{ label: 'Reading the whole raid', state: 'failed', seconds: Math.round((performance.now() - started) / 100) / 10 }]);
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  /** A fight that's been read in full, so it opens without asking Warcraft Logs. */
  const isStored = (r: ReportSummary | null, fid: number | '') => {
    if (!r || fid === '') return false;
    if (fid === OVERALL) {
      const kills = r.fights.filter((f) => f.kill);
      return kills.length > 0 && kills.every((f) => f.stored);
    }
    return !!r.fights.find((f) => f.id === fid)?.stored;
  };
  const markStored = (fid: number, which: 'main' | 'other' = 'main') => {
    const mark = (r: ReportSummary | null) => (r ? { ...r, fights: r.fights.map((f) => (f.id === fid ? { ...f, stored: true } : f)) } : r);
    if (which === 'main') setReport(mark);
    else setOther(mark);
  };

  useEffect(() => {
    if (!autoRun || busy !== null || !report || fightId === '') return;
    // A short pause, so picking a boss and then a player straight after runs once
    const t = window.setTimeout(() => {
      setAutoRun(false);
      const ready = isStored(report, fightId) && (playerId === '' || compareWith !== 'log' || (!!otherMe && isStored(other, otherFightId)));
      if (ready) onAnalyze();
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun, busy, report, other, fightId, playerId, compareWith, otherFightId, otherPlayerId]);

  /** Whole night with a player picked: every boss kill they were in, as one analysis on this page. */
  async function runNightPlayer() {
    const p = fightPlayers.find((x) => x.id === playerId);
    if (!report || !p) return;
    setError(null);
    setResult(null);
    setBreakdown(null);
    setNight(null);
    setProgress([{ label: `Adding up ${p.name}\u2019s boss kills`, state: 'loading' }]);
    setBusy('analysis');
    const started = performance.now();
    try {
      setResult(await loadNightAnalysis(report.host, report.code, p.name));
      setProgress([]);
      showAddress(OVERALL, p.id);
    } catch (err) {
      setProgress([{ label: `Adding up ${p.name}\u2019s boss kills`, state: 'failed', seconds: Math.round((performance.now() - started) / 100) / 10 }]);
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function onAnalyze() {
    if (fightId === OVERALL) return playerId === '' ? runNight() : runNightPlayer();
    if (playerId === '') return runBreakdown();
    const f = report?.fights.find((x) => x.id === fightId);
    if (!report || !f || !me) return;
    const of = other?.fights.find((x) => x.id === otherFightId);
    if (compareWith === 'log' && (!other || !of || !otherMe)) return;
    const compare: CompareChoice =
      compareWith === 'log' && other && of && otherMe
        ? { kind: 'log', host: other.host, code: other.code, fight: fightRef(of), actor: { id: otherMe.id, name: otherMe.name, className: otherMe.className } }
        : chosen ? { kind: 'player', playerId: chosen.id } : { kind: 'none' };
    setError(null);
    setResult(null);
    setBreakdown(null);
    setNight(null);
    setProgress([]);
    setBusy('analysis');
    try {
      const res = await runAnalysis(
        {
          host: report.host,
          code: report.code,
          fight: fightRef(f),
          actor: { id: me.id, name: me.name, className: me.className },
          compare,
          chosen: chosen ? { id: chosen.id, name: chosen.name, className: chosen.className } : undefined,
          otherLabel: other && of && otherMe ? `${otherMe.name} (${of.name}, ${dateOf(other)})` : undefined,
        },
        setProgress,
      );
      setResult(res);
      markStored(f.id);
      if (compare.kind === 'log') markStored(compare.fight.id, 'other');
      // A saved analysis has its own short link; otherwise the report link with the fight and player
      if (res.id) go(`/a/${res.id}`);
      else showAddress(f.id, me.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  // The home page: guild, next raid and latest raids around the box, until a log is loaded
  const home = !initial && !report && !result && busy === null && !openedWithLog;

  return (
    <>
      {home && <HomeHero />}
      <section className="panel analyze-card" ref={cardRef}>
        <h2 className="panel-title">{initial ? 'Shared analysis' : 'Analyze a log'}</h2>
        {!report && <p className="help">
          {initial
            ? 'Change the fight, player or who to compare with and click Analyze to make a new comparison. The shared one stays as it is.'
            : 'Paste a Warcraft Logs report link, or pick a raid from Past raids. Links that already include a fight and player (&fight=11&source=28) fill in the choices for you.'}
        </p>}
        <form onSubmit={onLoad} className="row">
          <label className="input-icon">
            <Glyph name="search" size={18} />
            <input
            type="url"
            placeholder={`https://${GAME.hosts[0]}/reports/…`}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            aria-label="Warcraft Logs report link"
            />
          </label>
          {pastRaids.length > 0 && (
            <select
              className="past-raid-picker"
              value=""
              disabled={busy !== null}
              aria-label="Or pick a past raid"
              onChange={(e) => {
                if (!e.target.value) return;
                setUrl(e.target.value);
                loadMain(e.target.value);
              }}
            >
              <option value="">Or pick a past raid</option>
              {pastRaids.map((r) => (
                <option key={r.code} value={`https://${r.host}/reports/${r.code}`}>
                  {r.title ?? r.code} · {new Date(r.startTime!).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                </option>
              ))}
            </select>
          )}
          <button type="submit" disabled={busy !== null}>{busy === 'report' ? 'Loading…' : 'Load Report'}</button>
        </form>

        {report && (
          <div className="pickers">
            <div className="report-title">
              {report.title}
              {report.startTime ? <> • {new Date(report.startTime).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</> : null}
            </div>
            {report.offline && (
              <p className="warning">
                Warcraft Logs isn&rsquo;t answering, so this is the copy saved on {new Date(report.offline.savedAt).toLocaleDateString('en-US', { dateStyle: 'medium' })}.
                Boss kills and everyone&rsquo;s analyses work as normal; comparing with another log needs Warcraft Logs back.
              </p>
            )}
            <label>
              Encounter
              <select value={fightId} onChange={(e) => {
                const id = Number(e.target.value);
                setFightId(id);
                // The same player stays picked, so switching between a boss and the whole night is one click
                setAutoRun(true);
              }}>
                <option value="" disabled>Choose a boss</option>
                <option value={OVERALL}>Whole night (every boss)</option>
                {report.fights.map((f) => (
                  <option key={f.id} value={f.id}>{f.name} – {f.kill ? 'Kill' : 'Wipe'} ({mmss(f.seconds)})</option>
                ))}
              </select>
            </label>
            <label>
              Player
              <select value={playerId} disabled={fightId === OVERALL && !nightPlayers.length} title={fightId === OVERALL && !nightPlayers.length ? `${nightNone}. Pick a boss to analyze anyone in it.` : undefined} onChange={(e) => {
                const id = e.target.value === '' ? '' : Number(e.target.value);
                // Whole night with one person: every kill added up, shown like a single fight's analysis
                setPlayerId(id);
                setAutoRun(true);
              }}>
                <option value="">{fightId === OVERALL ? (nightPlayers.length ? 'Whole raid' : nightNone) : 'Whole raid (fight breakdown)'}</option>
                {(fightId === OVERALL ? nightPlayers : fightPlayers).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({cls(p.className)})</option>
                ))}
              </select>
            </label>
            <label>
              Compare
              <select ref={compareRef} value={compareWith} onChange={(e) => {
                setCompareWith(e.target.value);
                setAutoRun(true);
              }} disabled={playerId === '' || fightId === OVERALL}>
                <option value="none">No comparison: just my stats</option>
                <optgroup label="Someone in this fight">
                  {fightPlayers
                    .filter((p) => p.id !== playerId)
                    .sort(byClassThenName(me?.className))
                    .map((p) => (
                      <option key={p.id} value={`p:${p.id}`}>{p.name} ({cls(p.className)})</option>
                    ))}
                </optgroup>
                <option value="log">Someone in another log (paste a link)…</option>
              </select>
            </label>
            <button onClick={onAnalyze} disabled={busy !== null || fightId === '' || (playerId !== '' && compareWith === 'log' && !otherMe)}>
              {busy === 'analysis' ? 'Analyzing…' : 'Analyze'}
            </button>

            {playerId !== '' && fightId !== OVERALL && compareWith === 'none' && (
              <p className="compare-hint">
                <Glyph name="users" size={16} />
                <span>
                  See how you stack up: compare with{' '}
                  <button type="button" className="link-button" onClick={() => compareRef.current?.focus()}>someone in this fight</button> or{' '}
                  <button type="button" className="link-button" onClick={compareOtherLog}>anyone in another log</button>, such as a top parse for your spec on Warcraft Logs.
                </span>
              </p>
            )}

            {compareWith === 'log' && (
              <div className="other-log">
                <div className="other-log-title">Compare with someone in another log</div>
                <p className="muted small">Any Warcraft Logs report works: another guild&rsquo;s raid, or a top parse for your spec. Paste its link, then pick the boss and player.</p>
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadOther(otherUrl);
                  }}
                >
                  <label className="input-icon">
                    <Glyph name="search" size={18} />
                    <input
                      ref={otherUrlRef}
                      type="url"
                      placeholder="Paste the other Warcraft Logs report link"
                      value={otherUrl}
                      onChange={(e) => setOtherUrl(e.target.value)}
                      required
                      aria-label="Other Warcraft Logs report link"
                    />
                  </label>
                  <button type="submit" className="secondary" disabled={otherBusy}>{otherBusy ? 'Loading…' : 'Load log'}</button>
                </form>
                {otherError && <p className="error">{otherError}</p>}
                {other && (
                  <div className="other-pickers">
                    <div className="report-title small-title">{other.title} • {dateOf(other)}</div>
                    <label>
                      Encounter
                      <select value={otherFightId} onChange={(e) => {
                        setOtherFightId(Number(e.target.value));
                        setAutoRun(true);
                      }}>
                        <option value="" disabled>Choose a boss</option>
                        {other.fights.map((f) => (
                          <option key={f.id} value={f.id}>{f.name} – {f.kill ? 'Kill' : 'Wipe'} ({mmss(f.seconds)}){myFight && f.encounterId !== myFight.encounterId ? ' · different boss' : ''}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Player
                      <select value={otherPlayerId} onChange={(e) => {
                        setOtherPlayerId(Number(e.target.value));
                        setAutoRun(true);
                      }}>
                        <option value="" disabled>Choose a player</option>
                        {[...otherPlayers].sort(byClassThenName(me?.className)).map((p) => (
                          <option key={p.id} value={p.id}>{p.name} ({cls(p.className)})</option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            )}

            {compareWith === 'log' && myFight && otherFight && otherFight.encounterId !== myFight.encounterId && (
              <p className="warning"><strong>Different boss.</strong> You picked {otherFight.name} to compare with your {myFight.name}. Bosses ask for different things (adds, movement, length), so most differences won&rsquo;t be down to either of you. Pick {myFight.name} in the other log if it&rsquo;s there.</p>
            )}
            {crossClass && (
              <p className="warning">
                <strong>Different class.</strong> {target!.name} is a {target!.className} and you picked a {me!.className}. Only general stats will be
                compared: DPS, parse, active time, item level, downtime, deaths, damage taken and shared raid buffs. Rotation and cooldown
                comparisons are skipped. The same applies to a different spec of the same class, which is checked once the fight is read.
              </p>
            )}
          </div>
        )}

        {(busy === 'analysis' || (error && !result)) && progress.length > 0 && (
          <ul className="progress">
            {progress.map((p, i) => (
              <li key={i} className={`progress-${p.state}`}>
                <span className="progress-mark" aria-hidden="true" />
                {p.label}
                <span className="muted small">{p.state === 'loading' ? 'loading…' : `${p.state === 'done' ? 'done' : 'failed'}${p.seconds !== undefined ? ` in ${p.seconds}s` : ''}`}</span>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="error">{error}</p>}
      </section>

      {night && !result && !breakdown && (
        <NightView
          data={night}
          refreshing={nightBusy}
          onRefresh={() => runNight(true)}
          onBoss={(id) => {
            setFightId(id);
            setPlayerId('');
            setAutoBreakdown(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNight={(name) => {
            const p = fightPlayers.find((x) => x.name === name);
            if (!p) return;
            setPlayerId(p.id);
            setCompareWith('none');
            setPendingPick(true);
          }}
          onPlayer={(id, pid) => {
            setFightId(id);
            setPlayerId(pid);
            setCompareWith('none');
            setPendingPick(true);
          }}
        />
      )}
      {breakdown && !result && (
        <Breakdown
          data={breakdown}
          host={report?.host ?? GAME.hosts[0]}
          onPick={(id) => {
            setPlayerId(id);
            setCompareWith('none');
            setPendingPick(true);
          }}
        />
      )}
      {result && <ResultView result={result} onCompare={compareOtherLog} />}
      {home && <HomeExtras />}
    </>
  );
}
