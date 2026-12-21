// R2 Storage Service: upload, delete, and sync images

import crypto from 'crypto';
import path from 'path';
import fs from 'fs/promises';
import { deleteR2Object, hasValidR2Config, putR2Object } from '../../config/r2.js';
import { env } from '../../config/env.js';
import { assertImageFileSignature } from '../../middlewares/uploadMiddleware.js';

// --- Helpers ---
const extractObjectKey = (fileUrl = '') => {
  if (!fileUrl) return '';
  if (env.r2.publicUrl && fileUrl.startsWith(`${env.r2.publicUrl}/`)) {
    return fileUrl.slice(env.r2.publicUrl.length + 1);
  }
  if (fileUrl.includes('.r2.dev/')) {
    return fileUrl.split('.r2.dev/')[1];
  }
  return '';
};

// --- Upload & Delete ---
const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export const uploadToR2 = async (file, folder = 'profiles') => {
  // Verify magic bytes and normalize mimetype before persisting anything.
  assertImageFileSignature(file);
  // Derive the extension from the verified type, never from the client name.
  const ext = EXTENSION_BY_MIME[file.mimetype] || '.jpg';
  const randomName = `${crypto.randomBytes(16).toString('hex')}${ext}`;

  if (!hasValidR2Config()) {
    const localDir = path.join(process.cwd(), 'uploads', folder);
    await fs.mkdir(localDir, { recursive: true });
    await fs.writeFile(path.join(localDir, randomName), file.buffer);
    return `/uploads/${folder}/${randomName}`;
  }

  const key = `${folder}/${randomName}`;
  await putR2Object({
    key,
    body: file.buffer,
    contentType: file.mimetype || 'application/octet-stream',
  });

  return `${env.r2.publicUrl}/${key}`;
};

export const deleteFromR2 = async (fileUrl) => {
  if (!fileUrl) return;

  if (fileUrl.includes('/uploads/')) {
    const relPath = fileUrl.split('/uploads/')[1];
    const fullPath = path.join(process.cwd(), 'uploads', relPath);
    await fs.unlink(fullPath).catch(() => {});
    return;
  }

  if (!hasValidR2Config()) return;

  const key = extractObjectKey(fileUrl);
  if (!key) return;

  await deleteR2Object({ key });
};

// --- Image Sync ---
export const syncProfileImage = async ({
  currentImageUrl = '',
  file,
  removeImage = false,
  folder = 'profiles',
}) => {
  if (file) {
    const nextImageUrl = await uploadToR2(file, folder);
    if (currentImageUrl) {
      await deleteFromR2(currentImageUrl).catch(() => {});
    }
    return nextImageUrl;
  }

  if (removeImage && currentImageUrl) {
    await deleteFromR2(currentImageUrl).catch(() => {});
    return '';
  }

  return currentImageUrl;
};

// Upload new image if provided, run DB persistence, and delete the previous image
// only after persistence succeeds; cleans up newly uploaded file on failure.
export const saveWithSyncedImage = async ({
  currentImageUrl = '',
  file,
  removeImage = false,
  folder = 'profiles',
  onSave,
}) => {
  let uploadedUrl = '';
  let nextImageUrl = currentImageUrl;
  let shouldDeletePrevious = false;

  if (file) {
    uploadedUrl = await uploadToR2(file, folder);
    nextImageUrl = uploadedUrl;
    shouldDeletePrevious = Boolean(currentImageUrl);
  } else if (removeImage && currentImageUrl) {
    nextImageUrl = '';
    shouldDeletePrevious = true;
  }

  try {
    const result = await onSave(nextImageUrl);
    if (shouldDeletePrevious && currentImageUrl && currentImageUrl !== nextImageUrl) {
      await deleteFromR2(currentImageUrl).catch(() => {});
    }
    return result;
  } catch (error) {
    if (uploadedUrl) {
      await deleteFromR2(uploadedUrl).catch(() => {});
    }
    throw error;
  }
};
