import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ArrowRight, ArrowUpRight, CalendarDays, ChartNoAxesCombined, Check, Clock3, Ellipsis, ListFilter, NotebookPen, Pause, Pencil, Play, Plus, Repeat2, Target, Timer, Trash2 } from 'lucide-react';
import { addDays, changeGoal, currentGoal, dailyGoals, duration, focusTotal, formatDate, formatTime, money, progress, toggleGoal, tradeStats, type Goal } from '@/lib/planner';
import { useApp } from './store';
import { AddNew, Empty, FocusBars, Glints, Heading, LineChart, Menu, Orbit, StatLabel } from './ui';
import { MonthGrid } from './calendar';
import { TimerPanel, useFocusTimer } from './focus';
import { TradeList } from './trades';

function Summary() {
  const { data, go, today } = useApp();
  const goals = dailyGoals(data, today);
  const stats = progress(goals, today);
  const focus = focusTotal(data, today);
  const planned = goals.reduce((sum, g) => sum + g.minutes, 0);
  const trades = tradeStats(data.trades.filter(t => t.date === today));
  const values = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(today, i - 13);
    return tradeStats(data.trades.filter(t => t.date === day)).pnl;
  });
  const pnl = money(trades.pnl, data.settings.currency);
  return <div className="summary">
    <button className="card stat goals-stat" onClick={() => go('calendar', today)}>
      <Orbit/>
      <img src="/orb.webp" alt="" className="orb" />
      <StatLabel icon={Target} title="Goal progress"/>
      <strong>{stats.percent}%</strong>
      <div className="stat-text">{stats.done} of {stats.total} completed</div>
    </button>
    <button className="card stat time-stat" onClick={() => go('focus')}>
      <StatLabel icon={Timer} title="Focus time" arrow/>
      <strong>{duration(focus)}</strong>
      <div className="stat-text">{duration(planned * 60)} planned</div>
      <FocusBars end={today}/>
    </button>
    <button className="card stat trade-stat" title="Today’s P&L and 14-day trend" onClick={() => go('trades')}>
      <StatLabel icon={ChartNoAxesCombined} title="Trading P&L" arrow/>
      <strong className={(trades.pnl < 0 ? 'loss' : 'gain') + (pnl.length > 9 ? ' long-amount' : '')}>{pnl}</strong>
      <div className="stat-text">{trades.count} trade{trades.count === 1 ? '' : 's'} <span>·</span> {trades.rate}% win rate</div>
      <LineChart values={values} down={trades.pnl < 0}/>
    </button>
  </div>;
}

