import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import { getSocket } from '../api/socket';
import { useAuth } from '../context/AuthContext.jsx';
import BridgeHeader from '../components/BridgeHeader.jsx';
import AlertFeed from '../components/AlertFeed.jsx';
import IncidentBoard from '../components/IncidentBoard.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import ChangePasswordModal from '../components/ChangePasswordModal.jsx';
import DemoBanner from '../components/DemoBanner.jsx';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState([]);
  const [connected, setConnected] = useState(false);
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);

  // An admin-issued temp password (new account, or an admin-triggered
  // reset) leaves the account flagged force_password_change. The backend
  // enforces this on every route except the password-change endpoint
  // itself, so there's no point loading dashboard data — it will 403.
  const mustChangePassword = !!user.force_password_change;

  useEffect(() => {
    if (mustChangePassword) return undefined;

    client.get('/organizations').then(({ data }) => setOrgs(data.organizations));

    const socket = getSocket();
    if (!socket) return undefined;
    setConnected(socket.connected);
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [mustChangePassword]);

  if (mustChangePassword) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <ChangePasswordModal
          forced
          onClose={async () => {
            await logout();
            navigate('/login');
          }}
        />
      </div>
    );
  }

  const myOrg = orgs.find((o) => o.id === user.org_id);
  const partnerOrg = orgs.find((o) => o.id !== user.org_id);

  return (
    <div className="min-h-screen flex flex-col">
      <BridgeHeader orgName={myOrg?.name} partnerName={partnerOrg?.name} connected={connected} />
      <DemoBanner userEmail={user.email} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-3 gap-5 min-h-0">
        <div className="lg:col-span-1 h-[calc(100vh-140px)]">
          <AlertFeed />
        </div>
        <div className="lg:col-span-1 h-[calc(100vh-140px)]">
          <IncidentBoard selectedId={selectedIncidentId} onSelect={setSelectedIncidentId} />
        </div>
        <div className="lg:col-span-1 h-[calc(100vh-140px)]">
          <ChatPanel incidentId={selectedIncidentId} />
        </div>
      </main>
    </div>
  );
}
