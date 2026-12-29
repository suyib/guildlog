// A character's name in their class color. It links to their profile when there's one you can
// open: your own characters, and anyone who shares their profile with the guild or publicly.
import { useEffect, useState } from 'react';
import { loadCard } from '../api';
import { classCss } from './icons';

let links: Record<string, string> | null = null;

function useProfileLinks() {
  const [map, setMap] = useState(links);
  useEffect(() => {
    if (links) return;
    let live = true;
    loadCard().then((c) => {
      links = c?.links ?? {};
      if (live) setMap(links);
    });
    return () => { live = false; };
  }, []);
  return map;
}

export default function ProfileName({ name, className }: { name: string; className: string }) {
  const href = useProfileLinks()?.[name.toLowerCase()];
  if (!href) return <span className={classCss(className)}>{name}</span>;
  return (
    <a href={href} className={`profile-link ${classCss(className)}`} title={`Open ${name}'s profile`} onClick={(e) => e.stopPropagation()}>
      {name}
    </a>
  );
}
