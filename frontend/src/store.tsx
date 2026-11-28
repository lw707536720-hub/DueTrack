import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { storedLang, storedTheme, t, type Lang, type Theme } from './i18n';

export type Toast = {
  id: number;
  message: string;
  kind: 'ok' | 'error';
  actionLabel?: string;
  action?: () => void;
};

type AppState = {
  lang: Lang;
  theme: Theme;
  setLang: (value: Lang) => void;
  setTheme: (value: Theme) => void;
  tr: (key: string, vars?: Record<string, string | number | undefined>) => string;
  toast: (message: string, kind?: 'ok' | 'error', action?: { label: string; run: () => void }) => void;
  toasts: Toast[];
};

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(storedLang());
  const [theme, setTheme] = useState<Theme>(storedTheme());
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    localStorage.setItem('dt.lang', lang);
    localStorage.setItem('dt.theme', theme);
  }, [lang, theme]);

  const toast = useCallback((message: string, kind: 'ok' | 'error' = 'ok',
                             action?: { label: string; run: () => void }) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, {
      id, message, kind, actionLabel: action?.label, action: action?.run
    }]);
    // Destructive confirmations stay longer so the undo stays reachable.
    window.setTimeout(() => setToasts((current) => current.filter((entry) => entry.id !== id)),
      action ? 7000 : 3800);
  }, []);

  const tr = useCallback((key: string, vars?: Record<string, string | number | undefined>) =>
    t(lang, key, vars), [lang]);

  const value = useMemo<AppState>(() => ({ lang, theme, setLang, setTheme, tr, toast, toasts }),
    [lang, theme, tr, toast, toasts]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const value = useContext(AppContext);
  if (!value) {
    throw new Error('AppProvider is missing');
  }
  return value;
}
