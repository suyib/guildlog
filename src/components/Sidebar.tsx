// Left-hand menu: your character card, app pages, then the sections of the analysis on screen.
import { useEffect, useState } from 'react';
import { type Me, RANK_LABEL, canLookup, loadCard, loadMe, loadPortrait, nightSeen, reloadCard, saveProfileSettings } from '../api';
import { sectionsFor, useNav } from '../nav';
import type { SideCard } from '../../server/types';
import Glyph from './Glyph';
import { ClassIcon, classCss, parseCss } from './icons';
import { ShareButton } from './ResultView';

type Page = 'analyze' | 'guild' | 'performance' | 'myraid' | 'raids' | 'rankings' | 'history' | 'admin' | 'me' | 'changelog' | 'saved' | 'shared';

const spaced = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
const profileLink = (c: NonNullable<SideCard['character']>) => `/#/me?character=${encodeURIComponent(c.name)}`;
const nightLink = (card: SideCard) =>
  card.latestNight && card.character
    ? `/#/me/raid?host=${encodeURIComponent(card.latestNight.host)}&raid=${encodeURIComponent(card.latestNight.code)}&character=${encodeURIComponent(card.character.name)}`
    : null;

/** The character's portrait from the game (as on their profile), or their class icon until it loads. */
function Portrait({ card, size }: { card: SideCard; size: number }) {
  const c = card.character!;
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!card.latestNight || !c.realm) return;
    let live = true;
    loadPortrait({ host: card.latestNight.host, reportCode: card.latestNight.code, name: c.name, server: c.realm }).then((u) => live && setUrl(u));
    return () => { live = false; };
  }, [c.name, c.realm, card.latestNight?.code]);
  return url ? <img className="icon" src={url} width={size} height={size} alt="" /> : <ClassIcon className={c.className ?? ''} spec={c.specName} size={size} />;
}

