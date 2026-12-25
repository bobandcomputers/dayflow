import { addDays, blankPlanner, localDay, type Goal, type Planner, type Trade } from './planner';

export function demoPlanner(): Planner {
  const planner = blankPlanner('Alex Morgan');
  const today = localDay(planner.settings.zone);
  const items: [string, Goal['category'], Goal['priority'], string, number][] = [
    ['Morning workout', 'Health', 'Medium', '07:00', 45],
    ['Review market trends', 'Trading', 'High', '08:30', 30],
    ['Deep work session', 'Work', 'High', '10:00', 120],
    ['Read 20 pages', 'Learning', 'Low', '16:00', 30],
    ['Evening meditation', 'Mindfulness', 'Medium', '20:00', 15],
  ];
  const counts = [3, 5, 4, 5, 2, 3, 5, 5, 4, 0, 3, 5, 2, 4, 5, 5, 3, 2];
  const focus = [225, 180, 265, 140, 215, 110, 175];
  const returns = [248.5, 123, 186, -28, 56, -95, 16, -33, 9, 122, -90, 104, 30, -8];
  const trades: [string, Trade['side'], string, string, string, number][] = [
    ['NVDA', 'Long', '132.20', '135.40', '50', 160],
    ['EUR/USD', 'Short', '1.0875', '1.0891', '25000', -40],
    ['AAPL', 'Long', '228.50', '231.07', '50', 128.5],
  ];
  for (let n = 0; n < 50; n++) {
    const date = addDays(today, -n);
    const count = counts[n % counts.length];
    if (!count) continue;
    items.forEach(([title, category, priority, time, minutes], i) => {
      planner.goals.push({ id: `${date}-${i}`, title, category, priority, date, time, minutes, repeat: 'Once', done: i < count ? [date] : [], skipped: [] });
    });
    const mins = focus[n % 7];
    planner.sessions.push({ id: `${date}-work`, title: 'Deep work session', date, seconds: (mins - 60) * 60, goalId: `${date}-2` },
      { id: `${date}-study`, title: 'Market research', date, seconds: 3600 });
    if (!n) {
      trades.forEach(([symbol, side, entry, exit, size, pnl], i) => planner.trades.push({
        id: `${date}-t${i}`, date, symbol, side, entry, exit, size, pnl,
        strategy: ['Breakout', 'Reversal', 'Momentum'][i], emotion: 'Calm', notes: '',
      }));
    } else {
      planner.trades.push({ id: date, date, symbol: ['NVDA', 'BTC/USD', 'MSFT'][n % 3], side: n % 2 ? 'Long' : 'Short',
        entry: '', exit: '', size: '', pnl: returns[n % returns.length], strategy: 'Breakout', emotion: '', notes: '' });
    }
  }
  return planner;
}
