// Achievement banners, styled after the game's achievement pop-up: a badge, the name in gold and
// the points. Praise only.
import { useState } from 'react';
import type { Achievement } from '../achievements';
import { BossIcon, GameIcon } from './icons';

export default function Achievements({ list, title = 'Achievements', max = 4 }: { list: Achievement[]; title?: string; max?: number }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, max);
  return (
    <section className="achievements" aria-label={title}>
      {shown.map((a) => {
        const body = (
          <>
            <span className="ach-badge">{a.bossId ? <BossIcon id={a.bossId} size="big" /> : <GameIcon file={a.icon ?? 'achievement_general'} size={52} />}</span>
            <span className="ach-text">
              <span className="ach-kind">{a.kind} achievement</span>
              <span className="ach-name">{a.name}</span>
              <span className="ach-sub">{a.sub}</span>
            </span>
            <span className="ach-points" title={`${a.points} points`}>{a.points}</span>
          </>
        );
        // Linked ones open where it happened: the kill, the night, or the roster
        return a.href
          ? <a key={a.key} href={a.href} className="ach ach-link" title="Open where it happened">{body}</a>
          : <div key={a.key} className="ach">{body}</div>;
      })}
      {list.length > max && <button type="button" className="link-button small" onClick={() => setAll((x) => !x)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>}
    </section>
  );
}
