import { google } from 'googleapis';
import fs from 'fs';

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

async function pickDriveWithSpace(fileSizeBytes = 0) {
  const tokens = getDriveTokens();
  // Leave at least 50 MB buffer on each 15 GB drive
  const BUFFER_BYTES = 50 * 1024 * 1024;

  for (let i = 0; i < tokens.length; i++) {
    try {
      const drive = getDriveClientByIndex(i);
      const about = await drive.about.get({ fields: 'storageQuota' });
      const quota = about.data.storageQuota || {};
      const limit = Number(quota.limit || 0);
      const usage = Number(quota.usage || 0);

      // If unlimited (0) or has enough room, pick this drive
      if (limit === 0 || limit - usage > fileSizeBytes + BUFFER_BYTES) {
        return { index: i, drive };
      }
    } catch (err) {
      console.error(`Drive #${i} quota check failed:`, err.message);
    }
  }

  // Fallback to first drive if quota checks failed
  return { index: 0, drive: getDriveClientByIndex(0) };
}

export async function uploadToDrive(localFilePath, fileName, mimeType) {
  const stat = fs.statSync(localFilePath);
  const { index, drive } = await pickDriveWithSpace(stat.size);

  const folderIds = (process.env.GOOGLE_DRIVE_FOLDER_ID || '')
    .split(',')
    .map((f) => f.trim());
  const parents = folderIds[index] ? [folderIds[index]] : undefined;

  const res = await drive.files.create({
    requestBody: {
      name: fileName,
      parents,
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
    const meta = await drive.files.get({
      fileId,
      fields: 'size, mimeType',
    });

    const fileSize = Number(meta.data.size || 0);
    const contentType = meta.data.mimeType || 'application/octet-stream';
    const range = req.headers.range;

    if (range && fileSize > 0) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      const driveRes = await drive.files.get(
        { fileId, alt: 'media' },
        {
          responseType: 'stream',
          headers: { Range: `bytes=${start}-${end}` },
        }
      );

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      driveRes.data.pipe(res);
    } else {
      const driveRes = await drive.files.get(
        { fileId, alt: 'media' },
        { responseType: 'stream' }
      );
      res.writeHead(200, {
        ...(fileSize ? { 'Content-Length': fileSize } : {}),
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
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
