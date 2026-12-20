// Response Middleware: Brotli/Gzip JSON compression and public HTTP cache headers

import zlib from 'node:zlib';

const MIN_COMPRESS_BYTES = 1024;

// --- Encoding Negotiation ---
const selectEncoding = (acceptEncoding = '') => {
  const header = String(acceptEncoding).toLowerCase();
  if (header.includes('br')) return 'br';
  if (header.includes('gzip')) return 'gzip';
  return null;
};

const compressBuffer = (buffer, encoding) =>
  new Promise((resolve, reject) => {
    if (encoding === 'br') {
      zlib.brotliCompress(
        buffer,
        {
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
          },
        },
        (err, out) => (err ? reject(err) : resolve(out))
      );
      return;
    }

    zlib.gzip(buffer, { level: 6 }, (err, out) =>
      err ? reject(err) : resolve(out)
    );
  });

// --- JSON Response Compression Middleware ---
export const jsonCompression = () => (req, res, next) => {
  const originalJson = res.json.bind(res);

  res.json = (body) => {
    if (res.statusCode >= 400) {
      res.setHeader('Cache-Control', 'no-store');
    }

    const encoding =
      req.method === 'HEAD' ||
      res.headersSent ||
      res.statusCode === 204 ||
      res.statusCode === 304 ||
      res.getHeader('Content-Encoding')
        ? null
        : selectEncoding(req.headers['accept-encoding']);

    if (!encoding) {
      return originalJson(body);
    }

    const replacer = req.app.get('json replacer');
    const spaces = req.app.get('json spaces');
    const serialized = JSON.stringify(body, replacer, spaces);

    if (serialized === undefined) {
      return originalJson(body);
    }

    const rawBuffer = Buffer.from(serialized, 'utf8');
    if (rawBuffer.length < MIN_COMPRESS_BYTES) {
      return originalJson(body);
    }

    compressBuffer(rawBuffer, encoding)
      .then((compressed) => {
        if (res.headersSent) return;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', encoding);
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', compressed.length);
        res.end(compressed);
      })
      .catch(() => {
        if (!res.headersSent) {
          originalJson(body);
        }
      });

    return res;
  };

  next();
};

// --- Public Cache-Control Header Helper ---
export const publicCacheControl = (maxAgeSeconds = 30, swrSeconds = 60) => (
  req,
  res,
  next
) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    res.setHeader(
      'Cache-Control',
      `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${swrSeconds}`
    );
  }
  next();
};

export const noStoreCacheControl = () => (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
};
