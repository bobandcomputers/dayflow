'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { demoPlanner } from '@/lib/demo';
import { localDay, elapsed, newId, type Planner, type Trade, type Goal, type Session } from '@/lib/planner';
import * as storage from '@/lib/storage';
import type { Account } from '@/lib/storage';

export type Page = 'today' | 'calendar' | 'focus' | 'trades' | 'profile';
export type Dialog =
  | { kind: 'goal'; date: string; goal?: Goal }
  | { kind: 'trade'; date: string; trade?: Trade }
  | { kind: 'session'; date: string; session?: Session }
  | { kind: 'note'; date: string }
  | { kind: 'auth'; initial: storage.AuthForm['action'] }
  | { kind: 'recovery'; code: string }
  | { kind: 'confirm'; title: string; text: string; label: string; onConfirm: () => void };
type Edit = (draft: Planner) => void;
type AppState = {
  data: Planner; email: string; today: string; selected: string; page: Page;
  go: (page: Page, day?: string) => void; select: (day: string) => void;
  edit: (fn: Edit, message?: string) => void; dialog: Dialog | null; open: (dialog: Dialog | null) => void;
  notify: (message: string) => void; signIn: (account: Account) => void; signOut: () => Promise<void>;
};
const Context = createContext<AppState | null>(null);
export const useApp = () => useContext(Context)!;

function currentPage(): Page {
  const hash = location.hash.slice(1);
  return ['calendar', 'focus', 'trades', 'profile'].includes(hash) ? hash as Page : 'today';
}
function getDemo(): Account {
  const cached = localStorage.getItem(storage.demoKey);
  const data = cached ? JSON.parse(cached) : demoPlanner();
  if (!cached) localStorage.setItem(storage.demoKey, JSON.stringify(data));
  return { id: 'demo', data, revision: 0, email: '' };
}

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const accountRef = useRef<Account | null>(null);
  const [dialog, open] = useState<Dialog | null>(null);
  const [page, setPage] = useState<Page>('today');
  const [today, setToday] = useState('');
  const [selected, select] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const dirty = useRef(false);
  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  }, []);
  const go = useCallback((target: Page, day?: string) => {
    if (day) select(day);
    if (currentPage() !== target) location.hash = target;
    setPage(target);
    window.scrollTo(0, 0);
  }, []);
  const accept = useCallback((value: Account) => {
    const { recoveryCode, ...next } = value;
    const day = localDay(value.data.settings.zone);
    setToday(day);
    if (accountRef.current?.id !== next.id) {
      select(day);
      open(recoveryCode ? { kind: 'recovery', code: recoveryCode } : null);
    }
    accountRef.current = next;
    setAccount(next);
    setError('');
  }, []);

  // Serialize writes and coalesce rapid changes. The server checks revision and account identity.
  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      while (dirty.current && accountRef.current) {
        const { id, revision, data } = accountRef.current;
        dirty.current = false;
        if (id === 'demo') localStorage.setItem(storage.demoKey, JSON.stringify(data));
        else {
          await storage.save(id, revision, data);
          if (accountRef.current?.id !== id) break;
          accountRef.current = { ...accountRef.current, revision: revision + 1 };
        }
      }
      setError('');
    } catch (e) {
      dirty.current = true;
      if (e instanceof storage.Conflict) {
        try {
          const fresh = await storage.load();
          if (fresh) {
            dirty.current = false;
            accept(fresh);
            notify('Updated on another device. Please reapply your last change.');
            return;
          }
        } catch { /* Retain the unsaved snapshot for retry. */ }
      }
      setError(`Changes not saved. ${e instanceof Error ? e.message : 'Check your connection.'}`);
    } finally { saving.current = false; }
  }, [accept, notify]);

  const edit = useCallback((fn: Edit, message?: string) => {
    if (!accountRef.current) return;
    const draft = structuredClone(accountRef.current.data);
    fn(draft);
    const next = { ...accountRef.current, data: draft };
    accountRef.current = next;
    setAccount(next);
    dirty.current = true;
    void flush();
    if (message) notify(message);
  }, [flush, notify]);

  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      if ((document.hidden && accountRef.current) || saving.current || dirty.current) return;
      const previous = accountRef.current;
      try {
        const next = await storage.load();
        if (stopped || previous !== accountRef.current) return;
        if (!previous || previous.id !== (next?.id || 'demo') || (next && previous.revision !== next.revision)) {
          accept(next || getDemo());
        }
        if (!previous && next && new URLSearchParams(location.search).has('recover')) open({ kind: 'auth', initial: 'newPassword' });
      } catch (err) {
        if (!previous && !stopped) setError(err instanceof Error ? err.message : 'Could not open your planner.');
      }
    };
    const onHash = () => setPage(currentPage());
    const onStorage = (e: StorageEvent) => {
      if (e.key === storage.demoKey && accountRef.current?.id === 'demo') accept(getDemo());
    };
    function beforeUnload(e: BeforeUnloadEvent) {
      if (dirty.current || saving.current) e.preventDefault();
    }
    onHash();
    void refresh();
    const interval = setInterval(() => {
      if (accountRef.current) setToday(localDay(accountRef.current.data.settings.zone));
      if (accountRef.current?.email) void refresh();
    }, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('storage', onStorage);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      stopped = true; clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [accept]);

  useEffect(() => {
    if (!account) return;
    document.documentElement.dataset.theme = account.data.settings.theme;
    setToday(localDay(account.data.settings.zone));
  }, [account]);

  const timer = account?.data.timer;
  useEffect(() => {
    if (!timer?.startedAt || !timer.duration) return;
    const remaining = timer.duration - elapsed(timer, Date.now());
    const finish = setTimeout(() => {
      edit(d => {
        if (!d.timer || d.timer.startedAt !== timer.startedAt) return;
        d.sessions.unshift({ id: newId(), title: timer.title, goalId: timer.goalId, date: timer.date, seconds: timer.duration });
        d.timer = null;
      }, 'Focus session complete. Time logged!');
    }, remaining * 1000);
    return () => clearTimeout(finish);
  }, [timer, edit]);

  function signIn(user: Account) {
    accept(user);
    if (!user.recoveryCode) open(null);
    go('today');
    notify('Welcome to Dayflow!');
  }
  async function signOut() {
    if (saving.current || dirty.current) { notify('Finish saving your changes first.'); return; }
    try { await storage.logout(); accept(getDemo()); go('today'); notify('Signed out. Viewing demo account.'); }
    catch { notify('Sign out failed. Check your connection.'); }
  }
  if (!account) return <div className="loading"><img src="/mark.svg" alt="Dayflow" width="48" height="48" />{error && <><p>{error}</p><button className="secondary" onClick={() => location.reload()}>Try again</button></>}</div>;

  return <Context.Provider value={{ data: account.data, email: account.email, today, selected, select, page, go, edit, dialog, open, notify, signIn, signOut }}>
    <div key={account.id}>{children}</div>
    {toast && <div className="toast" role="status"><Check size={18} />{toast}<button aria-label="Dismiss" onClick={() => setToast('')}><X size={15}/></button></div>}
    {error && <div className="toast error" role="alert">{error}<button onClick={flush}>Retry</button></div>}
  </Context.Provider>;
}
