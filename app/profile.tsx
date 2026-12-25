import { LogIn, LogOut, Moon, RotateCcw, Sun, UserPlus } from 'lucide-react';
import { demoPlanner } from '@/lib/demo';
import { useApp } from './store';
import { Avatar, Heading } from './ui';

export function ProfilePage() {
  const { data, edit, email, open, signOut } = useApp();
  const { settings } = data;
  const zones = [...new Set([settings.zone, 'UTC', ...Intl.supportedValuesOf('timeZone')])];
  const currencies = [...new Set(['USD', 'EUR', 'GBP', 'JPY', ...Intl.supportedValuesOf('currency')])];
  return <>
    <Heading title="Profile & settings"/>
    <div className="grid profile-page">
      <form className="panel card fields" onSubmit={e => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const name = String(form.get('name')).trim();
        if (!name) return;
        edit(d => { d.settings = { ...d.settings, name, currency: String(form.get('currency')), zone: String(form.get('zone')) }; }, 'Settings saved');
      }}>
        <h2>Preferences</h2>
        <label>Display name<input name="name" defaultValue={settings.name} pattern=".*\S.*" maxLength={60} required/></label>
        <label>Time zone<select name="zone" defaultValue={settings.zone}>{zones.map(zone => <option key={zone}>{zone}</option>)}</select></label>
        <label>Trading currency<select name="currency" defaultValue={settings.currency}>{currencies.map(currency => <option key={currency}>{currency}</option>)}</select><small>Changing currency updates labels only. Amounts aren’t converted.</small></label>
        <button className="primary">Save changes</button>
      </form>
      <div className="stack">
        <section className="card panel profile-info fields">
          <div><Avatar/><div><h2>{settings.name}</h2><small>{email || 'Demo account'}</small></div></div>
          {email ? <button onClick={signOut} className="secondary"><LogOut size={17}/>Sign out</button> : <>
            <p>Demo changes stay in this browser. Create a private account to start with an empty planner and sync across devices.</p>
            <button className="primary" onClick={() => open({ kind: 'auth', initial: 'signup' })}><UserPlus size={18}/>Create account</button>
            <button className="secondary" onClick={() => open({ kind: 'auth', initial: 'login' })}><LogIn size={17}/>Sign in</button>
            <button className="text-link" onClick={() => open({ kind: 'confirm', title: 'Reset demo?', text: 'This replaces all demo changes with fresh sample data.', label: 'Reset demo', onConfirm: () => { edit(d => Object.assign(d, demoPlanner())); location.hash = 'today'; } })}><RotateCcw size={16}/>Reset demo</button>
          </>}
        </section>
        <section className="card panel panel-head"><h2>Appearance</h2><div className="segmented">
          <button className={settings.theme === 'dark' ? 'active' : ''} onClick={() => edit(d => { d.settings.theme = 'dark'; })}><Moon size={16}/>Dark</button>
          <button className={settings.theme === 'light' ? 'active' : ''} onClick={() => edit(d => { d.settings.theme = 'light'; })}><Sun size={16}/>Light</button>
        </div></section>
      </div>
    </div>
  </>;
}
