export const categories = ['Work', 'Trading', 'Health', 'Learning', 'Personal', 'Mindfulness'] as const;
export const priorities = ['Low', 'Medium', 'High'] as const;
export type Goal = {
  id: string;
  title: string;
  category: typeof categories[number];
  priority: typeof priorities[number];
  date: string;
  time: string;
  minutes: number;
  repeat: 'Once' | 'Daily' | 'Weekly';
  until?: string;
  done: string[];
  skipped: string[];
};
export type Trade = {
  id: string;
  date: string;
  symbol: string;
  side: 'Long' | 'Short';
  entry: string;
  exit: string;
  size: string;
  pnl: number;
  strategy: string;
  emotion: string;
  notes: string;
};
export type Session = {
  id: string;
  date: string;
  title: string;
  seconds: number;
  goalId?: string;
};
export type Timer = {
  date: string;
  goalId?: string;
  title: string;
  duration: number;
  elapsed: number;
  startedAt: number | null;
};
export type Settings = { name: string; currency: string; zone: string; theme: 'dark' | 'light' };
export type Planner = {
  settings: Settings;
  goals: Goal[];
  trades: Trade[];
  sessions: Session[];
  notes: Record<string, string>;
  timer: Timer | null;
};

export function blankPlanner(name: string, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): Planner {
  return { settings: { name, currency: 'USD', zone, theme: 'dark' }, goals: [], trades: [], sessions: [], notes: {}, timer: null };
}

export function newId() {
  // randomUUID requires HTTPS; local network previews may run over HTTP.
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
}

