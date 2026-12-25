import { useState } from 'react';
import { ArrowRight, CalendarDays, Flame, Plus } from 'lucide-react';
import { addDays, dailyGoals, datesBetween, duration, focusTotal, formatDate, money, periodStats, moveMonth, progress, startMonth, startWeek, streak, tradeStats } from '@/lib/planner';
import { useApp } from './store';
import { AddNew, Arrows, Heading, Ring } from './ui';
import { DailyNote, GoalList } from './dashboard';
import { TradeList } from './trades';
import { SessionList } from './focus';

export function MonthGrid({ compact = false }: { compact?: boolean }) {
  const { data, today, selected, select, go } = useApp();
  const [preview, setPreview] = useState(today);
  const month = startMonth(compact ? preview : selected);
  const last = addDays(moveMonth(month, 1), -1);
  const days = datesBetween(startWeek(month), addDays(startWeek(last), 6));
  const move = (n: number) => {
    if (compact) setPreview(moveMonth(month, n));
    else select(moveMonth(month, n));
  };
  const open = (date: string) => {
    if (compact) go('calendar', date);
    else select(date);
    if (window.matchMedia('(max-width: 800px)').matches) {
      requestAnimationFrame(() => document.querySelector('.day-details')?.scrollIntoView({ block: 'start' }));
    }
  };
  return <div className={'month card panel' + (compact ? ' preview' : ' full')}>
    <div className="panel-head">
      <h2>{formatDate(month, { month: 'long', year: 'numeric' })}</h2>
      <div className="tools">{!compact && <button className="soft" onClick={() => select(today)}>Today</button>}<Arrows unit="month" onMove={move}/></div>
    </div>
    <div className="month-grid">
      {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <span className="weekday" key={d}>{d}</span>)}
      {days.map(date => {
        const stats = progress(dailyGoals(data, date), date);
        const current = date === today;
        const active = !compact && date === selected;
        const outside = date < month || date > last;
        const trades = !compact && tradeStats(data.trades.filter(t => t.date === date));
        const label = `${formatDate(date, { month: 'long', day: 'numeric', year: 'numeric' })}, ${stats.done} of ${stats.total} goals completed`;
        const classes = [outside && 'outside', current && 'current', active && 'chosen', stats.total && 'scheduled', stats.percent === 100 && 'complete'].filter(Boolean).join(' ');
        return <button key={date} className={classes} aria-label={label} aria-current={current ? 'date' : undefined} title={label} onClick={() => open(date)}>
          <Ring small percent={stats.percent}>{Number(date.slice(-2))}</Ring>
          {!compact && <small className={trades && trades.pnl < 0 ? 'loss' : 'gain'}>{trades && trades.count ? money(trades.pnl, data.settings.currency) : ' '}</small>}
        </button>;
      })}
    </div>
    {compact ? <div className="calendar-foot">
      <span title="Consecutive days with at least one goal completed"><Flame size={18}/>{streak(data, today)} day streak</span>
      <button className="text-link" onClick={() => go('calendar', month === startMonth(today) ? today : month)}>View calendar <ArrowRight size={16}/></button>
    </div> : <div className="legend"><span><Ring small percent={100}>{' '}</Ring>All goals</span><span><Ring small percent={50}>{' '}</Ring>Partial</span><span>Net P&L below date</span></div>}
  </div>;
}

export function CalendarPage() {
  const { data, selected, today, open, select } = useApp();
  const trades = data.trades.filter(t => t.date === selected);
  const [period, setPeriod] = useState<'Week' | 'Month'>('Month');
  const summary = periodStats(data, selected, today, period);
  const stats = progress(dailyGoals(data, selected), selected);
  return <>
    <Heading title="Calendar" subtitle="Your goals, focus time and trades by day."><AddNew date={selected}/></Heading>
    <div className="grid calendar-page">
      <div className="stack"><MonthGrid/>
        <section className="panel card"><div className="panel-head">
          <h2>{period === 'Month' ? `${formatDate(selected, { month: 'long' })} progress` : `${formatDate(summary.first)} – ${formatDate(summary.last)}`}</h2>
          <div className="segmented">{(['Week', 'Month'] as const).map(key => <button key={key} aria-pressed={key === period} className={period === key ? 'active' : ''} onClick={() => setPeriod(key)}>{key}</button>)}</div>
        </div>
          <div className="monthly-summary">
            <div><strong>{summary.percent}%</strong><small>{summary.done} of {summary.total} goals</small></div>
            <div><strong>{summary.active}</strong><small>Active days</small></div>
            <div><strong>{duration(summary.seconds)}</strong><small>Focus time</small></div>
            <div><strong className={summary.pnl < 0 ? 'loss' : 'gain'}>{money(summary.pnl, data.settings.currency)}</strong><small>Net P&L</small></div>
          </div>
        </section>
      </div>
      <div className="day-details panel card">
        <div className="panel-head"><h2><CalendarDays size={20}/>{formatDate(selected, { weekday: 'short', month: 'long', day: 'numeric' })}</h2><Arrows unit="day" onMove={step => select(addDays(selected, step))}/></div>
        <div className="day-progress"><span>{stats.done} of {stats.total} goals completed</span><b>{stats.percent}%</b><progress value={stats.percent} max={100}/></div>
        <GoalList date={selected} compact/>
        <div className="panel-head"><h2>Focus · {duration(focusTotal(data, selected))}</h2><button className="soft" onClick={() => open({ kind: 'session', date: selected })}><Plus size={16}/>Log time</button></div>
        <SessionList date={selected}/>
        <div className="panel-head"><h2>Trades · {money(tradeStats(trades).pnl, data.settings.currency)}</h2><button className="soft" onClick={() => open({ kind: 'trade', date: selected })}><Plus size={16}/>Log trade</button></div>
        <TradeList trades={trades} date={selected} compact/>
        <DailyNote date={selected}/>
      </div>
    </div>
  </>;
}
