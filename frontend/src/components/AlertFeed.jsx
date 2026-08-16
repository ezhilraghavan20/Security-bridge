import { useEffect, useState } from 'react';
import client from '../api/client';
import { getSocket } from '../api/socket';
import { useAuth } from '../context/AuthContext.jsx';
import SeverityBadge from './SeverityBadge.jsx';

const EMPTY_FORM = { title: '', description: '', severity: 'medium', iocType: '', iocValue: '', shared: false };

export default function AlertFeed() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [total, setTotal] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const PAGE_SIZE = 25;

  useEffect(() => {
    client.get('/alerts', { params: { limit: PAGE_SIZE, offset: 0 } }).then(({ data }) => {
      setAlerts(data.alerts);
      setTotal(data.total);
    });

    const socket = getSocket();
    if (!socket) return;
    const onAlertEvent = ({ alert }) => {
      setAlerts((prev) => {
        const next = prev.filter((a) => a.id !== alert.id);
        return [alert, ...next].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      });
      setTotal((prev) => (alerts.some((a) => a.id === alert.id) ? prev : prev + 1));
    };
    socket.on('alert:event', onAlertEvent);
    return () => socket.off('alert:event', onAlertEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const { data } = await client.get('/alerts', { params: { limit: PAGE_SIZE, offset: alerts.length } });
      setAlerts((prev) => [...prev, ...data.alerts]);
      setTotal(data.total);
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await client.post('/alerts', form);
      setForm(EMPTY_FORM);
      setShowForm(false);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to create alert');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleShare(alert) {
    if (alert.org_id !== user.org_id) return;
    await client.patch(`/alerts/${alert.id}/share`, { shared: !alert.shared });
  }

  async function updateStatus(alert, status) {
    await client.patch(`/alerts/${alert.id}/status`, { status });
  }

  return (
    <div className="bg-base-900 border border-base-700 rounded-lg flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-base-700">
        <h2 className="font-display text-sm font-semibold text-slate-200">Alert feed</h2>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="text-xs text-mint hover:text-mint/80 font-medium"
        >
          {showForm ? 'Cancel' : '+ New alert'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="px-4 py-3 border-b border-base-700 space-y-2 bg-base-800/50">
          <input
            required
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full rounded bg-base-800 border border-base-600 px-2.5 py-1.5 text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-mint/50"
          />
          <textarea
            required
            placeholder="Description"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded bg-base-800 border border-base-600 px-2.5 py-1.5 text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-mint/50"
          />
          <div className="flex gap-2">
            <input
              placeholder="IOC type (e.g. ip, hash, domain)"
              value={form.iocType}
              onChange={(e) => setForm({ ...form, iocType: e.target.value })}
              className="flex-1 rounded bg-base-800 border border-base-600 px-2.5 py-1.5 text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-mint/50"
            />
            <input
              placeholder="IOC value"
              value={form.iocValue}
              onChange={(e) => setForm({ ...form, iocValue: e.target.value })}
              className="flex-1 rounded bg-base-800 border border-base-600 px-2.5 py-1.5 text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-mint/50"
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <select
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className="rounded bg-base-800 border border-base-600 px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-mint/50"
            >
              {['low', 'medium', 'high', 'critical'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-400">
              <input
                type="checkbox"
                checked={form.shared}
                onChange={(e) => setForm({ ...form, shared: e.target.checked })}
                className="rounded border-base-600"
              />
              Share with partner org
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-mint/90 hover:bg-mint text-base-950 text-xs font-semibold px-3 py-1.5 disabled:opacity-50"
            >
              Publish
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-base-700">
        {alerts.length === 0 && (
          <p className="text-sm text-slate-500 px-4 py-6 text-center">No alerts yet. Publish one to get started.</p>
        )}
        {alerts.map((alert) => (
          <div key={alert.id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-200">{alert.title}</p>
                <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{alert.description}</p>
                {alert.ioc_value && (
                  <p className="text-[11px] text-slate-500 mt-1 font-display">
                    {alert.ioc_type}: {alert.ioc_value}
                  </p>
                )}
              </div>
              <SeverityBadge severity={alert.severity} />
            </div>
            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${alert.org_id === user.org_id ? 'bg-bridge-alpha' : 'bg-bridge-bravo'}`} />
                <span className="text-[10px] text-slate-500 font-display uppercase">
                  {alert.org_id === user.org_id ? 'your org' : 'partner org'} · {alert.status.replace('_', ' ')}
                  {alert.shared ? ' · shared' : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {alert.org_id === user.org_id && (
                  <button onClick={() => toggleShare(alert)} className="text-[11px] text-slate-400 hover:text-mint">
                    {alert.shared ? 'Unshare' : 'Share'}
                  </button>
                )}
                <select
                  value={alert.status}
                  onChange={(e) => updateStatus(alert, e.target.value)}
                  className="text-[11px] bg-base-800 border border-base-600 rounded px-1.5 py-1 focus:outline-none"
                >
                  {['open', 'investigating', 'resolved', 'false_positive'].map((s) => (
                    <option key={s} value={s}>{s.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ))}
        {alerts.length < total && (
          <div className="px-4 py-3 text-center">
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="text-xs text-slate-400 hover:text-mint disabled:opacity-50"
            >
              {loadingMore ? 'Loading…' : `Load more (${total - alerts.length} remaining)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
