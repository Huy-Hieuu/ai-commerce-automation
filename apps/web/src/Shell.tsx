import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useItems } from './queries.ts';

type Theme = 'light' | 'dark';

function initialTheme(): Theme {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 40" aria-hidden="true">
      <rect x="0" y="0" width="32" height="40" rx="7" />
      {['script', 'source', 'compliance', 'render', 'caption', 'qc'].map((tone, i) => (
        <rect key={tone} x={4 + i * 4} y="4" width="4" height="23" data-tone={tone} />
      ))}
      <rect x="4" y="30" width="24" height="6" rx="1.5" className="mark-play" />
    </svg>
  );
}

export function Shell() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const review = useItems({ state: 'review', limit: 500 });
  const waiting = review.data?.length ?? 0;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  // Only an explicit choice is saved; until then the console follows the system setting.
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    setTheme(next);
  };

  return (
    <div className="shell">
      <aside className="rail">
        <NavLink to="/" className="brand" end>
          <Mark />
          <span>
            Content
            <br />
            engine
          </span>
        </NavLink>
        <nav className="nav" aria-label="Main">
          <NavLink to="/" end>
            Board
          </NavLink>
          <NavLink to="/review">
            Review
            {waiting > 0 ? <span className="count">{waiting}</span> : null}
          </NavLink>
          <NavLink to="/products">Products</NavLink>
          <NavLink to="/batches/new">New batch</NavLink>
          <NavLink to="/library">Media library</NavLink>
          <NavLink to="/publishing">Publishing</NavLink>
          <NavLink to="/analytics">Analytics</NavLink>
          <NavLink to="/capacity">Capacity</NavLink>
        </nav>
        <div className="rail-foot">
          <a href="/docs" target="_blank" rel="noreferrer">
            API docs
          </a>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
          <p className="demo-note">Demo data. Sandbox channels never post.</p>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
