import { google } from 'googleapis';
import fs from 'fs';

export function isDriveEnabled() {
  return Boolean(
    process.env.GOOGLE_DRIVE_REFRESH_TOKEN &&
      process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET
  );
}

function getDriveClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
  });
  return google.drive({ version: 'v3', auth: oauth2Client });
}

export async function uploadToDrive(localFilePath, fileName, mimeType) {
  const drive = getDriveClient();
  const parents = process.env.GOOGLE_DRIVE_FOLDER_ID
    ? [process.env.GOOGLE_DRIVE_FOLDER_ID]
    : undefined;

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

  return {
    fileId: res.data.id,
    streamUrl: `/api/stream/gdrive/${res.data.id}`,
  };
}

export async function deleteFromDrive(fileId) {
  if (!isDriveEnabled() || !fileId) return;
  try {
    const drive = getDriveClient();
    await drive.files.delete({ fileId });
  } catch (err) {
    console.error('Drive delete error:', err.message);
  }
}

export async function streamFromDrive(fileId, req, res) {
  try {
    const drive = getDriveClient();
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

