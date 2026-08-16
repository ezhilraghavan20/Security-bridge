import { useState } from 'react';
import client from '../api/client';

export default function ChangePasswordModal({ onClose, forced = false, onSuccess }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState('idle'); // idle | saving | done
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus('saving');
    setError(null);
    try {
      await client.patch('/users/me/password', { currentPassword, newPassword });
      setStatus('done');
      onSuccess?.();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to change password');
      setStatus('idle');
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4">
      <div className="bg-base-900 border border-base-700 rounded-lg p-5 w-full max-w-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-sm font-semibold text-slate-200">
            {forced ? 'Set a new password to continue' : 'Change password'}
          </h3>
          {!forced && (
            <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-sm">✕</button>
          )}
        </div>

        {forced && status !== 'done' && (
          <p className="text-xs text-slate-400 mb-3">
            Your account was set up with a temporary password. Choose a new one to continue.
          </p>
        )}

        {status === 'done' ? (
          <div className="space-y-3">
            <p className="text-sm text-mint">Password updated. Other sessions have been signed out.</p>
            {!forced && (
              <button onClick={onClose} className="text-xs text-slate-400 hover:text-slate-200">Close</button>
            )}
            {forced && (
              <button onClick={onClose} className="text-xs text-mint hover:text-mint/80 font-medium">
                Continue to sign in →
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1 font-display">CURRENT PASSWORD</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded bg-base-800 border border-base-600 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-mint/50"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1 font-display">NEW PASSWORD</label>
              <input
                type="password"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded bg-base-800 border border-base-600 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-mint/50"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                At least 10 characters, with at least 3 of: lowercase, uppercase, numbers, symbols.
              </p>
            </div>
            {error && <p className="text-signal-critical text-sm">{error}</p>}
            <button
              type="submit"
              disabled={status === 'saving'}
              className="w-full rounded bg-mint/90 hover:bg-mint text-base-950 text-sm font-semibold py-1.5 disabled:opacity-50"
            >
              {status === 'saving' ? 'Saving…' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