// Calendar dates are local YYYY-MM-DD keys; use UTC only for civil date arithmetic.
export function localDay(zone: string, now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(now);
}
export const dateOf = (date: string) => new Date(`${date}T00:00:00Z`);
export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return dateOf(date).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}
export function addDays(date: string, days: number) {
  const d = dateOf(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export const startMonth = (date: string) => date.slice(0, 7) + '-01';
export const startWeek = (date: string) => addDays(date, -((dateOf(date).getUTCDay() + 6) % 7));
export function moveMonth(date: string, count: number) {
  const d = dateOf(startMonth(date));
  d.setUTCMonth(d.getUTCMonth() + count);
  return d.toISOString().slice(0, 10);
}
export function datesBetween(first: string, last: string) {
  const result: string[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) result.push(day);
  return result;
}
export function formatTime(time: string) {
  if (!time) return 'Any time';
  const [h, m] = time.split(':');
  return `${Number(h) % 12 || 12}:${m} ${Number(h) >= 12 ? 'PM' : 'AM'}`;
}
export function duration(seconds: number) {
  if (seconds > 0 && seconds < 60) return `${seconds}s`;
  const min = Math.floor(seconds / 60);
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}`;
}
export function clock(seconds: number) {
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map(n => String(n).padStart(2, '0')).join(':');
}
export function money(value: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol', signDisplay: 'exceptZero', maximumFractionDigits: 2,
  }).format(value);
}
export function isScheduled(goal: Goal, day: string) {
  if (day < goal.date || (goal.until && day > goal.until) || goal.skipped.includes(day)) return false;
  if (goal.repeat === 'Weekly') return dateOf(day).getUTCDay() === dateOf(goal.date).getUTCDay();
  return goal.repeat === 'Daily' || day === goal.date;
}
export function dailyGoals(data: Planner, day: string) {
  return data.goals.filter(g => isScheduled(g, day)).sort((a, b) => (a.time || '24').localeCompare(b.time || '24'));
}

const tehranClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

export function currentGoal(goals: Goal[], now = new Date()) {
  const parts = Object.fromEntries(tehranClock.formatToParts(now).map(part => [part.type, part.value]));
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  const yesterday = addDays(today, -1);
  const seconds = Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second);
  let current: { goal: Goal; date: string; elapsed: number } | null = null;
  for (const goal of goals) {
    if (!goal.time || goal.date > today || (goal.repeat === 'Once' && goal.date < yesterday)) continue;
    const [hour, minute, second = 0] = goal.time.split(':').map(Number);
    const start = hour * 3600 + minute * 60 + second;
    // Goals last at most 24 hours. An overnight occurrence belongs to its start date.
    const date = start > seconds ? yesterday : today;
    const elapsed = seconds - start + (date === yesterday ? 86400 : 0);
    if (elapsed >= goal.minutes * 60 || goal.done.includes(date) || !isScheduled(goal, date)) continue;
    // For overlapping goals, prefer the most recent start, keeping list order on ties.
    if (!current || elapsed < current.elapsed) current = { goal, date, elapsed };
  }
  return current;
}

export function progress(goals: Goal[], day: string) {
  const done = goals.filter(g => g.done.includes(day)).length;
  return { done, total: goals.length, percent: goals.length ? Math.round(100 * done / goals.length) : 0 };
}
export function toggleGoal(goal: Goal, day: string) {
  return { ...goal, done: goal.done.includes(day) ? goal.done.filter(d => d !== day) : [...goal.done, day] };
}

// Split a repeating goal at the edited occurrence, preserving earlier history.
export function changeGoal(goals: Goal[], old: Goal, day: string, replacement: Goal | null, following: boolean) {
  const series = old.repeat !== 'Once';
  const result = goals.filter(g => g.id !== old.id);
  if (series && !following) result.push({ ...old, skipped: [...old.skipped, day], done: old.done.filter(d => d !== day) });
  if (series && following && day > old.date) {
    result.push({ ...old, until: addDays(day, -1), done: old.done.filter(d => d < day) });
  }
  if (replacement) {
    const last = following ? old.until : undefined;
    const next = { ...replacement, until: last, skipped: following ? old.skipped.filter(d => d > day) : [] };
    if (following) next.done = old.done.filter(d => d > day && isScheduled(next, d));
    else next.done = [];
    if (old.done.includes(day)) next.done = [...new Set([...next.done, next.date])];
    result.push(next);
  }
  return result;
}

export function tradeStats(trades: Trade[]) {
  const wins = trades.filter(t => t.pnl > 0).length;
  const cents = trades.reduce((sum, trade) => sum + Math.round(trade.pnl * 100), 0);
  return { pnl: cents / 100, count: trades.length, wins, rate: trades.length ? Math.round(wins / trades.length * 100) : 0 };
}
export const focusTotal = (data: Planner, day: string) => data.sessions.reduce((s, a) => s + (a.date === day ? a.seconds : 0), 0);
export function elapsed(timer: Timer, now: number) {
  const passed = timer.startedAt === null ? 0 : Math.max(0, Math.floor((now - timer.startedAt) / 1000));
  return Math.min(timer.elapsed + passed, timer.duration || Infinity);
}
export function periodStats(data: Planner, date: string, today: string, period: 'Week' | 'Month') {
  const first = period === 'Week' ? startWeek(date) : startMonth(date);
  const last = period === 'Week' ? addDays(first, 6) : addDays(moveMonth(first, 1), -1);
  const dates = datesBetween(first, last < today ? last : today);
  let total = 0, done = 0, seconds = 0, active = 0;
  for (const day of dates) {
    const result = progress(dailyGoals(data, day), day);
    total += result.total;
    done += result.done;
    if (result.done) active++;
    seconds += focusTotal(data, day);
  }
  const { pnl } = tradeStats(data.trades.filter(t => dates.includes(t.date)));
  return { first, last, done, total, active, seconds, pnl, percent: total ? Math.round(done / total * 100) : 0 };
}
export function streak(data: Planner, today: string) {
  const completed = new Set(data.goals.flatMap(g => g.done));
  let count = 0;
  let day = completed.has(today) ? today : addDays(today, -1);
  while (completed.has(day)) { count++; day = addDays(day, -1); }
  return count;
}
