import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, ChartCandlestick, NotebookPen, Plus, Target, Timer, type LucideIcon } from 'lucide-react';
import { useApp } from './store';
import { addDays, duration, focusTotal, formatDate } from '@/lib/planner';

export function Avatar() {
  const { data, email } = useApp();
  const initials = data.settings.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return email ? <span className="avatar initials">{initials}</span> : <img className="avatar" src="/demo.jpg" alt=""/>;
}

export function Glints() {
  return <svg className="glints" viewBox="0 0 48 42" aria-hidden="true" fill="currentColor">
    <path d="M19 2C21.5 16 26 19.5 37 21 25 23 21.5 28 19 40 16.5 28 13 23 1 21 13 19.5 16.5 16 19 2Z"/>
    <path d="M38 0Q39 7 46 8Q39 9 38 16Q37 9 30 8Q37 7 38 0ZM39 26Q39 31 45 32Q39 33 39 38Q38 33 33 32Q38 31 39 26Z"/>
  </svg>;
}

export function Orbit() {
  return <svg viewBox="0 0 440 190" className="orbit" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth=".9">
    {Array.from({ length: 9 }, (_, i) => <ellipse cx="309" cy="76" rx="221" ry="92" key={i} transform={`rotate(${i * 7 - 54} 309 76)`}/>)}
  </svg>;
}

export function Ring({ percent, children, small = false }: { percent: number; children: ReactNode; small?: boolean }) {
  return <span className={'ring' + (small ? ' small-ring' : '')}>
    <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <circle className="track" cx="50" cy="50" r="44" />
      <circle className="fill" cx="50" cy="50" r="44" pathLength="100" strokeLinecap={percent === 0 ? 'butt' : 'round'} strokeDasharray={`${percent} 100`} transform="rotate(-90 50 50)" />
    </svg>{children}
  </span>;
}

export function Menu({ label, trigger, className = '', children, align = 'right' }: {
  label: string; trigger: ReactNode; className?: string; children: ReactNode; align?: 'left' | 'right';
}) {
  const [active, setActive] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!active) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setActive(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setActive(false); root.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [active]);
  return <div className="menu" ref={root}>
    <button type="button" className={className} aria-label={label} aria-expanded={active} aria-controls={active ? id : undefined} onClick={() => setActive(!active)}>{trigger}</button>
    {active && <div id={id} className={`popover ${align}`} onClick={e => { if ((e.target as HTMLElement).closest('button')) setActive(false); }}>{children}</div>}
  </div>;
}

export function AddNew({ date }: { date: string }) {
  const { open } = useApp();
  return <Menu className="primary add-new" label="Add new" trigger={<><Plus size={20}/> <span>Add new</span><ChevronDown size={16}/></>}>
    <button onClick={() => open({ kind: 'goal', date })}><Target/>Add goal</button>
    <button onClick={() => open({ kind: 'session', date })}><Timer/>Log focus time</button>
    <button onClick={() => open({ kind: 'trade', date })}><ChartCandlestick/>Log trade</button>
    <button onClick={() => open({ kind: 'note', date })}><NotebookPen/>Daily note</button>
  </Menu>;
}

export function Heading({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return <div className="heading"><div><h1>{title}</h1>{subtitle && <div className="subtitle">{subtitle}</div>}</div>{children}</div>;
}
export function Arrows({ unit, onMove }: { unit: string; onMove: (step: number) => void }) {
  return <div className="arrows"><button aria-label={`Previous ${unit}`} onClick={() => onMove(-1)}><ChevronLeft size={18}/></button><button aria-label={`Next ${unit}`} onClick={() => onMove(1)}><ChevronRight size={18}/></button></div>;
}
export function StatLabel({ icon: Icon, title, arrow = false }: { icon: LucideIcon; title: string; arrow?: boolean }) {
  return <div className="stat-label"><Icon size={21}/><span>{title}</span>{arrow && <ArrowUpRight className="ascend" size={19}/>}</div>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function FocusBars({ end, large = false }: { end: string; large?: boolean }) {
  const { data } = useApp();
  const days = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));
  const values = days.map(day => focusTotal(data, day));
  const max = Math.max(60, ...values);
  return <div className={'bars' + (large ? ' large' : '')} aria-label="Focus time over seven days">
    {values.map((v, i) => <div key={i} title={`${formatDate(days[i])}: ${duration(v)}`}>
      {large && <small>{duration(v)}</small>}
      <i style={{ height: `${Math.max(4, v / max * 100)}%` }}/>
      <span>{formatDate(days[i], { weekday: large ? 'short' : 'narrow' })}</span>
    </div>)}
  </div>;
}

export function LineChart({ values, down = false }: { values: number[]; down?: boolean }) {
  const id = useId();
  const max = Math.max(...values, 0), min = Math.min(...values, 0);
  const points = values.map((v, i) => [i / (values.length - 1) * 200, max === min ? 65 : 7 + (max - v) / (max - min) * 80]);
  const line = points.map(([x, y], i) => {
    if (i === 0) return `M0 ${y}`;
    const [px, py] = points[i - 1];
    const dx = (x - px) * .4;
    return `C${px + dx} ${py},${x - dx} ${y},${x} ${y}`;
  }).join(' ');
  return <svg className={'line-chart' + (down ? ' loss' : '')} viewBox="0 0 200 105" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".36"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
    <path d={`${line} L200 105 H0 Z`} fill={`url(#${id})`}/>
    <path d={line} fill="none" stroke="currentColor" strokeWidth="2.6" vectorEffect="non-scaling-stroke" strokeLinecap="round"/>
  </svg>;
}
