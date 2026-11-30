import { useEffect, useState } from 'react';
import AdminPage from './components/AdminPage';
import AnalyzePage from './components/AnalyzePage';
import ChangelogPage from './components/ChangelogPage';
import Footer from './components/Footer';
import GuildPage from './components/GuildPage';
import PerformancePage from './components/PerformancePage';
import YourRaidPage from './components/YourRaidPage';
import HistoryPage from './components/HistoryPage';
import LegalPage from './components/LegalPage';
import ProfilePage from './components/ProfilePage';
import RaidsPage from './components/RaidsPage';
import RankingsPage from './components/RankingsPage';
import SavedPage from './components/SavedPage';
import SharedProfilePage from './components/SharedProfilePage';
import Sidebar from './components/Sidebar';
import { NavProvider } from './nav';

type Page = { page: 'analyze' } | { page: 'guild' } | { page: 'performance' } | { page: 'myraid' } | { page: 'history' } | { page: 'raids' } | { page: 'rankings' } | { page: 'admin' } | { page: 'me' } | { page: 'changelog' } | { page: 'saved'; id: string } | { page: 'shared'; id: string };
/** A page and the address it came from: a page opens afresh when Back or Forward changes it. */
type Route = Page & { key: string };

// Shareable analyses live at /a/<id>; the rest of the app uses hash routes (#/, #/raids and #/history).
function parseRoute(): Route {
  return { ...pageOf(), key: window.location.pathname + window.location.search + window.location.hash };
}

function pageOf(): Page {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h === 'history') return { page: 'history' };
  if (h === 'guild') return { page: 'guild' };
  if (h === 'performance' || h.startsWith('performance?')) return { page: 'performance' };
  if (h.startsWith('me/raid')) return { page: 'myraid' };
  if (h === 'raids' || h.startsWith('raids?')) return { page: 'raids' };
  if (h === 'rankings' || h.startsWith('rankings?')) return { page: 'rankings' };
  if (h === 'admin') return { page: 'admin' };
  if (h === 'me' || h.startsWith('me?')) return { page: 'me' };
  if (h === 'changelog') return { page: 'changelog' };
  if (h.startsWith('a/')) return { page: 'saved', id: h.slice(2) }; // older #/a/<id> links
  const m = window.location.pathname.match(/^\/a\/([0-9a-f-]{36})\/?$/i);
  if (m && !h) return { page: 'saved', id: m[1] };
  const c = window.location.pathname.match(/^\/c\/([0-9a-f-]{36})\/?$/i);
  if (c) return { page: 'shared', id: c[1] };
  return { page: 'analyze' };
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseRoute);
  useEffect(() => {
    const onChange = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);

  // Terms and Privacy are public pages with their own simple layout
  const legal = window.location.pathname.replace(/\/$/, '');
  if (legal === '/terms' || legal === '/privacy') return <LegalPage doc={legal === '/terms' ? 'terms' : 'privacy'} />;

  return (
    <NavProvider>
      <div className="app">
        <Sidebar page={route.page} />
        <main className="content">
          {route.page === 'analyze' && <AnalyzePage key={route.key} />}
          {route.page === 'guild' && <GuildPage />}
          {route.page === 'performance' && <PerformancePage key={route.key.replace(/&character=[^&]*/, '')} />}
          {route.page === 'myraid' && <YourRaidPage key={route.key.replace(/&(character|tab)=[^&]*/g, '')} />}
          {route.page === 'raids' && <RaidsPage key={route.key} />}
          {route.page === 'rankings' && <RankingsPage key={route.key} />}
          {route.page === 'admin' && <AdminPage />}
          {route.page === 'me' && <ProfilePage key={route.key} />}
          {route.page === 'history' && <HistoryPage />}
          {route.page === 'changelog' && <ChangelogPage />}
          {route.page === 'saved' && <SavedPage key={route.key} id={route.id} />}
          {route.page === 'shared' && <SharedProfilePage key={route.id} id={route.id} />}
          <Footer />
        </main>
      </div>
    </NavProvider>
  );
}
