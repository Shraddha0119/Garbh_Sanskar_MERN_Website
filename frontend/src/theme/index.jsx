import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import './theme.css';

/*
  Central Day/Night (light/dark) theme for the whole website.
  - The choice lives on <html data-theme="light|dark">. Every CSS colour reads from it
    (see scripts/postcss-dark-theme.mjs and ./theme.css), so pages need no theme code.
  - index.html sets data-theme before the page draws, so the wrong theme never flashes.
  - The choice is kept in localStorage 'theme' and on the signed-in account
    (PATCH /api/users/me/theme), like the language.
*/
export const THEMES = ['light', 'dark'];
const STORAGE_KEY = 'theme';
const CHOSEN_KEY = 'themeChosen';
const isTheme = (v) => THEMES.includes(v);

function readStored() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isTheme(saved)) return saved;
    if (localStorage.getItem('heroTheme') === 'night') return 'dark'; // old hero-only switch
  } catch {}
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function hasChosenTheme() {
  try { return localStorage.getItem(CHOSEN_KEY) === '1' || localStorage.getItem('heroTheme') === 'night'; } catch { return false; }
}

function applyTheme(theme) {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  /* Switch every colour at once instead of letting each element fade on its own. */
  root.classList.add('theme-switching');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#1d1519' : '#FAF5ED');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
}

const ThemeContext = createContext({ theme: 'light', isDark: false, setTheme: () => {}, toggleTheme: () => {} });

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStored);
  const setTheme = useCallback((value, { remember = true } = {}) => {
    if (!isTheme(value)) return;
    setThemeState(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
      if (remember) localStorage.setItem(CHOSEN_KEY, '1');
      localStorage.removeItem('heroTheme');
    } catch {}
  }, []);

  useEffect(() => { applyTheme(theme); }, [theme]);

  /* Keep several open tabs in step. */
  useEffect(() => {
    const onStorage = (e) => { if (e.key === STORAGE_KEY && isTheme(e.newValue)) setThemeState(e.newValue); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo(() => ({
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
  }), [theme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/* The one Day/Night switch, shown in every header (website, sign-in pages, mother dashboard, admin panel). */
export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={'hero-theme-toggle' + (isDark ? ' is-night' : '') + (className ? ' ' + className : '')}
      aria-pressed={isDark}
      aria-label={t(isDark ? 'Switch to Day mode' : 'Switch to Night mode')}
      title={t(isDark ? 'Day mode' : 'Night mode')}
      onClick={toggleTheme}
    >
      <span className="hero-theme-day" aria-hidden="true">☀</span>
      <span className="hero-theme-night" aria-hidden="true">☾</span>
    </button>
  );
}
