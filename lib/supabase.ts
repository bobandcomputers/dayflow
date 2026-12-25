import { createClient } from '@supabase/supabase-js';
import { blankPlanner, type Planner } from './planner';
import { Conflict, type Account, type AuthForm } from './storage';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export async function load(): Promise<Account | null> {
  const { data: { session }, error } = await db.auth.getSession();
  if (error) throw error;
  if (!session) return null;
  const { user } = session;
  const { data, error: readError } = await db.from('planners').select('revision, data').eq('id', user.id).maybeSingle();
  if (readError) throw readError;
  const record = data ?? { revision: 0, data: blankPlanner(user.user_metadata.name || 'Planner') };
  if (!data) {
    const { error } = await db.from('planners').insert({ id: user.id, ...record });
    if (error) throw error;
  }
  return { id: user.id, email: user.email!, ...record };
}

export async function save(id: string, revision: number, data: Planner) {
  const { data: saved, error } = await db.from('planners').update({ revision: revision + 1, data })
    .eq('id', id).eq('revision', revision).select('revision').maybeSingle();
  if (error) throw error;
  if (!saved) throw new Conflict();
}

export async function auth({ action, email, password, name }: AuthForm) {
  if (action === 'reset') {
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/?recover=1` });
    if (error) throw error;
    return null;
  }
  if (action === 'newPassword') {
    const { error } = await db.auth.updateUser({ password });
    if (error) throw error;
    history.replaceState(null, '', '/');
    return load();
  }
  const { data, error } = action === 'signup'
    ? await db.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: location.origin } })
    : await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session ? load() : null;
}

export async function logout() {
  const { error } = await db.auth.signOut({ scope: 'local' });
  if (error) throw error;
}
