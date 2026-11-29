import { USE_MOCKS } from '@/api/config';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { getSocketToken } from '@/api/client';

const JOIN_EVENT = 'join-claim';
const CHANGED_EVENT = 'messages-changed';

export const messagesKey = (claimId: string) => ['messages', claimId] as const;

export const unreadCountsKey = ['unread-counts'] as const;

const isMockMode = USE_MOCKS;

// the socket can live on its own address, for example when the API is behind a proxy that has no websockets
const SOCKET_URL =
  import.meta.env['VITE_SOCKET_URL'] ?? import.meta.env['VITE_API_BASE_URL'];

// the key is asked again on every connect, so a reconnect never uses an old one
const connectSocket = () =>
  io(SOCKET_URL, {
    withCredentials: true,
    auth: (giveToken) => {
      getSocketToken()
        .then((token) => giveToken({ token }))
        .catch(() => giveToken({}));
    },
  });

export const useMessageSocket = (claimId: string, enabled: boolean) => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || isMockMode) {
      return;
    }

    const socket = connectSocket();

    socket.on('connect', () => socket.emit(JOIN_EVENT, claimId));

    socket.on(CHANGED_EVENT, () => {
      void queryClient.invalidateQueries({ queryKey: messagesKey(claimId) });
      void queryClient.invalidateQueries({ queryKey: unreadCountsKey });
    });

    // messages sent while the connection was down never came through the socket, so read them again
    socket.io.on('reconnect', () => {
      void queryClient.invalidateQueries({ queryKey: messagesKey(claimId) });
      void queryClient.invalidateQueries({ queryKey: unreadCountsKey });
    });

    return () => {
      socket.disconnect();
    };
  }, [claimId, enabled, queryClient]);
};

// for lists: the server puts every connection in its own user room,
// so there is nothing to join and any claim of this user can report a change
export const useMessageListSocket = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (isMockMode) {
      return;
    }

    const socket = connectSocket();

    socket.on(CHANGED_EVENT, (claimId: unknown) => {
      if (typeof claimId === 'string') {
        void queryClient.invalidateQueries({ queryKey: messagesKey(claimId) });
        void queryClient.invalidateQueries({ queryKey: unreadCountsKey });
      }
    });

    socket.io.on('reconnect', () => {
      void queryClient.invalidateQueries({ queryKey: ['messages'] });
      void queryClient.invalidateQueries({ queryKey: unreadCountsKey });
    });

    return () => {
      socket.disconnect();
    };
  }, [queryClient]);
};
