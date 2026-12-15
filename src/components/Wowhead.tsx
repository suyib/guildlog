// Links to Wowhead's WoW Forever database. Hovering one shows Wowhead's own tooltip: their tooltip
// script (loaded in index.html from wow.zamimg.com) fetches it in the visitor's browser, so nothing
// is copied or stored here. Clicking opens the page on Wowhead in a new tab. GAME CONTENT (Forever)
import type { ReactNode } from 'react';

const WOWHEAD = 'https://www.wowhead.com/forever';

/** An item or spell name that shows its Wowhead tooltip on hover. Plain text when there's no ID. */
export default function Wowhead({ type, id, children, className = '' }: { type: 'item' | 'spell'; id: number | null | undefined; children: ReactNode; className?: string }) {
  if (!id || id <= 0) return <span className={className}>{children}</span>;
  return (
    <a className={`wh-link ${className}`.trim()} href={`${WOWHEAD}/${type}=${id}`} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
