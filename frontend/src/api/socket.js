import { io } from 'socket.io-client';
import { BASE_URL } from './client';

let socket = null;

export function connectSocket() {
  const token = localStorage.getItem('accessToken');
  if (!token) return null;

  if (socket) {
    socket.disconnect();
  }

  socket = io(BASE_URL, {
    auth: { token },
    transports: ['websocket'],
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
