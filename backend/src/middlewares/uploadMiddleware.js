// Upload Middleware: configure Multer for in-memory raster image uploads

import multer from 'multer';

// SVG is intentionally excluded: SVG can carry <script> and would execute
// when served from /uploads (same origin) or the public R2 bucket.
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

// --- Storage & Filter ---
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    const error = new Error('Only JPG, PNG, WebP, or GIF images are allowed');
    error.statusCode = 400;
    cb(error, false);
  }
};

// --- Multer Instance ---
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter,
});

// --- Magic-Byte Sniffing ---
// The mimetype above is client-supplied; verify the actual file signature
// before anything is persisted. Returns the detected mime type or null.
const SIGNATURES = [
  { mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png',
    test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    mime: 'image/gif',
    test: (b) =>
      b.toString('ascii', 0, 4) === 'GIF8',
  },
  {
    mime: 'image/webp',
    test: (b) =>
      b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  },
];

export const sniffImageMimeType = (buffer) => {
  if (!buffer || buffer.length < 4) return null;
  const match = SIGNATURES.find((sig) => sig.test(buffer));
  return match ? match.mime : null;
};

export const assertImageFileSignature = (file) => {
  if (!file?.buffer) return;
  const sniffed = sniffImageMimeType(file.buffer);
  const declared = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;
  if (!sniffed || sniffed !== declared) {
    const error = new Error('Uploaded file content does not match an allowed image type');
    error.statusCode = 400;
    throw error;
  }
  // Normalize so downstream storage uses the verified type, never the claim.
  file.mimetype = sniffed;
};

export default upload;