function useCurrentGoal(goals: Goal[]) {
  const [current, setCurrent] = useState(() => currentGoal(goals));
  useEffect(() => {
    let timeout: number;
    function refresh() {
      window.clearTimeout(timeout);
      if (document.hidden) return;
      const now = new Date();
      setCurrent(currentGoal(goals, now));
      timeout = window.setTimeout(refresh, 1000 - now.getMilliseconds());
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [goals]);
  return current;
}

function GoalRow({ goal, date, scheduledSeconds }: { goal: Goal; date: string; scheduledSeconds?: number }) {
  const { data, edit, open, go, today } = useApp();
  const done = goal.done.includes(date);
  const timer = data.timer?.goalId === goal.id && data.timer.date === date ? data.timer : null;
  const { active, seconds, play } = useFocusTimer(timer);
  const current = scheduledSeconds !== undefined;
  const planned = goal.minutes * 60;
  const percent = current ? scheduledSeconds * 100 / planned : 0;
  const status = current ? 'Now' : timer && (active ? 'In focus' : 'Paused');
  const time = current ? `${duration(scheduledSeconds)} of ${duration(planned)}`
    : timer ? `${duration(seconds)} of ${duration(timer.duration || planned)}` : duration(planned);
  const timerLabel = timer ? `${active ? 'Pause' : 'Resume'} timer for ${goal.title}`
    : data.timer ? 'View current focus session' : `Start timer for ${goal.title}`;
  function toggle() {
    edit(d => { d.goals = d.goals.map(g => g.id === goal.id ? toggleGoal(g, date) : g); });
  }
  function toggleTimer() {
    if (data.timer && !timer) return go('focus');
    play({ title: goal.title, goalId: goal.id, duration: goal.minutes * 60 });
  }
  function remove(following: boolean) {
    open({ kind: 'confirm', title: 'Delete goal?', label: 'Delete goal', text: following ? `Remove “${goal.title}” and all future occurrences?` : `Remove “${goal.title}” from ${formatDate(date)}?`,
      onConfirm: () => edit(d => { d.goals = changeGoal(d.goals, goal, date, null, following); }, 'Goal deleted') });
  }
  const editGoal = () => open({ kind: 'goal', date, goal });
  const rowClass = ['goal row', done && 'done', current && 'current-goal'].filter(Boolean).join(' ');
  return <div className={rowClass}>
    {current && <div className="goal-progress" role="progressbar" aria-label={`Scheduled time for ${goal.title}`}
      aria-valuenow={Math.floor(percent)} aria-valuetext={time} style={{ '--elapsed': `${percent}%` } as CSSProperties}/>}
    <button className="check" role="checkbox" aria-checked={done} aria-label={goal.title} onClick={toggle}>{done && <Check size={15} strokeWidth={3}/>}</button>
    <button className="goal-main" onClick={editGoal} title={`${goal.priority} priority`}>
      <span><span className="goal-title">{goal.title}</span>{status && <span className="goal-status">{status}</span>}</span>
      <small><Clock3 size={13}/>{current && date !== today && <span>{formatDate(date)}</span>}<span className="goal-time">{formatTime(goal.time)}<b>·</b></span><span>{time}</span>{goal.repeat !== 'Once' && <Repeat2 size={13}/>}</small>
    </button>
    {current ? <strong className="goal-percent">{percent > 0 && percent < 1 ? '<1' : Math.floor(percent)}%</strong> : <span className={'tag ' + goal.category.toLowerCase()}>{goal.category}</span>}
    {(date === today || timer) && <button className={'play' + (timer ? ' active' : '')} onClick={toggleTimer} title={timerLabel} aria-label={timerLabel}>
      {active ? <Pause size={13} fill="currentColor"/> : <Play size={13} fill="currentColor"/>}
    </button>}
    <Menu label={`More options for ${goal.title}`} className="more" trigger={<Ellipsis size={19}/>}>
      <button onClick={editGoal}><Pencil/>Edit goal</button>
      <button className="danger" onClick={() => remove(false)}><Trash2/>{goal.repeat === 'Once' ? 'Delete goal' : 'Delete this day'}</button>
      {goal.repeat !== 'Once' && <button className="danger" onClick={() => remove(true)}><Repeat2/>Delete this and future</button>}
    </Menu>
  </div>;
}

export function GoalList({ date, compact = false }: { date: string; compact?: boolean }) {
  const { data, open } = useApp();
  const [filter, setFilter] = useState('All goals');
  const current = useCurrentGoal(data.goals);
  const goals = useMemo(() => dailyGoals(data, date), [data, date]);
  // Keep the active occurrence visible on Today across midnight or a profile time zone change.
  const carry = !compact && current && current.date !== date && filter !== 'Completed' ? current : null;
  const shown = goals.filter(g => filter === 'All goals' || (filter === 'Completed' ? g.done.includes(date) : !g.done.includes(date)));
  const add = () => open({ kind: 'goal', date });
  return <div className={'goal-list' + (compact ? ' compact' : ' card panel')}>
    <div className="panel-head"><h2>{compact ? 'Goals' : 'Today’s goals'}</h2>
      <div className="tools">
        {!compact && <Menu label="Filter goals" className={'icon-button' + (filter !== 'All goals' ? ' selected' : '')} trigger={<ListFilter size={19}/>}>
          {['All goals', 'To do', 'Completed'].map(key => <button key={key} onClick={() => setFilter(key)}>{key}{key === filter && <Check/>}</button>)}
        </Menu>}
        <button className="soft" onClick={add}><Plus size={17}/>Add goal</button>
      </div>
    </div>
    <div className="rows">
      {carry && <GoalRow goal={carry.goal} date={carry.date} scheduledSeconds={carry.elapsed}/>}
      {shown.map(g => <GoalRow key={g.id} goal={g} date={date}
        scheduledSeconds={current?.date === date && current.goal === g ? current.elapsed : undefined}/>)}
      {!carry && (!goals.length ? <Empty><Target/>No goals planned for this day.<button className="text-link" onClick={add}>Add your first goal <ArrowRight size={16}/></button></Empty> : !shown.length && <Empty>No goals match your filter.<button className="text-link" onClick={() => setFilter('All goals')}>Show all goals</button></Empty>)}
    </div>
  </div>;
}

export function DailyNote({ date }: { date: string }) {
  const { data, open } = useApp();
  return <button className="daily-note" onClick={() => open({ kind: 'note', date })}><NotebookPen size={18}/><span>{data.notes[date] || 'Add a daily note'}</span><Pencil size={16}/></button>;
}

export function Dashboard() {
  const { data, today, go } = useApp();
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: data.settings.zone, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  return <>
    <Heading title={<>Good {greeting}, {data.settings.name.split(' ')[0]}! <Glints/></>} subtitle={<><CalendarDays size={16}/>{formatDate(today, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</>}><AddNew date={today}/></Heading>
    <Summary/>
    <div className="dashboard grid">
      <GoalList date={today}/>
      <MonthGrid compact/>
      <div className="card panel daily-trades">
        <div className="panel-head"><h2>Trading journal</h2><button className="text-link" onClick={() => go('trades')}>View trades <ArrowUpRight size={16}/></button></div>
        <TradeList trades={data.trades.filter(t => t.date === today)} date={today}/>
      </div>
      <div className="stack"><TimerPanel compact/><div className="card note-wrap"><DailyNote date={today}/></div></div>
    </div>
  </>;
}
