import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function Team() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ email: '', role: 'analyst' });
  const [creating, setCreating] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState(null); // { email, tempPassword }
  const [error, setError] = useState(null);

  async function loadUsers() {
    const { data } = await client.get('/users');
    setUsers(data.users);
  }

  useEffect(() => {
    if (user.role === 'admin') loadUsers();
  }, [user.role]);

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-center px-4">
        <p className="text-sm text-slate-400">Team management is available to org admins only.</p>
        <Link to="/" className="text-sm text-mint hover:text-mint/80">Back to dashboard</Link>
      </div>
    );
  }

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const { data } = await client.post('/users', form);
      setRevealedSecret({ email: data.user.email, tempPassword: data.tempPassword, kind: 'created' });
      setForm({ email: '', role: 'analyst' });
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(u) {
    const path = u.is_active ? 'deactivate' : 'activate';
    await client.patch(`/users/${u.id}/${path}`);
    loadUsers();
  }

  async function handleResetPassword(u) {
    const { data } = await client.patch(`/users/${u.id}/reset-password`);
    setRevealedSecret({ email: u.email, tempPassword: data.tempPassword, kind: 'reset' });
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-base-700 bg-base-900">
        <div className="max-w-4xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-xs text-slate-400 hover:text-slate-200">&larr; Dashboard</Link>
            <span className="font-display font-semibold text-sm text-slate-200">Team</span>
          </div>
          <span className="text-xs text-slate-500 font-display uppercase">{user.role} view</span>
        </div>
      </header>

      <main className="max-w-4xl w-full mx-auto px-6 py-8 flex-1">
        {revealedSecret && (
          <div className="mb-6 rounded-lg border border-mint/30 bg-mint/5 px-4 py-3">
            <p className="text-sm text-slate-200">
              {revealedSecret.kind === 'created' ? 'User created.' : 'Password reset.'} One-time temp password for{' '}
              <span className="font-display">{revealedSecret.email}</span>:
            </p>
            <p className="font-display text-mint text-sm mt-1 select-all">{revealedSecret.tempPassword}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Share this out-of-band. It won't be shown again — this build has no email delivery configured.
            </p>
            <button onClick={() => setRevealedSecret(null)} className="text-[11px] text-slate-400 hover:text-slate-200 mt-2">
              Dismiss
            </button>
          </div>
        )}

        <form onSubmit={handleCreate} className="bg-base-900 border border-base-700 rounded-lg p-4 mb-6 flex items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs text-slate-400 mb-1 font-display">EMAIL</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="new.analyst@yourorg.example"
              className="w-full rounded bg-base-800 border border-base-600 px-2.5 py-1.5 text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-mint/50"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1 font-display">ROLE</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="rounded bg-base-800 border border-base-600 px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-mint/50"
            >
              <option value="analyst">analyst</option>
              <option value="admin">admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="rounded bg-mint/90 hover:bg-mint text-base-950 text-sm font-semibold px-4 py-1.5 disabled:opacity-50"
          >
            Add user
          </button>
        </form>
        {error && <p className="text-signal-critical text-sm mb-4">{error}</p>}

        <div className="bg-base-900 border border-base-700 rounded-lg divide-y divide-base-700">
          {users.map((u) => (
            <div key={u.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-sm text-slate-200">{u.email}</p>
                <p className="text-[11px] text-slate-500 font-display uppercase">
                  {u.role} · {u.is_active ? 'active' : 'deactivated'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => handleResetPassword(u)} className="text-[11px] text-slate-400 hover:text-mint">
                  Reset password
                </button>
                <button
                  onClick={() => handleToggleActive(u)}
                  className={`text-[11px] ${u.is_active ? 'text-signal-high hover:text-signal-critical' : 'text-mint hover:text-mint/80'}`}
                >
                  {u.is_active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
          {users.length === 0 && <p className="text-sm text-slate-500 px-4 py-6 text-center">No other users yet.</p>}
        </div>
      </main>
    </div>
  );
}
