import { google } from 'googleapis';
import fs from 'fs';

const folderCache = new Map();
const metaCache = new Map();
const MAX_CHUNK_BYTES = 4 * 1024 * 1024; // 4 MB chunks for smooth 4G streaming

function getDriveTokens() {
  const multi = (process.env.GOOGLE_DRIVE_REFRESH_TOKENS || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (multi.length > 0) return multi;

  const single = (process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '').trim();
  return single ? [single] : [];
}

export function isDriveEnabled() {
  return Boolean(
    getDriveTokens().length > 0 &&
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET
  );
}

function getDriveClientByIndex(index = 0) {
  const tokens = getDriveTokens();
  const refreshToken = tokens[index];
  if (!refreshToken) {
    throw new Error(`Google Drive token #${index} is not configured`);
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return google.drive({ version: 'v3', auth: oauth2Client });
}

async function findOrCreateFolder(drive, index, name, parentId = null) {
  const cacheKey = `${index}:${parentId || 'root'}:${name}`;
  if (folderCache.has(cacheKey)) {
    return folderCache.get(cacheKey);
  }

  const parentFilter = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = `mimeType = 'application/vnd.google-apps.folder' and name = '${name}' and trashed = false${parentFilter}`;

  const existing = await drive.files.list({
    q,
    fields: 'files(id, name)',
    pageSize: 1,
  });

  if (existing.data.files?.length > 0) {
    const id = existing.data.files[0].id;
    folderCache.set(cacheKey, id);
    return id;
  }

  const created = await drive.files.create({
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    },
    fields: 'id',
  });

  folderCache.set(cacheKey, created.data.id);
  return created.data.id;
}

async function getOrganizedFolderId(drive, index, mimeType = '') {
  const customRoots = (process.env.GOOGLE_DRIVE_FOLDER_ID || '')
    .split(',')
    .map((f) => f.trim());
  const rootParent = customRoots[index] || null;

  const sonicRootId = await findOrCreateFolder(drive, index, 'Sonic_Media', rootParent);
  const subName = mimeType.startsWith('video/')
    ? 'Video'
    : mimeType.startsWith('image/')
    ? 'Covers'
    : 'Audio';

  return findOrCreateFolder(drive, index, subName, sonicRootId);
}

async function pickDriveWithSpace(fileSizeBytes = 0) {
  const tokens = getDriveTokens();
  const BUFFER_BYTES = 50 * 1024 * 1024;

  for (let i = 0; i < tokens.length; i++) {
    try {
      const drive = getDriveClientByIndex(i);
      const about = await drive.about.get({ fields: 'storageQuota' });
      const quota = about.data.storageQuota || {};
      const limit = Number(quota.limit || 0);
      const usage = Number(quota.usage || 0);

      if (limit === 0 || limit - usage > fileSizeBytes + BUFFER_BYTES) {
        return { index: i, drive };
      }
    } catch (err) {
      console.error(`Drive #${i} quota check failed:`, err.message);
    }
  }

  return { index: 0, drive: getDriveClientByIndex(0) };
}

export async function uploadToDrive(localFilePath, fileName, mimeType) {
  const stat = fs.statSync(localFilePath);
  const { index, drive } = await pickDriveWithSpace(stat.size);

  const folderId = await getOrganizedFolderId(drive, index, mimeType);

  const res = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [folderId],
    },
    media: {
      mimeType,
      body: fs.createReadStream(localFilePath),
    },
    fields: 'id',
  });

  if (fs.existsSync(localFilePath)) {
    fs.unlinkSync(localFilePath);
  }

  const compositeId = `${index}:${res.data.id}`;
  return {
    fileId: compositeId,
    streamUrl: `/api/stream/gdrive/${compositeId}`,
  };
}

function parseCompositeId(rawId) {
  if (rawId.includes(':')) {
    const [idxStr, fileId] = rawId.split(':');
    return { index: Number(idxStr) || 0, fileId };
  }
  return { index: 0, fileId: rawId };
}

export async function deleteFromDrive(rawId) {
  if (!isDriveEnabled() || !rawId) return;
  try {
    const { index, fileId } = parseCompositeId(rawId);
    const drive = getDriveClientByIndex(index);
    await drive.files.delete({ fileId });
  } catch (err) {
    console.error('Drive delete error:', err.message);
  }
}

export async function streamFromDrive(rawId, req, res) {
  try {
    const { index, fileId } = parseCompositeId(rawId);
    const drive = getDriveClientByIndex(index);

    let metaInfo = metaCache.get(rawId);
    if (!metaInfo) {
      const meta = await drive.files.get({
        fileId,
        fields: 'size, mimeType',
      });
      metaInfo = {
        fileSize: Number(meta.data.size || 0),
        contentType: meta.data.mimeType || 'application/octet-stream',
      };
      metaCache.set(rawId, metaInfo);
    }

    const { fileSize, contentType } = metaInfo;
    const range = req.headers.range;

    if (range && fileSize > 0) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const requestedEnd = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const end = Math.min(requestedEnd, start + MAX_CHUNK_BYTES - 1, fileSize - 1);
      const chunkSize = end - start + 1;

      const driveRes = await drive.files.get(
        { fileId, alt: 'media' },
        {
          responseType: 'stream',
          headers: { Range: `bytes=${start}-${end}` },
        }
      );

      res.status(206).set({
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      req.on('close', () => driveRes.data.destroy());
      driveRes.data.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
      });
      driveRes.data.pipe(res);
    } else if (fileSize > MAX_CHUNK_BYTES) {
      // Cap initial non-range request to first 4 MB chunk as well
      const end = MAX_CHUNK_BYTES - 1;
      const driveRes = await drive.files.get(
        { fileId, alt: 'media' },
        {
          responseType: 'stream',
          headers: { Range: `bytes=0-${end}` },
        }
      );
      res.status(206).set({
        'Content-Range': `bytes 0-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': MAX_CHUNK_BYTES,
        'Content-Type': contentType,
      });
      req.on('close', () => driveRes.data.destroy());
      driveRes.data.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
      });
      driveRes.data.pipe(res);
    } else {
      const driveRes = await drive.files.get(
        { fileId, alt: 'media' },
        { responseType: 'stream' }
      );
      res.status(200).set({
        ...(fileSize ? { 'Content-Length': fileSize } : {}),
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
      });
      req.on('close', () => driveRes.data.destroy());
      driveRes.data.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
      });
      driveRes.data.pipe(res);
    }
  } catch (err) {
    console.error('Drive stream error:', err.message);
    if (!res.headersSent) {
      res.status(404).json({ error: 'Media file not found on Google Drive' });
    }
  }
}
