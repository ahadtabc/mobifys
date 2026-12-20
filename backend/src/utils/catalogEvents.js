// Catalog Events Hub: push real-time SSE notifications on storefront stock & catalog changes

const clients = new Set();
let catalogVersion = Date.now();

const formatSseEvent = (eventName, payload) =>
  `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;

export const getCatalogVersion = () => catalogVersion;

export const emitCatalogUpdate = (meta = {}) => {
  catalogVersion += 1;
  if (clients.size === 0) return;

  const productIds = Array.isArray(meta.productIds)
    ? meta.productIds.map((id) => String(id)).filter(Boolean)
    : [];

  const frame = formatSseEvent('catalog-update', {
    version: catalogVersion,
    scope: meta.scope || 'catalog',
    productIds,
    ts: Date.now(),
  });

  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
};

export const subscribeCatalogEvents = (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write('retry: 3000\n');
  res.write(
    formatSseEvent('connected', {
      version: catalogVersion,
      ts: Date.now(),
    })
  );

  clients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
      clients.delete(res);
    }
  }, 25000);
  heartbeat.unref?.();

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
  });
};