/** Your main character as a card that plainly opens your profile, with a switcher for anyone with more than one. */
function CharacterCard({ card, on, onSwitch }: { card: SideCard; on: boolean; onSwitch: (name: string) => void }) {
  const c = card.character!;
  const [saving, setSaving] = useState(false);
  return (
    <div className={`side-char side-menu${on ? ' on' : ''}`}>
      <a href={profileLink(c)} className="side-char-top" aria-label={`View your profile: ${c.name}`}>
        <span className={`side-char-portrait ${c.className ? classCss(c.className) + '-border' : ''}`}>
          <Portrait card={card} size={40} />
        </span>
        <span className="side-char-who">
          <strong className={c.className ? classCss(c.className) : ''}>{c.name}</strong>
          <span className="muted small">{[c.specName ? spaced(c.specName) : null, c.className].filter(Boolean).join(' ')}{c.itemLevel ? ` · ${Math.round(c.itemLevel)}` : ''}</span>
        </span>
      </a>
      {/* Picking one here makes it your main character: the card and your profile open on it */}
      {card.characters.length > 1 && (
        <select
          className="side-char-pick"
          value={card.characters.find((n) => n.toLowerCase() === c.name.toLowerCase()) ?? c.name}
          disabled={saving}
          aria-label="Character to show"
          title="Your main character: the menu and your profile open on it"
          onChange={(e) => {
            setSaving(true);
            const name = e.target.value;
            saveProfileSettings({ mainCharacter: name }).then(() => onSwitch(name)).catch(() => setSaving(false));
          }}
        >
          {card.characters.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      )}
      {card.of > 0 && (
        <a href={profileLink(c)} className="side-char-chips" tabIndex={-1}>
          <span className="side-char-chip">Avg parse<strong className={parseCss(card.parse)}>{card.parse ?? '–'}</strong></span>
          <span className="side-char-chip">Raids<strong>{card.attended} of {card.of}</strong></span>
        </a>
      )}
      <a href={profileLink(c)} className="side-char-cta">View your profile<Glyph name="chevron" size={14} /></a>
    </div>
  );
}

/** Nothing claimed yet, or waiting for an officer: what to do to get a profile. */
function ClaimCard({ pending }: { pending: boolean }) {
  return (
    <div className="side-claim side-menu">
      <strong>{pending ? 'Claim waiting for an officer' : 'Get your own profile'}</strong>
      {pending ? (
        <p>Once an officer approves it, your raids, progress and goals show here. The bot will DM you.</p>
      ) : (
        <p>Claim your character in Discord with <code>/claim first_name last_name</code>. Once an officer approves it, your raids, progress and goals show here.</p>
      )}
      <a href="/#/me" className="button ghost">{pending ? 'See your claims' : 'How it works'}</a>
    </div>
  );
}

export default function Sidebar({ page }: { page: Page }) {
  const { result, section, setSection, view } = useNav();
  const [me, setMe] = useState<Me | null>(null);
  const [card, setCard] = useState<SideCard | null>(null);
  useEffect(() => {
    loadMe().then(setMe);
    loadCard().then(setCard);
  }, []);
  // Phones: the pages, account and links fold into a menu button
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener('hashchange', close);
    window.addEventListener('popstate', close);
    return () => {
      window.removeEventListener('hashchange', close);
      window.removeEventListener('popstate', close);
    };
  }, []);
  const sections = sectionsFor(page === 'history' || page === 'changelog' || page === 'raids' || page === 'rankings' || page === 'admin' || page === 'me' || page === 'shared' ? null : result, view);
  // Discord sign-ins get the character card; the guild password has no profile
  const discord = me?.signedIn && me.kind === 'discord';
  const ready = discord && card?.state === 'ready' && card.character ? card : null;
  const night = ready ? nightLink(ready) : null;
  const newNight = !!ready?.latestNight && !nightSeen(ready.latestNight.code);

  return (
    <aside className={`sidebar${open ? ' menu-open' : ''}`}>
      <a href="/" className="brand">
        <img className="logo" src="/logo.png" width={36} height={36} alt="" />
        <span className="brand-name">Guild <span>Logs</span></span>
      </a>
      {/* Phones: your character's portrait in the top bar opens your profile */}
      {ready && (
        <a href={profileLink(ready.character!)} className={`side-portrait-button ${ready.character!.className ? classCss(ready.character!.className) + '-border' : ''}`} aria-label="Your profile">
          <Portrait card={ready} size={28} />
        </a>
      )}
      <button type="button" className="ghost icon-only menu-toggle" aria-expanded={open} aria-controls="side-menu" aria-label={open ? 'Close menu' : 'Menu'} onClick={() => setOpen((o) => !o)}>
        <Glyph name={open ? 'close' : 'menu'} size={20} />
      </button>

      {ready && <CharacterCard key={ready.character!.name} card={ready} on={page === 'me'} onSwitch={() => reloadCard().then(setCard)} />}
      {discord && card && card.state !== 'ready' && <ClaimCard pending={card.state === 'pending'} />}

      {/* Guests (a shared link, not signed in) only see the analysis they were sent */}
      {me?.signedIn && (
        <nav className="side-nav side-menu" id="side-menu" aria-label="Pages" onClick={() => setOpen(false)}>
          {/* Your shortcuts, then grouped by what you're doing: fights, raids, looking after the guild */}
          {ready && (night || ready.openGoals > 0) && (
            <>
              <div className="side-label">You</div>
              {night && (
                <a href={night} className={page === 'myraid' ? 'on' : ''}>
                  <Glyph name="calendar" />Latest night{newNight && <span className="side-badge">new</span>}
                </a>
              )}
              <a href={`${profileLink(ready.character!)}&tab=progress`}>
                <Glyph name="target" />Your goals{ready.openGoals > 0 && <span className="side-badge">{ready.openGoals}</span>}
              </a>
            </>
          )}
          <div className="side-label">Fights</div>
          <a href="/" className={page === 'analyze' || page === 'saved' ? 'on' : ''}><Glyph name="compass" />Analyze a log</a>
          <a href="/#/history" className={page === 'history' ? 'on' : ''}><Glyph name="clock" />Saved analyses</a>
          <div className="side-label">Raids</div>
          <a href="/#/raids" className={page === 'raids' || (page === 'myraid' && !ready) ? 'on' : ''}><Glyph name="calendar" />Past raids</a>
          <a href="/#/rankings" className={page === 'rankings' ? 'on' : ''}><Glyph name="bars" />Rankings</a>
          <div className="side-label">Guild</div>
          <a href="/#/guild" className={page === 'guild' ? 'on' : ''}><Glyph name="users" />Roster &amp; attendance</a>
          {canLookup(me?.rank) && <a href="/#/performance" className={page === 'performance' ? 'on' : ''}><Glyph name="pulse" />Performance</a>}
          {me?.officer && <a href="/#/admin" className={page === 'admin' ? 'on' : ''}><Glyph name="shield" />Admin</a>}
        </nav>
      )}

      {sections.length > 0 && (
        <nav className="side-nav" aria-label="This analysis">
          <div className="side-label">{result?.player.fightId === 0 ? 'This night' : 'This fight'}</div>
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              className={section === s.id ? 'on' : ''}
              aria-current={section === s.id ? 'page' : undefined}
              onClick={() => {
                setSection(s.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <Glyph name={s.glyph} />
              {s.label}
            </button>
          ))}
        </nav>
      )}

      {/* A whole night isn't saved as an analysis, so it has no share link of its own */}
      {sections.length > 0 && result && result.player.fightId !== 0 && (
        <div className="side-card">
          <strong>Share this fight</strong>
          {result.id ? (
            <>
              <p>Send the link to your guild. It keeps working after Warcraft Logs archives the report.</p>
              <ShareButton path={`/a/${result.id}`} />
            </>
          ) : (
            <p>This analysis wasn&rsquo;t saved, so there&rsquo;s no link yet. Check the database settings in Vercel.</p>
          )}
        </div>
      )}

      {me && !me.signedIn && (
        <div className="side-card">
          <strong>Guild member?</strong>
          <p>Sign in with Discord to analyze your own fights.</p>
          <a className="button" href={`/api/login?discord=1&next=${encodeURIComponent(window.location.pathname)}`}>Sign in with Discord</a>
        </div>
      )}

      {/* The account: who's signed in, and signing out (the character card above is the way to the profile) */}
      {me?.signedIn && (
        <div className="side-user side-menu">
          {me.kind === 'discord' ? (
            <a href="/#/me" className="side-user-link" title="Your profile and characters">
              {me.avatar ? <img src={me.avatar} width={28} height={28} alt="" /> : <span className="side-user-blank" aria-hidden="true"><Glyph name="users" size={16} /></span>}
              <span className="side-user-name">
                {me.name ?? 'Guild member'}
                <span className="muted small">{me.rank ? RANK_LABEL[me.rank] : 'Member'}</span>
              </span>
            </a>
          ) : (
            <span className="side-user-link">
              <span className="side-user-blank" aria-hidden="true"><Glyph name="users" size={16} /></span>
              <span className="side-user-name">Guild member<span className="muted small">Guild password</span></span>
            </span>
          )}
          <a href="/api/login?logout=1" className="side-user-out">Sign out</a>
        </div>
      )}

      {__SUPPORT_URL__ && (
        <a href={__SUPPORT_URL__} target="_blank" rel="noreferrer" className="support-link side-menu">
          <Glyph name="coffee" size={16} />Buy me a coffee
        </a>
      )}

      <div className="side-version side-menu">
        v{__APP_VERSION__} <a href="/#/changelog" className="changelog-link">Changelog</a>
      </div>
    </aside>
  );
}
