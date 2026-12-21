import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translate } from '../translations';
import './i18n.css';

/*
  Central language system for the whole website.
  - Every page reads the current language and the t() helper from useI18n().
  - UI text lives in one dictionary (src/translations.js + src/i18n/messages/*), keyed by the English text.
  - Admin-managed content (courses, lessons, activities) is shown in the chosen language with localized().
  - The choice is kept in localStorage, so it survives refresh, logout and login, and it is also saved
    on the signed-in user's account so it follows her to another device.
*/
export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', short: 'EN', locale: 'en-IN' },
  { code: 'hi', label: 'Hindi', native: 'हिंदी', short: 'हि', locale: 'hi-IN' },
  { code: 'mr', label: 'Marathi', native: 'मराठी', short: 'म', locale: 'mr-IN' },
];
export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);
export const isLanguage = (code) => LANGUAGE_CODES.includes(code);
const STORAGE_KEY = 'language';
const CHOSEN_KEY = 'languageChosen';

function readStored() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isLanguage(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}
/* True once the visitor has picked a language herself on this browser. */
export function hasChosenLanguage() {
  try { return localStorage.getItem(CHOSEN_KEY) === '1'; } catch { return false; }
}

/* Replaces {name} placeholders, e.g. t('Week {n}', { n: 4 }). */
function fill(text, vars) {
  if (!vars || typeof text !== 'string') return text;
  return text.replace(/\{(\w+)\}/g, (match, key) => (vars[key] === undefined || vars[key] === null ? match : String(vars[key])));
}

/*
  Messages built by the server with a value inside (a week number, a name, an admin's note).
  The fixed part is translated; names, order numbers and notes written by the centre stay as written.
*/
const withNote = (key) => (m, t) => t(key) + (m[1] ? ' ' + m[1] : '');
const PATTERNS = [
  [/^Week (\d+)$/, (m, t) => t('Week {n}', { n: m[1] })],
  [/^Course Week (\d+) is now available\.$/, (m, t) => t('Course Week {n} is now available.', { n: m[1] })],
  [/^(\d+) daily learning activities are available today\.$/, (m, t) => t('{n} daily learning activities are available today.', { n: m[1] })],
  [/^New UPI QR payment awaiting approval: (.*)$/s, (m, t) => t('New UPI QR payment awaiting approval:') + ' ' + m[1]],
  [/^New paid course purchase awaiting approval: (.*)$/s, (m, t) => t('New paid course purchase awaiting approval:') + ' ' + m[1]],
  [/^Your 9-month Garbh Sanskar course is approved and active\.(?: (.*))?$/s, withNote('Your 9-month Garbh Sanskar course is approved and active.')],
  [/^Your course purchase request was rejected\.(?: (.*))?$/s, withNote('Your course purchase request was rejected.')],
  [/^Your course request was approved\.(?: (.*))?$/s, withNote('Your course request was approved.')],
  [/^Your course request was rejected\.(?: (.*))?$/s, withNote('Your course request was rejected.')],
  [/^New product order awaiting payment check: (.*)$/s, (m, t) => t('New product order awaiting payment check:') + ' ' + m[1]],
  [/^Your product order is confirmed\.(?: (.*))?$/s, withNote('Your product order is confirmed.')],
  [/^Your product order has been shipped\.(?: (.*))?$/s, withNote('Your product order has been shipped.')],
  [/^Your product order has been delivered\.(?: (.*))?$/s, withNote('Your product order has been delivered.')],
  [/^Your product order could not be confirmed\.(?: (.*))?$/s, withNote('Your product order could not be confirmed.')],
  [/^Your product order was cancelled\.(?: (.*))?$/s, withNote('Your product order was cancelled.')],
  [/^Plan a Month (\d+), Week (\d+) (.+) activity using reviewed content from the centre\.$/s, (m, t) => t('Plan a Month {month}, Week {week} {category} activity using reviewed content from the centre.', { month: m[1], week: m[2], category: t(m[3]) })],
];

export function translateText(text, lang, vars) {
  if (typeof text !== 'string' || !text) return text;
  const direct = translate(text, lang);
  if (direct !== text || lang === 'en') return fill(direct, vars);
  const t = (s, v) => fill(translate(s, lang), v);
  for (const [pattern, render] of PATTERNS) {
    const match = text.match(pattern);
    if (match) return fill(render(match, t), vars);
  }
  return fill(text, vars);
}

/*
  Admin-managed content stores its Hindi and Marathi versions in `translations`:
  { hi: { title, description, ... }, mr: { ... } }. The English fields stay as they are.
  When a translation is missing the original text is shown, so nothing ever disappears.
*/
export function localized(item, field, lang) {
  if (!item) return '';
  const base = item[field];
  if (lang === 'en' || !item.translations) return base;
  const value = item.translations?.[lang]?.[field];
  if (Array.isArray(base)) return Array.isArray(value) && value.some((v) => String(v || '').trim()) ? value : base;
  return typeof value === 'string' && value.trim() ? value : base;
}

const I18nContext = createContext({
  lang: 'en',
  locale: 'en-IN',
  setLang: () => {},
  t: (text, vars) => fill(text, vars),
  tc: (item, field) => item?.[field],
  formatDate: (date, options) => new Date(date).toLocaleDateString('en-IN', options),
});

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readStored);
  const setLang = useCallback((code, { remember = true } = {}) => {
    if (!isLanguage(code)) return;
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
      if (remember) localStorage.setItem(CHOSEN_KEY, '1');
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }, [lang]);

  /* Keep several open tabs in step. */
  useEffect(() => {
    const onStorage = (e) => { if (e.key === STORAGE_KEY && isLanguage(e.newValue)) setLangState(e.newValue); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo(() => {
    const locale = LANGUAGES.find((l) => l.code === lang)?.locale || 'en-IN';
    return {
      lang,
      locale,
      setLang,
      t: (text, vars) => translateText(text, lang, vars),
      tc: (item, field) => localized(item, field, lang),
      formatDate: (date, options) => {
        const d = date instanceof Date ? date : new Date(date);
        if (Number.isNaN(d.getTime())) return '';
        /* Keep Latin digits so dates read the same as the rest of the numbers on the site. */
        return d.toLocaleDateString(locale + '-u-nu-latn', options);
      },
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);

/* One selector used in every header (website, sign-in pages, mother dashboard and admin panel). */
export function LanguageSelect({ className = '', compact = false, mini = false }) {
  const { lang, setLang, t } = useI18n();
  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
  return (
    <label className={'language-select' + (compact ? ' is-compact' : '') + (mini ? ' is-mini' : '') + (className ? ' ' + className : '')} title={t('Choose language')}>
      <span className="language-select-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" focusable="false"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.9 6h-3a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8ZM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4ZM4.3 14a8.2 8.2 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4H4.3Zm.8 2h3a15.7 15.7 0 0 0 1.4 3.6A8 8 0 0 1 5.1 16Zm3-8h-3a8 8 0 0 1 4.4-3.6C8.9 5.5 8.4 6.7 8.1 8ZM12 20c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4Zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4Zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h3a8 8 0 0 1-4.4 3.6Zm1.7-5.6a16.5 16.5 0 0 0 0-4h3.4a8.2 8.2 0 0 1 0 4h-3.4Z"/></svg>
      </span>
      {mini && <span className="language-select-current" aria-hidden="true">{current.short}</span>}
      <select aria-label={t('Language') + ': ' + current.native} value={lang} onChange={(e) => setLang(e.target.value)}>
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>{compact ? l.short + ' · ' + l.native : l.native}</option>
        ))}
      </select>
    </label>
  );
}
