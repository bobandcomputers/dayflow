'use client';

import { useState } from 'react';
import { Bell, CalendarDays, ChartCandlestick, ChevronDown, CircleUserRound, LayoutGrid, LogIn, LogOut, UserPlus, Timer, CircleCheck, Clock3 } from 'lucide-react';
import { dailyGoals, formatTime } from '@/lib/planner';
import { PlannerProvider, useApp } from './store';
import { Avatar, Menu } from './ui';
import { Dashboard } from './dashboard';
import { CalendarPage } from './calendar';
import { FocusPage } from './focus';
import { TradesPage } from './trades';
import { ProfilePage } from './profile';
import { Dialogs } from './dialogs';

const links = [
  ['today', 'Today', LayoutGrid], ['calendar', 'Calendar', CalendarDays],
  ['focus', 'Focus', Timer], ['trades', 'Trades', ChartCandlestick],
] as const;

function Header() {
  const { page, go, open, data, today, email, signOut } = useApp();
  const [seen, setSeen] = useState('');
  const pending = dailyGoals(data, today).filter(g => !g.done.includes(today));
  const unread = today + pending.map(g => g.id).join();
  return <header><div className="wrap topbar">
    <a className="brand" href="#today"><img width="39" height="39" src="/mark.svg" alt=""/>Dayflow</a>
    <nav aria-label="Main navigation">
      {links.map(([key, label, Icon]) => <a key={key} href={`#${key}`} className={page === key ? 'active' : ''} aria-current={page === key ? 'page' : undefined} onClick={event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        go(key, key === 'calendar' ? today : undefined);
      }}><Icon size={18}/>{label}{key === 'focus' && !!data.timer && <i/>}</a>)}
    </nav>
    <div className="account-actions">
      <div className="notifications" onClick={() => setSeen(unread)}>
        <Menu className="bell" label="Notifications" trigger={<><Bell size={20}/>{seen !== unread && !!pending.length && <i/>}</>}>
          <strong>Today’s reminders</strong>
          {pending.map(g => <button key={g.id} onClick={() => open({ kind: 'goal', date: today, goal: g })}><Clock3/><span>{g.title}<small>{formatTime(g.time)}</small></span></button>)}
          {!pending.length && <p><CircleCheck size={17}/> No pending goals today</p>}
        </Menu>
      </div>
      <span className="divider"/>
      <Menu className="account-button" label="Account menu" trigger={<><Avatar/><span>{data.settings.name}<small>{email ? 'My account' : 'Demo account'}</small></span>{!email && <b className="demo-label">Demo</b>}<ChevronDown size={16}/></>}>
        {!email && <><button onClick={() => open({ kind: 'auth', initial: 'signup' })}><UserPlus/>Create account</button><button onClick={() => open({ kind: 'auth', initial: 'login' })}><LogIn/>Sign in</button></>}
        <button onClick={() => go('profile')}><CircleUserRound/>Profile & settings</button>
        {email && <button onClick={signOut}><LogOut/>Sign out</button>}
      </Menu>
    </div>
  </div></header>;
}

function App() {
  const { page, dialog, today, email, open } = useApp();
  return <>
    <Header/>
    <main className="wrap" key={`${page}-${today}`}>
      {page === 'today' && <Dashboard/>}
      {page === 'calendar' && <CalendarPage/>}
      {page === 'focus' && <FocusPage/>}
      {page === 'trades' && <TradesPage/>}
      {page === 'profile' && <ProfilePage/>}
      {!email && page !== 'profile' && <footer>Demo account · Saved on this device <button onClick={() => open({ kind: 'auth', initial: 'signup' })}>Create a private account</button><button onClick={() => open({ kind: 'auth', initial: 'login' })}>Sign in</button></footer>}
    </main>
    {dialog && <Dialogs key={dialog.kind} dialog={dialog}/>}
  </>;
}

export default function Home() {
  return <PlannerProvider><App/></PlannerProvider>;
}
