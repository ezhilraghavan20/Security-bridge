import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login, loading, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await login(email, password);
    if (ok) navigate('/');
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="relative h-9 w-9">
            <span className="absolute left-0 top-1 h-3.5 w-3.5 rounded-full bg-bridge-alpha" />
            <span className="absolute right-0 bottom-1 h-3.5 w-3.5 rounded-full bg-bridge-bravo" />
            <span className="absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 -translate-y-1/2 bg-base-600" />
          </div>
          <span className="font-display font-semibold tracking-wide text-slate-200">SECURITY BRIDGE</span>
        </div>

        <form onSubmit={handleSubmit} className="bg-base-900 border border-base-700 rounded-lg p-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-slate-400 mb-1.5 font-display">
              WORK EMAIL
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md bg-base-800 border border-base-600 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-mint/50 focus:border-mint/50"
              placeholder="you@yourorg.example"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-slate-400 mb-1.5 font-display">
              PASSWORD
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md bg-base-800 border border-base-600 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-mint/50 focus:border-mint/50"
              placeholder="••••••••••"
            />
          </div>

          {error && (
            <p className="text-signal-critical text-sm" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-mint/90 hover:bg-mint text-base-950 font-semibold py-2 text-sm transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-mint/60 focus:ring-offset-2 focus:ring-offset-base-900"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-6 font-display">
          Two organizations. One audited channel.
        </p>

        {/* Demo quick-fill — only visible in dev/demo */}
        <div className="mt-6 border border-base-700 rounded-lg p-4 bg-base-900">
          <p className="text-[10px] font-display uppercase tracking-widest text-mint mb-3">Demo accounts</p>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: 'Apex Admin', email: 'admin@apex.demo' },
              { label: 'Apex Analyst', email: 'analyst@apex.demo' },
              { label: 'Nexus Admin', email: 'admin@nexus.demo' },
              { label: 'Nexus Analyst', email: 'analyst@nexus.demo' },
            ].map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => { setEmail(acct.email); setPassword('ChangeMe123!'); }}
                className="text-left rounded bg-base-800 hover:bg-base-700 border border-base-600 px-2.5 py-2 transition-colors"
              >
                <span className="block text-[11px] font-medium text-slate-300">{acct.label}</span>
                <span className="block text-[10px] text-slate-500 font-display">{acct.email}</span>
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500 mt-2">Password: <span className="font-display text-slate-400">ChangeMe123!</span> · Click any account to prefill</p>
        </div>
      </div>
    </div>
  );
}
