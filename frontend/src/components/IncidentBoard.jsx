import { useEffect, useState } from 'react';
import client from '../api/client';
import { getSocket } from '../api/socket';
import SeverityBadge from './SeverityBadge.jsx';

const EMPTY_FORM = { title: '', description: '', severity: 'medium' };

export default function IncidentBoard({ selectedId, onSelect }) {
  const [incidents, setIncidents] = useState([]);
  const [total, setTotal] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const PAGE_SIZE = 25;

  useEffect(() => {
    client.get('/incidents', { params: { limit: PAGE_SIZE, offset: 0 } }).then(({ data }) => {
      setIncidents(data.incidents);
      setTotal(data.total);
    });

    const socket = getSocket();
    if (!socket) return;
    const onIncidentEvent = ({ incident }) => {
      setIncidents((prev) => {
        const next = prev.filter((i) => i.id !== incident.id);
        return [incident, ...next].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
      });
    };
    socket.on('incident:event', onIncidentEvent);
    return () => socket.off('incident:event', onIncidentEvent);
  }, []);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const { data } = await client.get('/incidents', { params: { limit: PAGE_SIZE, offset: incidents.length } });
      setIncidents((prev) => [...prev, ...data.incidents]);
      setTotal(data.total);
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await client.post('/incidents', form);
      setForm(EMPTY_FORM);
      setShowForm(false);
      onSelect(data.incident.id);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to open incident');
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(incident, status) {
    await client.patch(`/incidents/${incident.id}/status`, { status });
  }

  return (
    <div className="bg-base-900 border border-base-700 rounded-lg flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-base-700">
        <h2 className="font-display text-sm font-semibold text-slate-200">Joint incidents</h2>
        <button onClick={() => setShowForm((v) => !v)} className="text-xs text-mint hover:text-mint/80 font-medium">
          {showForm ? 'Cancel' : '+ Open incident'}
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
          <div className="flex items-center justify-between">
            <select
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className="rounded bg-base-800 border border-base-600 px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-mint/50"
            >
              {['low', 'medium', 'high', 'critical'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-mint/90 hover:bg-mint text-base-950 text-xs font-semibold px-3 py-1.5 disabled:opacity-50"
            >
              Open with partner org
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-base-700">
        {incidents.length === 0 && (
          <p className="text-sm text-slate-500 px-4 py-6 text-center">No joint incidents yet.</p>
        )}
        {incidents.map((incident) => (
          <button
            key={incident.id}
            onClick={() => onSelect(incident.id)}
            className={`w-full text-left px-4 py-3 transition-colors ${selectedId === incident.id ? 'bg-base-800' : 'hover:bg-base-800/60'}`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium text-slate-200">{incident.title}</p>
              <SeverityBadge severity={incident.severity} />
            </div>
            <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{incident.description}</p>
            <div className="flex items-center justify-between mt-2">
              <span className="text-[10px] text-slate-500 font-display uppercase">{incident.status}</span>
              <select
                value={incident.status}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => updateStatus(incident, e.target.value)}
                className="text-[11px] bg-base-800 border border-base-600 rounded px-1.5 py-1 focus:outline-none"
              >
                {['open', 'investigating', 'contained', 'resolved'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </button>
        ))}
        {incidents.length < total && (
          <div className="px-4 py-3 text-center">
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="text-xs text-slate-400 hover:text-mint disabled:opacity-50"
            >
              {loadingMore ? 'Loading…' : `Load more (${total - incidents.length} remaining)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
