import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isDriveEnabled, uploadToDrive, deleteFromDrive } from './driveStorage.js';
import { isMegaEnabled, uploadToMega, deleteFromMega } from './megaStorage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

export function getActiveStorageProvider() {
  const flag = (process.env.STORAGE_PROVIDER || '').trim().toUpperCase();
  if (flag === 'MEGA' && isMegaEnabled()) return 'MEGA';
  if (flag === 'GDRIVE' && isDriveEnabled()) return 'GDRIVE';
  if (flag === 'LOCAL') return 'LOCAL';

  // Fallback if flag is omitted
  if (isMegaEnabled()) return 'MEGA';
  if (isDriveEnabled()) return 'GDRIVE';
  return 'LOCAL';
}

export async function saveUploadedFile(file) {
  const provider = getActiveStorageProvider();

  if (provider === 'MEGA') {
    const uploaded = await uploadToMega(file.path, file.filename);
    return {
      streamUrl: uploaded.streamUrl,
      storedFileName: `mega:${uploaded.nodeId}`,
    };
  }

  if (provider === 'GDRIVE') {
    const uploaded = await uploadToDrive(file.path, file.filename, file.mimetype);
    return {
      streamUrl: uploaded.streamUrl,
      storedFileName: `gdrive:${uploaded.fileId}`,
    };
  }

  return {
    streamUrl: `/api/stream/${file.filename}`,
    storedFileName: file.filename,
  };
}

export async function deleteStoredFile(storedFileName) {
  if (!storedFileName) return;

  if (storedFileName.startsWith('mega:')) {
    await deleteFromMega(storedFileName.replace('mega:', ''));
    return;
  }

  if (storedFileName.startsWith('gdrive:')) {
    await deleteFromDrive(storedFileName.replace('gdrive:', ''));
    return;
  }

  const filePath = path.join(uploadsDir, storedFileName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

