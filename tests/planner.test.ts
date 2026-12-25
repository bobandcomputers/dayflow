import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, blankPlanner, changeGoal, dailyGoals, duration, elapsed, isScheduled, localDay,
  periodStats, moveMonth, progress, startWeek, streak, toggleGoal, tradeStats, type Goal, type Trade,
} from '../lib/planner.ts';

const date = '2026-12-25';
const base: Goal = { id: 'goal', title: 'Read', category: 'Learning', priority: 'Low', date, time: '13:30', minutes: 25, repeat: 'Daily', skipped: [], done: [date] };
const trade: Trade = { id: 'trade', date, symbol: 'ABC', side: 'Long', pnl: 10, entry: '', exit: '', size: '', strategy: '', emotion: '', notes: '' };

test('date boundaries are stable in different time zones and over leap years', () => {
  const time = new Date('2026-12-25T02:00:00Z');
  assert.equal(localDay('America/Los_Angeles', time), '2026-12-24');
  assert.equal(localDay('Asia/Tehran', time), '2026-12-25');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(moveMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(startWeek('2027-01-03'), '2026-12-28');
});
test('weekly and daily repeats have independent completion records', () => {
  const weekly = { ...base, repeat: 'Weekly' as const };
  assert.ok(isScheduled(weekly, addDays(date, 7)));
  assert.ok(!isScheduled(weekly, addDays(date, 8)));
  assert.ok(!isScheduled(base, addDays(date, -1)));
  const next = addDays(date, 1);
  assert.equal(progress([base], next).percent, 0);
  const completed = toggleGoal(base, next);
  assert.deepEqual(completed.done, [date, next]);
  assert.deepEqual(toggleGoal(completed, date).done, [next]);
});
test('editing one occurrence or deleting subsequent days preserves history', () => {
  const planner = blankPlanner('Pat');
  const next = addDays(date, 1);
  const edited = { ...base, id: 'new', date: next, title: 'Write', repeat: 'Once' as const };
  planner.goals = changeGoal([base], base, next, edited, false);
  assert.deepEqual(dailyGoals(planner, next).map(g => g.title), ['Write']);
  assert.deepEqual(dailyGoals(planner, addDays(next, 1)).map(g => g.title), ['Read']);
  planner.goals = changeGoal([base], base, next, null, true);
  assert.deepEqual(dailyGoals(planner, date)[0].done, [date]);
  assert.deepEqual(dailyGoals(planner, next), []);
});
test('calendar totals stop at today and separate goal performance from money', () => {
  const planner = blankPlanner('Pat');
  planner.goals.push(base);
  planner.trades.push({ ...trade, pnl: -100 });
  planner.sessions.push({ id: 's', date, title: 'Test', seconds: 70 });
  assert.deepEqual(periodStats(planner, date, date, 'Month'), { first: '2026-12-01', last: '2026-12-31', done: 1, total: 1, active: 1, seconds: 70, pnl: -100, percent: 100 });
  assert.equal(periodStats(planner, date, addDays(date, 3), 'Week').total, 3);
  assert.equal(periodStats(planner, '2027-01-01', date, 'Month').total, 0);
  assert.equal(streak(planner, addDays(date, 1)), 1);
  assert.equal(streak(planner, addDays(date, 2)), 0);
});
test('P&L uses cents; break-even trades count but do not increase wins', () => {
  const result = tradeStats([0.1, 0.2, -0.05, 0].map(pnl => ({ ...trade, pnl })));
  assert.deepEqual(result, { pnl: 0.25, count: 4, wins: 2, rate: 50 });
  assert.equal(tradeStats([]).rate, 0);
});
test('paused timers retain time, countdowns cap, and stopwatches continue', () => {
  const t = { date, title: 'Test', startedAt: 1000, elapsed: 50, duration: 60 };
  assert.equal(elapsed(t, 8000), 57);
  assert.equal(elapsed(t, 15000), 60);
  assert.equal(elapsed({ ...t, startedAt: null }, 15000), 50);
  assert.equal(elapsed({ ...t, duration: 0 }, 15000), 64);
  assert.equal(duration(3660), '1h 1m');
});
