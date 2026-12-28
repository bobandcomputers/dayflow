import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, Copy, Trash2, X } from 'lucide-react';
import { categories, changeGoal, formatDate, newId, priorities, type Goal, type Trade } from '@/lib/planner';
import { auth, hosted, type AuthForm } from '@/lib/storage';
import { useApp, type Dialog } from './store';
import { Orbit } from './ui';

type Details<T extends Dialog['kind']> = Extract<Dialog, { kind: T }>;
function values(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  return (key: string) => String(form.get(key) ?? '').trim();
}
function DateInput({ date, readOnly = false }: { date: string; readOnly?: boolean }) {
  return <label>Date<input type="date" name="date" defaultValue={date} min="1900-01-01" max="2200-12-31" required readOnly={readOnly}/></label>;
}
function Buttons({ save, onRemove }: { save: string; onRemove?: () => void }) {
  const { open } = useApp();
  return <div className="dialog-actions">
    {onRemove && <button type="button" className="icon-button danger" aria-label="Delete" onClick={onRemove}><Trash2 size={19}/></button>}
    <button type="button" className="secondary" onClick={() => open(null)}>Cancel</button>
    <button className="primary" type="submit">{save}</button>
  </div>;
}

function GoalForm({ goal, date }: Details<'goal'>) {
  const { edit, open } = useApp();
  const series = !!goal && goal.repeat !== 'Once';
  const [following, setFollowing] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    const get = values(event);
    const item: Goal = {
      id: goal && !series ? goal.id : newId(), date: get('date'), title: get('title'), time: get('time'),
      minutes: Number(get('minutes')), category: get('category') as Goal['category'], priority: get('priority') as Goal['priority'],
      repeat: (get('repeat') || 'Once') as Goal['repeat'], done: [], skipped: [],
    };
    edit(d => {
      if (!goal) d.goals.push(item);
      else d.goals = changeGoal(d.goals, goal, date, item, following);
    }, goal ? 'Goal updated' : `Goal added for ${formatDate(item.date)}`);
    open(null);
  }
  return <form className="fields" onSubmit={submit}>
    <h2>{goal ? 'Edit goal' : 'Add goal'}</h2>
    <label>Goal name<input name="title" placeholder="What do you want to accomplish?" defaultValue={goal?.title} maxLength={120} pattern=".*\S.*" required/></label>
    {series && <label>Apply changes to<select value={following ? 'future' : 'once'} onChange={e => setFollowing(e.target.value === 'future')}><option value="once">This day only</option><option value="future">This and future occurrences</option></select></label>}
    <div className="pair"><DateInput date={date} readOnly={series}/><label>Start time (Tehran)<input type="time" name="time" defaultValue={goal?.time}/></label></div>
    <div className="pair"><label>Duration (minutes)<input type="number" min={1} max={1440} name="minutes" defaultValue={goal?.minutes ?? 30} required/></label>
      <label>Repeat<select key={String(following)} name="repeat" disabled={series && !following} defaultValue={series && !following ? 'Once' : goal?.repeat ?? 'Once'}>{['Once','Daily','Weekly'].map(key => <option key={key}>{key}</option>)}</select></label>
    </div>
    <div className="pair"><label>Category<select name="category" defaultValue={goal?.category ?? 'Personal'}>{categories.map(key => <option key={key}>{key}</option>)}</select></label><label>Priority<select name="priority" defaultValue={goal?.priority ?? 'Medium'}>{priorities.map(key => <option key={key}>{key}</option>)}</select></label></div>
    <Buttons save={goal ? 'Save changes' : 'Add goal'} onRemove={goal && (() => open({ kind: 'confirm', title: 'Delete goal?', text: following ? 'This will remove this goal and all future occurrences.' : `Remove “${goal.title}” from ${formatDate(date)}?`, label: 'Delete goal', onConfirm: () => edit(d => { d.goals = changeGoal(d.goals, goal, date, null, following); }, 'Goal deleted') }))}/>
  </form>;
}

