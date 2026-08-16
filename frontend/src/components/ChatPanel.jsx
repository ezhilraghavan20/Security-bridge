import { useEffect, useRef, useState } from 'react';
import client from '../api/client';
import { getSocket } from '../api/socket';
import { useAuth } from '../context/AuthContext.jsx';

export default function ChatPanel({ incidentId }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!incidentId) return undefined;
    const socket = getSocket();

    client.get(`/messages/${incidentId}`).then(({ data }) => setMessages(data.messages));
    socket?.emit('incident:join', incidentId);

    const onNewMessage = (msg) => {
      if (msg.incident_id !== incidentId) return;
      setMessages((prev) => [...prev, msg]);
    };
    socket?.on('message:new', onNewMessage);

    return () => {
      socket?.emit('incident:leave', incidentId);
      socket?.off('message:new', onNewMessage);
    };
  }, [incidentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSend(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    const socket = getSocket();
    socket?.emit('message:send', { incidentId, content }, (ack) => {
      if (ack?.error) alert(ack.error);
    });
    setText('');
  }

  if (!incidentId) {
    return (
      <div className="bg-base-900 border border-base-700 rounded-lg h-full flex items-center justify-center">
        <p className="text-sm text-slate-500">Select a joint incident to open its secure channel.</p>
      </div>
    );
  }

  return (
    <div className="bg-base-900 border border-base-700 rounded-lg flex flex-col h-full">
      <div className="px-4 py-3 border-b border-base-700">
        <h2 className="font-display text-sm font-semibold text-slate-200">Secure channel</h2>
        <p className="text-[11px] text-slate-500">Visible only to the two organizations on this incident</p>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <p className="text-sm text-slate-500 text-center py-6">No messages yet. Say hello.</p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === user.id;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${mine ? 'bg-mint/15 text-slate-100' : 'bg-base-800 text-slate-200'}`}>
                {m.content}
              </div>
              <span className="text-[10px] text-slate-500 mt-1 font-display">
                {m.sender_email || m.org_name} · {new Date(m.created_at).toLocaleTimeString()}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="p-3 border-t border-base-700 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message the partner org…"
          maxLength={5000}
          className="flex-1 rounded bg-base-800 border border-base-600 px-3 py-2 text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-mint/50"
        />
        <button
          type="submit"
          className="rounded bg-mint/90 hover:bg-mint text-base-950 text-sm font-semibold px-4 py-2"
        >
          Send
        </button>
      </form>
    </div>
  );
}
