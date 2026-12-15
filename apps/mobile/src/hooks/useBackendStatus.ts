import { useEffect, useState } from 'react';
import { apiUrl, checkReadiness, type BackendStatus } from '../services/api/client';

export function useBackendStatus() {
  const [status, setStatus] = useState<BackendStatus>(apiUrl ? 'checking' : 'unconfigured');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setStatus(apiUrl ? 'checking' : 'unconfigured');
    void checkReadiness(controller.signal).then(result => {
      if (!controller.signal.aborted) setStatus(result);
    });
    return () => controller.abort();
  }, [attempt]);
  return { status, refresh: () => setAttempt(n => n + 1) };
}
