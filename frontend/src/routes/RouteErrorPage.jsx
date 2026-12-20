// RouteErrorPage: route-level error surface (React Router errorElement).
// Chunk-load failures (stale deploy) auto-reload once instead of crashing
// the whole app behind the root error boundary.

import { useEffect } from 'react';
import { Link, useRouteError } from 'react-router-dom';

const CHUNK_RELOAD_FLAG = 'mobifys_chunk_reload_attempted';

const isChunkLoadError = (error) => {
  const message = String(error?.message || error || '');
  return (
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('Loading chunk') ||
    message.includes('ChunkLoadError') ||
    error?.name === 'ChunkLoadError'
  );
};

export default function RouteErrorPage() {
  const error = useRouteError();
  const chunkError = isChunkLoadError(error);
  const isAdminPath =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

  useEffect(() => {
    if (!chunkError) return;
    try {
      if (!window.sessionStorage.getItem(CHUNK_RELOAD_FLAG)) {
        window.sessionStorage.setItem(CHUNK_RELOAD_FLAG, '1');
        window.location.reload();
      }
    } catch {
      // sessionStorage unavailable (private mode): fall through to manual UI.
    }
  }, [chunkError]);

  const handleReload = () => {
    try {
      window.sessionStorage.removeItem(CHUNK_RELOAD_FLAG);
    } catch {
      // ignore
    }
    window.location.reload();
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        padding: '24px',
        textAlign: 'center',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#111827', margin: 0 }}>
        {chunkError ? 'A new version is available' : 'Something went wrong'}
      </h1>
      <p style={{ fontSize: '13.5px', color: '#6b7280', maxWidth: '400px', margin: 0 }}>
        {chunkError
          ? 'The app was updated while this page was open. Reload to get the latest version.'
          : 'This page hit an unexpected error. Reload to continue, or head back home.'}
      </p>
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={handleReload}
          style={{
            height: '40px',
            padding: '0 18px',
            borderRadius: '10px',
            border: 'none',
            backgroundColor: '#ff5722',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Reload Page
        </button>
        <Link
          to={isAdminPath ? '/admin/dashboard' : '/'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            height: '40px',
            padding: '0 18px',
            borderRadius: '10px',
            border: '1px solid #e5e7eb',
            color: '#374151',
            fontSize: '13px',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
