// "Whole night" in the boss list: the raid at a glance, like the /raidend summary in Discord,
// plus everyone's numbers across the night. Click a boss for its breakdown, or a player to
// analyze their best boss.
import type { RaidOverview } from '../../server/types';
import { compact, mmss, n0 } from '../format';
import Glyph from './Glyph';
import { BossIcon, classCss, ClassIcon, parseCss, RoleIcon, SeverityDot, TileIcon } from './icons';
import { RaidCardBody } from './RaidCard';
import WipePulls from './WipePulls';
import { PlayerTipBox } from './PlayerTip';
import Achievements from './Achievements';
import { useHome } from './Home';
import { raidAchievements } from '../achievements';

const hm = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m` : `${Math.round(s / 60)}m`);
const spaced = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2');

export default function NightView({ data, onBoss, onPlayer, onNight, onRefresh, refreshing }: {
  data: RaidOverview;
  onBoss: (fightId: number) => void;
  onPlayer: (fightId: number, playerId: number) => void;
  /** Their whole night, as one analysis on this page. */
  onNight: (name: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const c = data.card;
  const read = c.summarized ?? c.kills;
  const partial = read < c.kills;
  const healers = data.players.filter((p) => p.healer);
  const others = data.players.filter((p) => !p.healer);
  const topDps = Math.max(...others.map((p) => p.perSecond), 1);
  const topHps = Math.max(...healers.map((p) => p.perSecond), 1);
  const home = useHome();
  const achievements = partial ? [] : raidAchievements(c, { host: data.host, code: data.code, start: data.startTime, zones: home?.zones });

  return (
    <div className="result">
      <header className="zone-card hero">
        <RaidCardBody
          id={data.zone?.id}
          name={data.zone?.name ?? data.title}
          title={data.title}
          heading="h1"
          sub={`${new Date(data.startTime).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · ${c.kills} of ${c.bosses.length} bosses killed · ${c.raiders.length} raiders`}
        />
      </header>
      <div className="row wrap-center night-actions">
        <a className="button" href={`/#/me/raid?host=${encodeURIComponent(data.host)}&raid=${encodeURIComponent(data.code)}`}>Your night</a>
        <span className="muted small">Your own pages for this raid, the same as the bot&rsquo;s DMs. Click a boss below for its breakdown, a name under Who was there for their whole night, or anyone in the meters to analyze their best boss.</span>
      </div>

      {partial && (
        <p className="warning">
          Read {read} of {c.kills} boss kills so far; the rest are still being read from Warcraft Logs.{' '}
          <button type="button" className="link-button" onClick={onRefresh} disabled={refreshing}>{refreshing ? 'Reading…' : 'Read more now'}</button>
        </p>
      )}

      <div className="kpis">
        <Kpi glyph="check" label="Bosses killed" value={`${c.kills} of ${c.bosses.length}`} sub={c.wipes ? `${c.wipes} wipe${c.wipes === 1 ? '' : 's'} along the way` : 'no wipes'} />
        <Kpi glyph="timer" label="Raid time" value={c.raidSeconds ? hm(c.raidSeconds) : '–'} sub="first pull to last kill" />
        <Kpi glyph="alert" label="Deaths on kills" value={partial ? `${c.deaths}+` : String(c.deaths)} sub={partial ? 'so far' : 'across every kill'} />
        <Kpi glyph="shield" label="Item level" value={c.avgItemLevel ? String(c.avgItemLevel) : '–'} sub="raid average" />
      </div>

      <Achievements list={achievements} />

      <div className="grid-2-1">
        <section className="panel">
          <h2 className="panel-title">Bosses</h2>
          <ul className="boss-list">
            {c.bosses.map((b) => (
              <li key={b.encounterId} className={b.kill ? '' : 'wipe'}>
                <BossIcon id={b.encounterId} />
                {b.fightId ? <button type="button" className="link-button boss-name" onClick={() => onBoss(b.fightId!)}>{b.name}</button> : <strong>{b.name}</strong>}
                <span className="muted">{b.kill ? (b.seconds !== null ? mmss(b.seconds) : '') : 'Not killed'}{b.wipes ? ` · ${b.wipes} wipe${b.wipes > 1 ? 's' : ''}` : ''}</span>
              </li>
            ))}
          </ul>
          <WipePulls bosses={c.bosses} link={(id) => `/?log=${encodeURIComponent(`https://${data.host}/reports/${data.code}?fight=${id}`)}`} />
        </section>
        <section className="panel">
          <h2 className="panel-title">Who was there ({c.raiders.length})</h2>
          {(['tank', 'healer', 'dps'] as const).map((role) => {
            const list = c.raiders.filter((p) => p.role === role);
            if (!list.length) return null;
            return (
              <div key={role} className="comp-group">
                <div className="comp-label">{role === 'tank' ? 'Tanks' : role === 'healer' ? 'Healers' : 'Damage'} ({list.length})</div>
                <div className="comp-list">
                  {list.map((p) => (
                    <span key={p.name} className="comp-chip static ptip" tabIndex={0}><PlayerTipBox name={p.name} className={p.className} specName={p.specName} role={p.role} lines={[{ label: 'Kills tonight', value: `${p.bosses} of ${c.kills}` }]} /><RoleIcon role={p.role} /><ClassIcon className={p.className} spec={p.specName} size={16} /><button type="button" className={`link-button profile-link ${classCss(p.className)}`} title={`${p.name}'s whole night`} onClick={() => onNight(p.name)}>{p.name}</button>{c.kills > 0 && p.bosses < c.kills && <span className="muted small">{p.bosses}/{c.kills}</span>}</span>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      {!partial && (
        <div className="grid-2 feedback">
          <section className="panel">
            <h2 className="panel-title">What went well</h2>
            {c.feedback.good.length === 0 ? <p className="muted">Nothing to single out.</p> : (
              <ul className="findings wins">
                {c.feedback.good.map((f, i) => (
                  <li key={i}>
                    <span className="win-mark"><Glyph name="check" size={14} label="Went well" /></span>
                    <div><strong>{f.title}</strong><p>{f.detail}</p>{f.who && f.who.length > 0 && <p className="muted small">{f.who.join(', ')}</p>}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel">
            <h2 className="panel-title">What to work on</h2>
            {c.feedback.work.length === 0 ? <p className="muted">Nothing stood out. Nice work.</p> : (
              <ul className="findings">
                {c.feedback.work.map((f, i) => (
                  <li key={i} className="sev-medium"><SeverityDot severity="medium" /><div><strong>{f.title}</strong><p>{f.detail}</p></div></li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <div className="grid-2">
        <PlayerTable title="Damage across the night" unit="DPS" players={others} top={topDps} onPlayer={onPlayer} />
        <PlayerTable title="Healing across the night" unit="HPS" players={healers} top={topHps} onPlayer={onPlayer} />
      </div>
    </div>
  );
}

function PlayerTable({ title, unit, players, top, onPlayer }: {
  title: string; unit: string; players: RaidOverview['players']; top: number; onPlayer: (fightId: number, playerId: number) => void;
}) {
  return (
    <section className="panel">
      <h2 className="panel-title">{title}</h2>
      {players.length === 0 ? <p className="muted small">Nobody yet.</p> : (
        <ol className="meter">
          {players.map((p, i) => (
            <li key={p.name}>
              <button type="button" className="meter-row ptip" onClick={() => onPlayer(p.best.fightId, p.best.playerId)} aria-label={`Analyze ${p.name} on ${p.best.boss}`}>
                <PlayerTipBox
                  name={p.name}
                  className={p.className}
                  specName={p.specName}
                  role={p.role}
                  lines={[
                    { label: unit === 'HPS' ? 'Average healing parse' : 'Average parse', value: p.avgParse === null ? '–' : String(p.avgParse), cls: parseCss(p.avgParse) },
                    { label: 'Best', value: `${p.best.parse !== null ? Math.round(p.best.parse) : '–'} on ${p.best.boss}`, cls: parseCss(p.best.parse) },
                    { label: unit, value: n0(p.perSecond) },
                    { label: 'Bosses', value: String(p.bosses) },
                    ...(p.itemLevel ? [{ label: 'Item level', value: String(Math.round(p.itemLevel)) }] : []),
                  ]}
                  note={`Click to analyze ${p.best.boss}`}
                />
                <span className="meter-rank">{i + 1}</span>
                <ClassIcon className={p.className} spec={p.specName} size={18} />
                <span className="meter-name">
                  <span className={classCss(p.className)}>{p.name}</span>
                  <span className="muted small">{spaced(p.specName)} · {p.bosses} boss{p.bosses === 1 ? '' : 'es'}{p.deaths ? ` · died ${p.deaths}×` : ''}</span>
                </span>
                <progress className={`bar ${classCss(p.className)}-bar`} max={1} value={p.perSecond / top} aria-hidden="true" />
                <span className="meter-value">{p.perSecond >= 10_000 ? compact(p.perSecond) : n0(p.perSecond)} <span className="muted small">{unit}</span></span>
                <span className={`meter-parse ${parseCss(p.avgParse)}`}>{p.avgParse ?? ''}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="muted small">The number on the right is the average parse across the night{unit === 'HPS' ? ' (healing parse)' : ''}.</p>
    </section>
  );
}

function Kpi({ glyph, label, value, sub }: { glyph: 'check' | 'timer' | 'alert' | 'shield'; label: string; value: string; sub: string }) {
  return (
    <div className="kpi">
      <div className="kpi-head"><TileIcon glyph={glyph} />{label}</div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-sub">{sub}</div>
    </div>
  );
}
