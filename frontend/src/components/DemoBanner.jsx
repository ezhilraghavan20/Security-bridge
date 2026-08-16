import { useState } from 'react';

const DEMO_EMAILS = new Set([
  'admin@apex.demo',
  'analyst@apex.demo',
  'admin@nexus.demo',
  'analyst@nexus.demo',
]);

const SCENARIOS = [
  { icon: '🔴', label: 'Critical — Coordinated APT intrusion campaign', hint: 'Open the active joint incident and read the investigation chat' },
  { icon: '🟠', label: 'High — Spear-phishing targeting both orgs', hint: 'See the shared alert in the feed — visible to both organizations' },
  { icon: '🔒', label: 'Private — Internal S3 misconfiguration', hint: 'Only visible to Apex — log in as Nexus to confirm it\'s hidden' },
  { icon: '💬', label: 'Real-time chat — type a message, watch it appear on the other side', hint: 'Open two windows: one Apex, one Nexus' },
];

export default function DemoBanner({ userEmail }) {
  const [dismissed, setDismissed] = useState(() =>
    sessionStorage.getItem('demoBannerDismissed') === 'true'
  );

  if (!DEMO_EMAILS.has(userEmail) || dismissed) return null;

  function dismiss() {
    sessionStorage.setItem('demoBannerDismissed', 'true');
    setDismissed(true);
  }

  return (
    <div className="bg-base-800 border-b border-mint/30">
      <div className="max-w-7xl mx-auto px-6 py-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-display font-semibold uppercase tracking-widest text-mint border border-mint/40 rounded px-1.5 py-0.5">Demo mode</span>
              <span className="text-xs text-slate-400">Realistic demo data is loaded. Open two windows — one per org — to see real-time sync in action.</span>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {SCENARIOS.map((s) => (
                <span key={s.label} className="text-[11px] text-slate-400" title={s.hint}>
                  {s.icon} <span className="text-slate-300">{s.label}</span>
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Demo accounts: <span className="font-display text-slate-400">admin@apex.demo</span> · <span className="font-display text-slate-400">analyst@apex.demo</span> · <span className="font-display text-slate-400">admin@nexus.demo</span> · <span className="font-display text-slate-400">analyst@nexus.demo</span> — all use password <span className="font-display text-slate-400">ChangeMe123!</span>
            </p>
          </div>
          <button
            onClick={dismiss}
            className="text-slate-500 hover:text-slate-300 text-sm flex-shrink-0 mt-0.5"
            aria-label="Dismiss demo banner"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
