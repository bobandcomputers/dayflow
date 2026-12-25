import { z } from 'zod';
import { categories, priorities, type Planner } from './planner';

const date = z.iso.date();
const id = z.string().min(1).max(100);
const title = z.string().trim().min(1).max(120);
const seconds = z.int().nonnegative();
const zone = z.string().max(100).refine(value => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; }
  catch { return false; }
});

export const plannerSchema = z.object({
  settings: z.object({
    name: z.string().trim().min(1).max(60), zone,
    currency: z.string().regex(/^[A-Z]{3}$/), theme: z.enum(['dark', 'light']),
  }),
  goals: z.array(z.object({
    id, date, title, category: z.enum(categories), priority: z.enum(priorities),
    time: z.union([z.literal(''), z.iso.time()]), minutes: z.int().min(1).max(1440),
    repeat: z.enum(['Once', 'Daily', 'Weekly']), until: date.optional(), done: z.array(date), skipped: z.array(date),
  })),
  trades: z.array(z.object({
    id, date, symbol: z.string().trim().min(1).max(72), side: z.enum(['Long', 'Short']),
    entry: z.string().max(80), exit: z.string().max(80), size: z.string().max(80),
    pnl: z.number().min(-99999999999).max(99999999999),
    strategy: z.string().max(80), emotion: z.string().max(80), notes: z.string().max(3000),
  })),
  sessions: z.array(z.object({ id, date, title, seconds, goalId: z.string().optional() })),
  timer: z.object({
    date, title, goalId: z.string().optional(), startedAt: seconds.nullable(),
    elapsed: seconds, duration: seconds.max(86400),
  }).nullable(),
  notes: z.record(date, z.string().max(5000)),
}) satisfies z.ZodType<Planner>;
