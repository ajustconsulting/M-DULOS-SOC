import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';

export function useServerMeta(serverId: string | undefined): {
  server: ServerPublic | null;
  loading: boolean;
} {
  const { token } = useAuth();
  const [server, setServer] = useState<ServerPublic | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!serverId) {
      setServer(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, { token })
      .then((r) => {
        if (!cancelled) setServer(r.server);
      })
      .catch(() => {
        if (!cancelled) setServer(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [serverId, token]);

  return { server, loading };
}
