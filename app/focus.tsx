import { useEffect, useState } from 'react';
import { ArrowUpRight, Clock3, Pause, Pencil, Play, Plus, RotateCcw, Square, Timer } from 'lucide-react';
import { addDays, clock, dailyGoals, duration, elapsed, focusTotal, formatDate, newId, type Timer as FocusTimer } from '@/lib/planner';
import { useApp } from './store';
import { Arrows, Empty, FocusBars, Heading, Orbit } from './ui';

export function useFocusTimer(timer: FocusTimer | null) {
  const { edit, today } = useApp();
  const [now, setNow] = useState(Date.now);
  const startedAt = timer?.startedAt;
  useEffect(() => {
    if (startedAt == null) return;
    // Align both displays to the session clock, including after navigation or reload.
    let timeout: number;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      timeout = window.setTimeout(tick, 1000 - (time - startedAt) % 1000);
    };
    tick();
    return () => window.clearTimeout(timeout);
  }, [startedAt]);

  function play(session: Pick<FocusTimer, 'title' | 'goalId' | 'duration'>) {
    const start = Date.now();
    edit(d => {
      if (d.timer) {
        d.timer.elapsed = elapsed(d.timer, start);
        d.timer.startedAt = d.timer.startedAt === null ? start : null;
      } else {
        d.timer = { ...session, date: today, startedAt: start, elapsed: 0 };
      }
    });
  }
  return { active: startedAt != null, seconds: timer ? elapsed(timer, now) : 0, play };
}

export function TimerPanel({ compact = false }: { compact?: boolean }) {
  const { data, edit, today, open, go } = useApp();
  const { timer } = data;
  const { active, seconds, play } = useFocusTimer(timer);
  const [minutes, setMinutes] = useState(25);
  const [goalId, setGoal] = useState('');
  const [title, setTitle] = useState('');
  const [custom, setCustom] = useState(false);
  const goals = dailyGoals(data, today);
  function toggle() {
    play({ title: goals.find(g => g.id === goalId)?.title || title.trim() || 'Focus session', goalId, duration: minutes * 60 });
  }
  function stop() {
    if (!timer) return;
    const spent = elapsed(timer, Date.now());
    if (!spent) return;
    edit(d => {
      d.sessions.unshift({ id: newId(), date: timer.date, title: timer.title, seconds: spent, goalId: timer.goalId });
      d.timer = null;
    }, `Logged ${duration(spent)} of focus time`);
  }
  const cancel = () => open({ kind: 'confirm', title: 'Discard session?', text: 'This session won’t be added to your focus time.', label: 'Discard', onConfirm: () => edit(d => { d.timer = null; }) });
  return <section className={'card panel timer-panel' + (compact ? ' mini' : ' full-timer')}>
    <div className="panel-head"><h2><Timer size={21}/>Focus timer</h2>{compact && <button className="more" aria-label="Open focus timer" onClick={() => go('focus')}><ArrowUpRight size={19}/></button>}</div>
    <div className={'timer-art' + (active ? ' active' : '')}><Orbit/><img className="orb" src="/orb.webp" alt=""/></div>
    <div className="timer-face">
      <strong>{clock(timer ? (timer.duration ? timer.duration - seconds : seconds) : minutes * 60)}</strong>
      {timer && <span>{timer.title} · {active ? 'In focus' : 'Paused'}</span>}
    </div>
    {!compact && !timer && <div className="timer-options">
      <div className="segmented">{[25, 50, 0].map(value => <button key={value} className={!custom && minutes === value ? 'active' : ''} onClick={() => { setMinutes(value); setCustom(false); }}>{value ? `${value} min` : 'Stopwatch'}</button>)}<button className={custom ? 'active' : ''} onClick={() => { setCustom(true); setMinutes(minutes || 15); }}>Custom</button></div>
      {custom && <label>Duration in minutes<input type="number" min={1} max={1440} value={minutes || ''} onChange={e => setMinutes(Number(e.target.value))}/></label>}
      <label>Focus on<select value={goalId} onChange={e => setGoal(e.target.value)}><option value="">Independent session</option>{goals.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>
      {!goalId && <input aria-label="Session name" placeholder="Session name (optional)" value={title} maxLength={120} onChange={e => setTitle(e.target.value)}/>}
    </div>}
    <div className="timer-controls">
      <button className="primary" onClick={toggle} disabled={!timer && custom && (minutes < 1 || minutes > 1440 || !Number.isInteger(minutes))}>
        {active ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}
        {active ? 'Pause' : timer ? 'Resume' : 'Start focus'}
      </button>
      {timer && <><button className="secondary" onClick={stop} disabled={seconds < 1}><Square size={13} fill="currentColor"/>Finish</button><button className="icon-button" aria-label="Discard session" onClick={cancel}><RotateCcw size={17}/></button></>}
    </div>
    {!compact && <p className="hint">{timer && timer.date !== today ? `Time will be logged for ${formatDate(timer.date)}.` : 'Finish early to save your time. Countdowns log automatically.'}</p>}
  </section>;
}

export function SessionList({ date }: { date: string }) {
  const { data, open } = useApp();
  const sessions = data.sessions.filter(s => s.date === date);
  return <div className="rows">
    {sessions.length ? sessions.map(session => <button className="session row" key={session.id} onClick={() => open({ kind: 'session', date, session })}>
      <Clock3 size={17}/><span>{session.title}</span><strong>{duration(session.seconds)}</strong><Pencil size={15}/>
    </button>) : <Empty>No focus time logged.</Empty>}
  </div>;
}

export function FocusPage() {
  const { today, open, data } = useApp();
  const [date, setDate] = useState(today);
  const planned = dailyGoals(data, date).reduce((s, g) => s + g.minutes, 0);
  const actual = focusTotal(data, date);
  return <>
    <Heading title="Focus" subtitle="Plan your time and track each session."><button className="primary" onClick={() => open({ kind: 'session', date })}><Plus size={18}/>Log time</button></Heading>
    <div className="grid focus-page">
      <TimerPanel/>
      <div className="stack">
        <div className="card panel"><div className="panel-head"><h2>Focus time</h2><span className="muted">Last 7 days</span></div><FocusBars end={today} large/></div>
        <div className="card panel">
          <div className="panel-head"><h2>{date === today ? 'Today' : formatDate(date, { weekday: 'short', month: 'long', day: 'numeric' })}</h2><Arrows unit="day" onMove={n => setDate(addDays(date, n))}/></div>
          <div className="day-progress"><span>{duration(actual)} logged · {duration(planned * 60)} planned</span><b>{planned ? `${Math.round(actual / (planned * 60) * 100)}%` : '–'}</b>{planned > 0 && <progress aria-label="Time logged against plan" value={actual} max={planned * 60}/>}</div>
          <SessionList date={date}/>
          <button className="text-link add-bottom" onClick={() => open({ kind: 'session', date })}><Plus size={16}/>Log focus time</button>
        </div>
      </div>
    </div>
  </>;
}
