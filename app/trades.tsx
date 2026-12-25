import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChartCandlestick, ChevronRight, Plus, Search } from 'lucide-react';
import { addDays, datesBetween, formatDate, money, moveMonth, startMonth, startWeek, tradeStats, type Trade } from '@/lib/planner';
import { useApp } from './store';
import { Arrows, Empty, Heading, LineChart } from './ui';

export function TradeList({ trades, date, compact = false, history = false }: { trades: Trade[]; date: string; compact?: boolean; history?: boolean }) {
  const { open, data } = useApp();
  return <div className={'rows trades' + (history ? ' history' : '')}>
    {!trades.length && <Empty>{!compact && <ChartCandlestick/>}No trades to show.</Empty>}
    {trades.map(trade => <button key={trade.id} className="trade row" onClick={() => open({ kind: 'trade', date: trade.date, trade })}>
      <span className={'direction ' + (trade.side === 'Short' ? 'short' : '')}>{trade.side === 'Short' ? <ArrowDownRight size={19}/> : <ArrowUpRight size={19}/>}</span>
      <span className="trade-name"><strong>{trade.symbol}</strong><small>{trade.side}{history && ` · ${formatDate(trade.date)}`}</small></span>
      {!compact && <span className="trade-data">{trade.entry && trade.exit ? `${trade.entry} → ${trade.exit}` : history ? '—' : trade.strategy}</span>}
      {history && <span className="trade-data extra">{trade.strategy}</span>}
      <span className={trade.pnl < 0 ? 'loss' : 'gain'}>{money(trade.pnl, data.settings.currency)}</span>
      <ChevronRight size={17}/>
    </button>)}
    {!compact && !history && <button className="text-link add-bottom" onClick={() => open({ kind: 'trade', date })}><Plus size={16}/>Log trade</button>}
  </div>;
}

function EquityChart({ trades, dates, byTrade }: { trades: Trade[]; dates: string[]; byTrade: boolean }) {
  const { data } = useApp();
  const [cursor, setCursor] = useState<number | null>(null);
  const ordered = trades.slice().reverse();
  const daily = new Map<string, number>();
  for (const trade of ordered) daily.set(trade.date, (daily.get(trade.date) ?? 0) + Math.round(trade.pnl * 100));
  const labels = ['Start', ...(byTrade ? ordered.map((t, i) => `${i + 1} · ${t.symbol}`) : dates.map(date => formatDate(date)))];
  const increments = byTrade ? ordered.map(t => Math.round(t.pnl * 100)) : dates.map(d => daily.get(d) || 0);
  const values = [0];
  for (const amount of increments) values.push(values.at(-1)! + amount);
  const last = values.length - 1;
  const index = Math.min(last, cursor ?? last);
  const value = money(values[index] / 100, data.settings.currency);
  return <div className="equity-chart">
    <div className="chart-readout"><small>Cumulative P&L</small><span>{labels[index]} · <strong className={values[index] < 0 ? 'loss' : 'gain'}>{value}</strong></span></div>
    <div className="chart-plot" onPointerMove={event => {
      const bounds = event.currentTarget.getBoundingClientRect();
      setCursor(Math.max(0, Math.round((event.clientX - bounds.left) / bounds.width * last)));
    }} onPointerLeave={event => { if (event.pointerType === 'mouse') setCursor(null); }}>
      <LineChart values={values} down={values[last] < 0}/>
      {cursor !== null && <i style={{ left: `${index / last * 100}%` }}/>}
      <input aria-label="Inspect cumulative P&L" aria-valuetext={`${labels[index]}: ${value}`} type="range" min={0} max={last} value={index} onChange={e => setCursor(Number(e.currentTarget.value))} onBlur={() => setCursor(null)}/>
    </div>
    <div className="chart-ticks"><small>Start</small><small>{labels[Math.ceil(last / 2)]}</small>{last > 1 && <small>{labels[last]}</small>}</div>
  </div>;
}

export function TradesPage() {
  const { data, today, open } = useApp();
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState('Week');
  const [search, setSearch] = useState('');
  const first = period === 'Day' ? date : period === 'Week' ? startWeek(date) : startMonth(date);
  const last = period === 'Day' ? date : period === 'Week' ? addDays(first, 6) : addDays(moveMonth(date, 1), -1);
  const history = data.trades.filter(t => period === 'All' || (t.date >= first && t.date <= last)).sort((a, b) => b.date.localeCompare(a.date));
  const stats = tradeStats(history);
  const dates = period === 'All' ? [...new Set(history.map(t => t.date))].reverse() : datesBetween(first, last).filter(d => d <= today || d <= history[0]?.date);
  const move = (n: number) => setDate(period === 'Month' ? moveMonth(date, n) : addDays(date, period === 'Day' ? n : n * 7));
  const label = period === 'Day' ? formatDate(date, { month: 'long', day: 'numeric', year: 'numeric' }) : period === 'Week' ? `${formatDate(first)} – ${formatDate(last, { month: 'short', day: 'numeric', year: 'numeric' })}` : formatDate(first, { month: 'long', year: 'numeric' });
  const defaultDay = period === 'All' || (today >= first && today <= last) ? today : date;
  const filtered = history.filter(t => [t.strategy, t.symbol, t.notes, t.emotion, t.side].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  return <>
    <Heading title="Trading journal" subtitle="Review your trades and track performance."><button className="primary" onClick={() => open({ kind: 'trade', date: defaultDay })}><Plus size={18}/>Log trade</button></Heading>
    <section className="panel card performance">
      <div className="panel-head"><div className="segmented">{['Day', 'Week', 'Month', 'All'].map(key => <button key={key} className={period === key ? 'active' : ''} onClick={() => { setPeriod(key); setDate(today); }}>{key}</button>)}</div>
        {period !== 'All' && <div className="tools">{label}<Arrows unit={period.toLowerCase()} onMove={move}/></div>}
      </div>
      <div className="performance-body"><div className="metrics">
        <span>Net P&L<strong className={stats.pnl < 0 ? 'loss' : 'gain'}>{money(stats.pnl, data.settings.currency)}</strong></span>
        <span>Win rate<strong>{stats.rate}%</strong></span><span>Trades<strong>{stats.count}</strong></span><span>Wins<strong>{stats.wins}</strong></span>
      </div>
      {stats.count ? <EquityChart key={period + date} trades={history} dates={dates} byTrade={period === 'Day'}/> : <Empty>No recorded trades for this period.</Empty>}
      </div>
    </section>
    <section className="panel card all-trades">
      <div className="panel-head"><h2>Trade history</h2><div className="search"><Search size={18}/><input type="search" aria-label="Search trades" placeholder="Search trades" value={search} onChange={e => setSearch(e.target.value)}/></div></div>
      <TradeList history trades={filtered} date={date}/>
    </section>
  </>;
}
