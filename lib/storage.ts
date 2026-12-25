import type { Planner } from './planner';

export type Account = { id: string; email: string; revision: number; data: Planner; recoveryCode?: string };
export type AuthForm = { action: 'signup' | 'login' | 'reset' | 'newPassword'; name: string; email: string; password: string; code: string };
export const hosted = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const demoKey = 'dayflow-demo-v1';
export class Conflict extends Error {}

async function localRequest(body: Record<string, unknown>) {
  const payload = JSON.stringify(body);
  const response = await fetch('/api/planner', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: payload, keepalive: new TextEncoder().encode(payload).byteLength < 60000,
  });
  const result = await response.json();
  if (response.status === 409) throw new Conflict(result.error);
  if (!response.ok) throw new Error(result.error);
  return result;
}

export async function load(): Promise<Account | null> {
  if (hosted) return (await import('./supabase')).load();
  return localRequest({ action: 'load' });
}
export async function auth(input: AuthForm): Promise<Account | null> {
  if (hosted) return (await import('./supabase')).auth(input);
  return localRequest({ ...input, zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
}
export async function logout() {
  if (hosted) return (await import('./supabase')).logout();
  await localRequest({ action: 'logout' });
}
export async function save(id: string, revision: number, data: Planner) {
  if (hosted) return (await import('./supabase')).save(id, revision, data);
  await localRequest({ action: 'save', id, revision, data });
}
