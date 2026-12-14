import { Storage } from 'megajs';
import fs from 'fs';
import path from 'path';

let storagePromise = null;

const MIME_MAP = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export function isMegaEnabled() {
  return Boolean(process.env.MEGA_EMAIL && process.env.MEGA_PASSWORD);
}

async function getMegaStorage() {
  if (!isMegaEnabled()) {
    throw new Error('MEGA_EMAIL and MEGA_PASSWORD are required for MEGA storage');
  }
  if (!storagePromise) {
    storagePromise = new Storage({
      email: process.env.MEGA_EMAIL,
      password: process.env.MEGA_PASSWORD,
    }).ready.catch((err) => {
      storagePromise = null;
      throw err;
    });
  }
  return storagePromise;
}

async function getOrCreateSonicFolder(storage) {
  const existing = (storage.root.children || []).find(
    (c) => c.directory && c.name === 'SonicMedia'
  );
  if (existing) return existing;
  return storage.mkdir('SonicMedia');
}

export async function uploadToMega(localFilePath, fileName) {
  const storage = await getMegaStorage();
  const folder = await getOrCreateSonicFolder(storage);
  const stat = fs.statSync(localFilePath);

  const uploaded = await folder.upload(
    {
      name: fileName,
      size: stat.size,
    },
    fs.createReadStream(localFilePath)
  ).complete;

  if (fs.existsSync(localFilePath)) {
    fs.unlinkSync(localFilePath);
  }

  return {
    nodeId: uploaded.nodeId,
    streamUrl: `/api/stream/mega/${uploaded.nodeId}`,
  };
}

export async function deleteFromMega(nodeId) {
  if (!isMegaEnabled() || !nodeId) return;
  try {
    const storage = await getMegaStorage();
    const file =
      storage.files[nodeId] ||
      Object.values(storage.files).find((f) => f.nodeId === nodeId);
    if (file) {
      await file.delete(true);
    }
  } catch (err) {
    console.error('MEGA delete error:', err.message);
  }
}

export async function streamFromMega(nodeId, req, res) {
  try {
    const storage = await getMegaStorage();
    const file =
      storage.files[nodeId] ||
      Object.values(storage.files).find((f) => f.nodeId === nodeId);

    if (!file) {
      return res.status(404).json({ error: 'Media file not found on MEGA' });
    }

    const fileSize = Number(file.size || 0);
    const ext = path.extname(file.name || '').toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    const range = req.headers.range;

    if (range && fileSize > 0) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });

      const stream = file.download({ start, end });
      stream.on('error', (err) => {
        console.error('MEGA range stream error:', err.message);
        if (!res.headersSent) res.status(500).end();
      });
      stream.pipe(res);
    } else {
      res.writeHead(200, {
        ...(fileSize ? { 'Content-Length': fileSize } : {}),
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
      });

      const stream = file.download();
      stream.on('error', (err) => {
        console.error('MEGA stream error:', err.message);
        if (!res.headersSent) res.status(500).end();
      });
      stream.pipe(res);
    }
  } catch (err) {
    console.error('MEGA stream error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to stream from MEGA' });
    }
  }
}

