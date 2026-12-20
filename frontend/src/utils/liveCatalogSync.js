// Live Catalog Sync: real-time SSE + cross-tab BroadcastChannel + tab-focus invalidation

import { invalidateApiCache } from './apiCache';
import { resetPrefetchCaches } from './prefetch';

const CHANNEL_NAME = 'mobifys_catalog_sync';
const listeners = new Set();

let eventSource = null;
let broadcastChannel = null;
let lifecycleListenersAttached = false;
let lastNotifiedVersion = 0;
let lastTriggerTs = 0;

const getApiBaseUrl = () => import.meta.env.VITE_API_URL || '/api';

const ensureBroadcastChannel = () => {
  if (
    typeof window === 'undefined' ||
    typeof BroadcastChannel === 'undefined' ||
    broadcastChannel
  ) {
    return broadcastChannel;
  }
  try {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    broadcastChannel.onmessage = (event) => {
      if (event?.data?.type === 'catalog-update') {
        dispatchSync(event.data.payload || {});
      }
    };
  } catch {
    broadcastChannel = null;
  }
  return broadcastChannel;
};

const dispatchSync = (payload = {}) => {
  const incomingVersion = Number(payload.version || 0);
  if (incomingVersion > 0) {
    if (incomingVersion <= lastNotifiedVersion) return;
    lastNotifiedVersion = incomingVersion;
  } else {
    const now = Date.now();
    if (now - lastTriggerTs < 150) return;
    lastTriggerTs = now;
  }

  invalidateApiCache();
  resetPrefetchCaches();

  listeners.forEach((listener) => {
    try {
      listener(payload);
    } catch {
      // Isolate listener errors
    }
  });
};

const startEventStream = () => {
  if (
    typeof window === 'undefined' ||
    typeof EventSource === 'undefined' ||
    eventSource
  ) {
    return;
  }

  try {
    const url = `${getApiBaseUrl().replace(/\/$/, '')}/products/events`;
    const source = new EventSource(url, { withCredentials: true });
    let connectedVersion = null;

    source.addEventListener('connected', (event) => {
      try {
        const data = JSON.parse(event.data || '{}');
        if (connectedVersion !== null && data.version > connectedVersion) {
          dispatchSync({ version: data.version, scope: 'reconnect' });
        } else if (data.version) {
          lastNotifiedVersion = Math.max(lastNotifiedVersion, Number(data.version));
        }
        connectedVersion = Number(data.version || 0);
      } catch {
        // Ignore malformed connected event
      }
    });

    source.addEventListener('catalog-update', (event) => {
      try {
        const data = JSON.parse(event.data || '{}');
        dispatchSync(data);
      } catch {
        dispatchSync({ scope: 'catalog' });
      }
    });

    eventSource = source;
  } catch {
    eventSource = null;
  }
};

const stopEventStream = () => {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
};

const handleVisibilityOrFocus = () => {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    return;
  }
  dispatchSync({ scope: 'focus' });
};

const attachLifecycleListeners = () => {
  if (typeof window === 'undefined' || lifecycleListenersAttached) return;
  lifecycleListenersAttached = true;
  window.addEventListener('focus', handleVisibilityOrFocus);
  window.addEventListener('online', handleVisibilityOrFocus);
  document.addEventListener('visibilitychange', handleVisibilityOrFocus);
};

const detachLifecycleListeners = () => {
  if (typeof window === 'undefined' || !lifecycleListenersAttached) return;
  lifecycleListenersAttached = false;
  window.removeEventListener('focus', handleVisibilityOrFocus);
  window.removeEventListener('online', handleVisibilityOrFocus);
  document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
};

export const notifyLocalCatalogMutation = (payload = {}) => {
  invalidateApiCache();
  resetPrefetchCaches();

  const channel = ensureBroadcastChannel();
  if (channel) {
    try {
      channel.postMessage({ type: 'catalog-update', payload });
    } catch {
      // Ignore closed channel
    }
  }

  dispatchSync(payload);
};

export const subscribeLiveCatalogSync = (callback) => {
  if (typeof callback !== 'function') return () => {};

  listeners.add(callback);
  ensureBroadcastChannel();
  startEventStream();
  attachLifecycleListeners();

  return () => {
    listeners.delete(callback);
    if (listeners.size === 0) {
      stopEventStream();
      detachLifecycleListeners();
    }
  };
};
