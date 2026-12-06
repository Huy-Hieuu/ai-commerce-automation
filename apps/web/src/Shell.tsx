import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Icon, type IconName } from './icons.tsx';
import { useHealth, useItems } from './queries.ts';

type Theme = 'light' | 'dark';

function initialTheme(): Theme {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const STAGE_TONES = ['script', 'source', 'compliance', 'render', 'caption', 'qc'];

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" className="mark-body" />
      {STAGE_TONES.map((tone, i) => (
        <rect key={tone} x={5 + i * 3.67} y="6" width="3.67" height="14" data-tone={tone} />
      ))}
      <rect x="5" y="22.5" width="22" height="3.5" rx="1" className="mark-play" />
    </svg>
  );
}

interface Destination {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

const GROUPS: { label: string; items: Destination[] }[] = [
  {
    label: 'Produce',
    items: [
      { to: '/', label: 'Board', icon: 'board', end: true },
      { to: '/products', label: 'Products', icon: 'products' },
      { to: '/batches/new', label: 'New batch', icon: 'batch' },
      { to: '/library', label: 'Media library', icon: 'library' },
    ],
  },
  {
    label: 'Ship',
    items: [
      { to: '/review', label: 'Review', icon: 'review' },
      { to: '/publishing', label: 'Publishing', icon: 'publishing' },
    ],
  },
  {
    label: 'Measure',
    items: [
      { to: '/analytics', label: 'Analytics', icon: 'analytics' },
      { to: '/capacity', label: 'Capacity', icon: 'capacity' },
    ],
  },
];

/** The four destinations a phone keeps one tap away; everything else is in the menu. */
const TABS: Destination[] = [
  { to: '/', label: 'Board', icon: 'board', end: true },
  { to: '/review', label: 'Review', icon: 'review' },
  { to: '/products', label: 'Products', icon: 'products' },
  { to: '/analytics', label: 'Analytics', icon: 'analytics' },
];

export function Shell() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const review = useItems({ state: 'review', limit: 500 });
  const health = useHealth();
  const waiting = review.data?.length ?? 0;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  // The menu is a drawer on small screens; any navigation closes it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the path is the trigger, not an input.
  useEffect(() => setMenuOpen(false), [location.pathname]);

  // Only an explicit choice is saved; until then the console follows the system setting.
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    setTheme(next);
  };
  const themeLabel = `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`;
  const count = waiting > 0 ? <span className="count">{waiting}</span> : null;

  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/" className="brand" end>
          <Mark />
          <span>Content engine</span>
        </NavLink>
        <button type="button" className="icon-button" onClick={toggleTheme} aria-label={themeLabel}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </header>

      <aside className="rail" data-open={menuOpen || undefined}>
        <NavLink to="/" className="brand" end>
          <Mark />
          <span>
            Content engine
            <small>Operator console</small>
          </span>
        </NavLink>
        <nav className="nav" aria-label="Main">
          {GROUPS.map((group) => (
            <div key={group.label} className="nav-group">
              <p className="eyebrow">{group.label}</p>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  {item.to === '/review' ? count : null}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="rail-foot">
          <p className="status" data-state={health.isError ? 'down' : health.isSuccess ? 'up' : 'wait'}>
            <i aria-hidden="true" />
            {health.isError ? 'API unreachable' : health.isSuccess ? 'Pipeline online' : 'Connecting'}
          </p>
          <div className="rail-links">
            <a href="/docs" target="_blank" rel="noreferrer">
              <Icon name="docs" size={16} />
              API docs
            </a>
            <button type="button" className="icon-button" onClick={toggleTheme} aria-label={themeLabel}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
          </div>
          <p className="demo-note">Demo data. Sandbox channels never post.</p>
        </div>
      </aside>
      {menuOpen ? (
        <button type="button" className="scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
      ) : null}

      <main className="main">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Quick">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end}>
            <Icon name={tab.icon} size={20} />
            <span>{tab.label}</span>
            {tab.to === '/review' ? count : null}
          </NavLink>
        ))}
        <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <Icon name={menuOpen ? 'close' : 'menu'} size={20} />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
