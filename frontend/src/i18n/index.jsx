import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './en';
import vi from './vi';

export const DICTIONARIES = { en, vi };
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'vi', label: 'Tiếng Việt' },
];
const STORAGE_KEY = 'lexi_lang';

export function detectLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && DICTIONARIES[saved]) return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'en';
  return nav.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

/** Look up ``key`` and fill ``{name}`` placeholders. ``{count}`` picks ``key_one`` when 1. */
export function translate(lang, key, vars) {
  const dict = DICTIONARIES[lang] || en;
  let template;
  if (vars && vars.count === 1) {
    // Only the active language decides whether it has a singular form
    // (Vietnamese doesn't), so no English `_one` fallback here.
    template = key in dict ? dict[`${key}_one`] : en[`${key}_one`];
  }
  template = template ?? dict[key] ?? en[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    vars[name] !== undefined ? String(vars[name]) : match
  );
}

const I18nContext = createContext(null);

export const I18nProvider = ({ children, initialLanguage }) => {
  const [lang, setLang] = useState(() => initialLanguage || detectLanguage());

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within an I18nProvider');
  return ctx;
}
