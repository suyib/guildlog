// A profile's share link (/c/<id>): what others see. Only each character's best parse on each boss
// (75 and up) and their milestones: praise, never averages, deaths or advice. Who can open it is up to its owner
// (private, the guild, or anyone with the link); anyone not signed in gets a read-only page.
import { useEffect, useState } from 'react';
import type { SharedProfile } from '../../server/types';
import { loadMe, loadSharedProfile, setPublicView } from '../api';
import { ClassIcon, EmptyNote, GameIcon, classCss, parseCss } from './icons';

const spaced = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
const LABEL = { private: 'Private', guild: 'Guild', public: 'Anyone with the link' } as const;

export default function SharedProfilePage({ id }: { id: string }) {
  const [data, setData] = useState<SharedProfile | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    setError(null);
    loadMe().then((me) => {
      setPublicView(!me.signedIn);
      setSignedIn(me.signedIn);
      return loadSharedProfile(id).then(setData);
    }).catch((e) => setError((e as Error).message));
  }, [id]);

  if (error) {
    return (
      <section className="panel shared-note">
        <div><strong>Profile</strong><p className="muted small">{error}</p></div>
        {!signedIn && <a className="button" href={`/api/login?discord=1&next=${encodeURIComponent(`/c/${id}`)}`}>Sign in with Discord</a>}
      </section>
    );
  }
  if (!data) return <section className="panel home-loading" aria-busy="true"><span className="spinner" aria-hidden="true" /><span className="muted">Reading the profile&hellip;</span></section>;

  return (
    <>
      {data.own && (
        <section className="panel shared-note">
          <div>
            <strong>This is what others see</strong>
            <p className="muted small">Your profile is set to <strong>{LABEL[data.visibility]}</strong>. Only your best parses show here.</p>
          </div>
          <a className="button ghost" href="/#/me?tab=settings">Change who can see it</a>
        </section>
      )}
      {!signedIn && (
        <section className="panel shared-note">
          <div><strong>Shared profile</strong><p className="muted small">You&rsquo;re viewing this as a guest. Guild members can sign in for everything else on Guild Logs.</p></div>
          <a className="button" href={`/api/login?discord=1&next=${encodeURIComponent(`/c/${id}`)}`}>Sign in with Discord</a>
        </section>
      )}
      {data.characters.length === 0 && <section className="panel"><EmptyNote icon="inv_misc_groupneedmore">No characters to show yet.</EmptyNote></section>}
      {data.characters.map((c) => (
        <section key={c.name} className="panel">
          <header className="char-head">
            {c.className && <ClassIcon className={c.className} spec={c.specName} size={44} />}
            <div>
              <h2 className={c.className ? classCss(c.className) : ''}>{c.name}</h2>
              <div className="muted small">{[c.specName || c.className ? `${spaced(c.specName)} ${c.className}`.trim() : null, c.itemLevel ? `item level ${c.itemLevel}` : null].filter(Boolean).join(' · ')}</div>
            </div>
          </header>
          {c.bests.length ? (
            <div className="scroll">
              <table className="grid">
                <thead><tr><th>Boss</th><th className="r">Best parse</th><th>When</th></tr></thead>
                <tbody>
                  {c.bests.map((b) => (
                    <tr key={b.encounterId}>
                      <td>{b.name}</td>
                      <td className={`r strong ${parseCss(b.parse)}`}>{b.parse}</td>
                      <td className="muted">{new Date(b.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted small">No parses of 75 or more yet.</p>}
          {c.milestones.length > 0 && (
            <div className="milestones">
              {c.milestones.map((m) => (
                <div key={m.key} className="ach">
                  <span className="ach-badge"><GameIcon file={m.icon} size={40} /></span>
                  <div className="ach-text"><div className="ach-name">{m.title}</div><div className="ach-sub">{m.sub}</div></div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </>
  );
}
