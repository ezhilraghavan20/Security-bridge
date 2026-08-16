import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ChangePasswordModal from './ChangePasswordModal.jsx';

export default function BridgeHeader({ orgName, partnerName, connected }) {
  const { user, logout } = useAuth();
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  return (
    <header className="border-b border-base-700 bg-base-900">
      <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="font-display font-semibold text-sm tracking-wide text-slate-200">SECURITY BRIDGE</span>

          {/* Signature element: the bridge seam — two org-colored nodes joined by
              a line that pulses when the realtime channel is live. */}
          <div className="flex items-center gap-2 pl-4 border-l border-base-700">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-bridge-alpha" />
              <span className="text-xs text-slate-400 font-display">{orgName || '—'}</span>
            </span>
            <span className="relative w-10 h-px bg-base-600 overflow-hidden">
              {connected && (
                <span className="absolute inset-y-0 left-0 w-2 bg-mint animate-[pulse-travel_1.8s_linear_infinite]" />
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-bridge-bravo" />
              <span className="text-xs text-slate-400 font-display">{partnerName || '—'}</span>
            </span>
            <span className={`ml-2 text-[10px] font-display uppercase tracking-wide px-1.5 py-0.5 rounded ${connected ? 'text-mint bg-mint/10' : 'text-slate-500 bg-base-800'}`}>
              {connected ? 'live' : 'offline'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user?.role === 'admin' && (
            <Link
              to="/team"
              className="text-xs text-slate-400 hover:text-slate-200 border border-base-600 hover:border-base-500 rounded px-2.5 py-1.5 transition-colors"
            >
              Team
            </Link>
          )}
          <button
            onClick={() => setShowPasswordModal(true)}
            className="text-xs text-slate-400 hover:text-slate-200 border border-base-600 hover:border-base-500 rounded px-2.5 py-1.5 transition-colors"
          >
            Password
          </button>
          <div className="text-right leading-tight pl-1">
            <div className="text-xs text-slate-300">{user?.email}</div>
            <div className="text-[10px] text-slate-500 uppercase font-display">{user?.role}</div>
          </div>
          <button
            onClick={logout}
            className="text-xs text-slate-400 hover:text-slate-200 border border-base-600 hover:border-base-500 rounded px-2.5 py-1.5 transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>

      {showPasswordModal && <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />}

      <style>{`
        @keyframes pulse-travel {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(500%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-\\[pulse-travel_1\\.8s_linear_infinite\\] { animation: none; }
        }
      `}</style>
    </header>
  );
}
