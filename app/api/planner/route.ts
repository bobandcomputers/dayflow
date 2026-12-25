import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { blankPlanner } from '@/lib/planner';
import { plannerSchema } from '@/lib/validate';

export const runtime = 'nodejs';
const sessionKey = 'dayflow-session';
const lifetime = 60 * 60 * 24 * 30;
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
type Account = { id: string; email: string; password: string; recovery: string; revision: number; planner: string };
let instance: DatabaseSync | undefined;

function database() {
  if (instance) return instance;
  const dir = resolve(/*turbopackIgnore: true*/ process.env.DAYFLOW_DATA_DIR || './data');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(resolve(dir, 'dayflow.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
      recovery TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, planner TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts (email TEXT PRIMARY KEY, hits INTEGER NOT NULL, until INTEGER NOT NULL);
  `);
  instance = db;
  return db;
}

async function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 64,
    { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, result) => err ? reject(err) : resolve(result)));
}

function result(user: Account) {
  return { id: user.id, email: user.email, revision: user.revision, data: JSON.parse(user.planner) };
}

export async function POST(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return fail('Use the configured Supabase connection.', 404);
  if (process.env.VERCEL) return fail('Configure Supabase before deploying to Vercel.', 503);
  if (!request.headers.get('content-type')?.startsWith('application/json') || request.headers.get('sec-fetch-site') === 'cross-site') {
    return fail('Invalid request', 403);
  }
  if (Number(request.headers.get('content-length')) > 5_000_000) return fail('Planner exceeds the 5 MB storage limit.', 413);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== 'string') return fail('Invalid request');
  const db = database();
  const key = digest(request.cookies.get(sessionKey)?.value || '');
  const now = Date.now();
  if (body.action === 'logout') {
    db.prepare('DELETE FROM sessions WHERE key=?').run(key);
    const response = NextResponse.json(null);
    response.cookies.delete(sessionKey);
    return response;
  }
  if (body.action === 'load' || body.action === 'save') {
    const user = db.prepare(`SELECT users.* FROM sessions JOIN users ON user_id=users.id WHERE key=? AND expires>?`).get(key, now) as Account | undefined;
    if (body.action === 'load') return NextResponse.json(user ? result(user) : null);
    if (!user || user.id !== body.id) return fail('Your session changed. Sign in again.', 401);
    const { revision } = body;
    const parsed = plannerSchema.safeParse(body.data);
    if (!Number.isSafeInteger(revision) || !parsed.success) return fail('Invalid planner data.');
    const write = db.prepare('UPDATE users SET planner=?, revision=revision+1 WHERE id=? AND revision=?').run(JSON.stringify(parsed.data), user.id, revision);
    return write.changes ? NextResponse.json({ revision: revision + 1 }) : fail('Planner changed on another device.', 409);
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  if (!['signup', 'login', 'reset'].includes(body.action) || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254) return fail('Enter a valid email.');
  if (password.length < 8 || password.length > 128) return fail('Password must contain 8–128 characters.');
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(now);
  db.prepare('DELETE FROM attempts WHERE until<=?').run(now);
  const counter = db.prepare('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(email) DO UPDATE SET hits=hits+1 RETURNING hits').get(email, now + 600000);
  if (Number(counter?.hits) > 10) return fail('Try again in 10 minutes.', 429);
  const find = () => db.prepare('SELECT * FROM users WHERE email=?').get(email) as Account | undefined;
  const existing = find();
  const salt = body.action === 'login' && existing ? existing.password.split(':')[0] : token();
  const hash = await derive(password, salt);
  const stored = `${salt}:${hash.toString('hex')}`;
  let recoveryCode: string | undefined;

  if (body.action === 'login') {
    if (!existing || !timingSafeEqual(hash, Buffer.from(existing.password.split(':')[1], 'hex')) || find()?.password !== existing.password) return fail('Email or password is incorrect.', 401);
  } else {
    recoveryCode = randomBytes(18).toString('base64url');
    if (body.action === 'signup') {
      const name = String(body.name ?? '').trim().slice(0, 60);
      if (!name) return fail('Enter your name.');
      const planner = blankPlanner(name, body.zone || 'UTC');
      if (!plannerSchema.safeParse(planner).success) return fail('Invalid time zone.');
      const created = db.prepare('INSERT OR IGNORE INTO users (id,email,password,recovery,planner) VALUES (?,?,?,?,?)')
        .run(randomUUID(), email, stored, digest(recoveryCode), JSON.stringify(planner));
      if (!created.changes) return fail('An account with this email already exists. Sign in instead.');
    } else {
      const changed = db.prepare('UPDATE users SET password=?,recovery=? WHERE email=? AND recovery=?')
        .run(stored, digest(recoveryCode), email, digest(String(body.code || '').trim()));
      if (!changed.changes) return fail('Email or recovery code is incorrect.');
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(existing!.id);
    }
  }
  const user = find()!;
  const session = token();
  db.prepare('DELETE FROM attempts WHERE email=?').run(email);
  db.prepare('DELETE FROM sessions WHERE key=?').run(key);
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(session), user.id, now + lifetime * 1000);
  const response = NextResponse.json({ ...result(user), recoveryCode });
  response.cookies.set(sessionKey, session, { maxAge: lifetime, httpOnly: true, sameSite: 'lax', path: '/',
    secure: request.headers.get('x-forwarded-proto') === 'https' || request.nextUrl.protocol === 'https:' });
  return response;
}