function TradeForm({ trade, date }: Details<'trade'>) {
  const { edit, open, data } = useApp();
  function submit(event: FormEvent<HTMLFormElement>) {
    const get = values(event);
    const item: Trade = {
      id: trade?.id || newId(), date: get('date'), symbol: get('symbol').toUpperCase(), side: get('side') as Trade['side'],
      pnl: Number(get('pnl')), entry: get('entry'), exit: get('exit'), size: get('size'), strategy: get('strategy'),
      emotion: get('emotion'), notes: get('notes'),
    };
    edit(d => {
      if (trade) d.trades = d.trades.map(t => t.id === trade.id ? item : t);
      else d.trades.unshift(item);
    }, trade ? 'Trade updated' : 'Trade logged');
    open(null);
  }
  return <form className="fields" onSubmit={submit}>
    <h2>{trade ? 'Edit trade' : 'Log trade'}</h2>
    <div className="pair"><label>Asset or pair<input name="symbol" placeholder="e.g. AAPL" defaultValue={trade?.symbol} maxLength={24} pattern=".*\S.*" required/></label><DateInput date={date}/></div>
    <div className="pair"><label>Direction<select name="side" defaultValue={trade?.side}><option value="Long">Long / Buy</option><option value="Short">Short / Sell</option></select></label>
      <label>Net P&L ({data.settings.currency})<input name="pnl" type="number" step="0.01" min="-99999999999" max="99999999999" placeholder="-25.00" defaultValue={trade?.pnl} required/></label></div>
    <div className="pair triple">{(['entry', 'exit', 'size'] as const).map((key, i) => <label key={key}>{['Entry price','Exit price','Position size'][i]}<input name={key} type="number" min="0" step="any" placeholder="—" defaultValue={trade?.[key]}/></label>)}</div>
    <div className="pair"><label>Strategy<input name="strategy" placeholder="Breakout" maxLength={80} defaultValue={trade?.strategy}/></label><label>Emotion<input name="emotion" placeholder="Calm" maxLength={80} defaultValue={trade?.emotion}/></label></div>
    <label>Notes<textarea rows={3} name="notes" maxLength={3000} placeholder="What worked? What would you change?" defaultValue={trade?.notes}/></label>
    <Buttons save={trade ? 'Save changes' : 'Log trade'} onRemove={trade && (() => open({ kind: 'confirm', title: 'Delete trade?', text: `Remove this ${trade.symbol} trade from your journal?`, label: 'Delete trade', onConfirm: () => edit(d => { d.trades = d.trades.filter(t => t.id !== trade.id); }, 'Trade deleted') }))}/>
  </form>;
}

function SessionForm({ date, session }: Details<'session'>) {
  const { edit, open } = useApp();
  function submit(event: FormEvent<HTMLFormElement>) {
    const get = values(event);
    const item = { ...session, id: session?.id || newId(), date: get('date'), title: get('title') || 'Focus session', seconds: Math.round(Number(get('minutes')) * 60) };
    edit(d => {
      if (session) d.sessions = d.sessions.map(s => s.id === session.id ? item : s);
      else d.sessions.unshift(item);
    }, session ? 'Session updated' : 'Focus time logged');
    open(null);
  }
  return <form className="fields" onSubmit={submit}>
    <h2>{session ? 'Edit session' : 'Log focus time'}</h2>
    <label>Activity<input name="title" placeholder="Focus session" defaultValue={session?.title} maxLength={120}/></label>
    <div className="pair"><DateInput date={date}/><label>Duration (minutes)<input type="number" step="any" name="minutes" min={0.01} max={1440} defaultValue={session ? Number((session.seconds / 60).toFixed(2)) : 30} required/></label></div>
    <Buttons save={session ? 'Save changes' : 'Log time'} onRemove={session && (() => open({ kind: 'confirm', title: 'Delete session?', text: 'This will remove the logged focus time.', label: 'Delete session', onConfirm: () => edit(d => { d.sessions = d.sessions.filter(s => s.id !== session.id); }, 'Session deleted') }))}/>
  </form>;
}

function AccountForm({ initial }: Details<'auth'>) {
  const { signIn } = useApp();
  const [mode, setMode] = useState<AuthForm['action']>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const signup = mode === 'signup', login = mode === 'login', reset = mode === 'reset';
  const title = signup ? 'Create account' : login ? 'Sign in' : reset && hosted ? 'Send reset link' : 'Reset password';
  function switchMode(next: AuthForm['action']) { setError(''); setMessage(''); setMode(next); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(''); setBusy(true);
    try {
      const user = await auth({ action: mode, email: String(form.get('email') || '').trim(), name: String(form.get('name') || '').trim(), password: String(form.get('password') || ''), code: String(form.get('code') || '') });
      if (user) signIn(user);
      else { setMessage(reset ? 'Check your inbox for a password reset link.' : 'Confirm your email using the link in your inbox.'); setMode('login'); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not sign in.'); }
    finally { setBusy(false); }
  }
  return <form className="fields auth" onSubmit={submit}>
    <div className="auth-art"><Orbit/><img className="orb" src="/orb.webp" alt=""/></div>
    <h2>{signup ? 'Join Dayflow' : login ? 'Welcome back' : 'Reset password'}</h2>
    {signup && <><p>Your private planner starts empty. Demo entries stay in this browser.</p><label>Name<input name="name" maxLength={60} autoComplete="name" required pattern=".*\S.*"/></label></>}
    {mode !== 'newPassword' && <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>}
    {reset && !hosted && <label>Recovery code<input name="code" autoComplete="off" placeholder="Saved when you created your account" required/></label>}
    {(!reset || !hosted) && <label>{signup || login ? 'Password' : 'New password'}<input name="password" type="password" autoComplete={login ? 'current-password' : 'new-password'} minLength={8} maxLength={128} placeholder="At least 8 characters" required/></label>}
    {login && <button type="button" className="text-link" onClick={() => switchMode('reset')}>Forgot password?</button>}
    {error && <p className="danger" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <button className="primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : title}</button>
    {mode !== 'newPassword' && <button type="button" className="text-link" onClick={() => switchMode(login ? 'signup' : 'login')}>{login ? 'Create an account' : 'Back to sign in'}</button>}
  </form>;
}

function Recovery({ code }: Details<'recovery'>) {
  const { open } = useApp();
  const [copied, setCopied] = useState(false);
  return <div className="fields"><h2>Save your recovery code</h2><p>Store this code somewhere safe. You’ll need it if you forget your password. It’s only shown once.</p>
    <code>{code}</code>
    <button className="secondary" onClick={async e => {
      const codeNode = e.currentTarget.previousElementSibling!;
      try { await navigator.clipboard.writeText(code); setCopied(true); }
      catch { const range = document.createRange(); range.selectNodeContents(codeNode); window.getSelection()?.addRange(range); }
    }}>{copied ? <Check size={18}/> : <Copy size={18}/>}{copied ? 'Copied' : 'Copy code'}</button>
    <button className="primary" onClick={() => open(null)}>I saved my code</button>
  </div>;
}

export function Dialogs({ dialog }: { dialog: Dialog }) {
  const { open, edit, data } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const lock = dialog.kind === 'recovery';
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    node.querySelector('input:not([readonly]),textarea')?.scrollIntoView({ block: 'nearest' });
    return () => node.close();
  }, []);
  let content: ReactNode;
  switch (dialog.kind) {
    case 'auth': content = <AccountForm {...dialog}/>; break;
    case 'recovery': content = <Recovery {...dialog}/>; break;
    case 'goal': content = <GoalForm {...dialog}/>; break;
    case 'trade': content = <TradeForm {...dialog}/>; break;
    case 'session': content = <SessionForm {...dialog}/>; break;
    case 'confirm': content = <div className="fields"><h2>{dialog.title}</h2><p>{dialog.text}</p><div className="dialog-actions">
      <button className="secondary" onClick={() => open(null)}>Cancel</button><button className="destructive" onClick={() => { dialog.onConfirm(); open(null); }}>{dialog.label}</button>
    </div></div>; break;
    case 'note': content = <form className="fields" onSubmit={event => {
      const get = values(event);
      edit(d => { d.notes[dialog.date] = get('note'); }, 'Daily note saved'); open(null);
    }}><h2>Daily note · {formatDate(dialog.date)}</h2><textarea name="note" aria-label="Daily note" rows={7} maxLength={5000} defaultValue={data.notes[dialog.date]} placeholder="How did your day go?"/><Buttons save="Save note"/></form>; break;
  }
  return <dialog ref={ref} aria-label={dialog.kind} onCancel={e => { e.preventDefault(); if (!lock) open(null); }} onClick={e => { if (!lock && e.target === ref.current) open(null); }}>
    <div className="dialog-body">{!lock && <button aria-label="Close" className="icon-button close" onClick={() => open(null)}><X size={19}/></button>}{content}</div>
  </dialog>;
}
