import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Track from '../models/Track.js';
import Playlist from '../models/Playlist.js';
import User from '../models/User.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { saveUploadedFile, deleteStoredFile } from '../utils/storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).toLowerCase();
    const base = path
      .basename(file.originalname, safeExt)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${base}${safeExt}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed =
    file.mimetype.startsWith('audio/') ||
    file.mimetype.startsWith('video/') ||
    file.mimetype.startsWith('image/') ||
    file.mimetype === 'text/vtt' ||
    file.mimetype === 'application/x-subrip' ||
    /\.(vtt|srt)$/i.test(file.originalname);
  if (allowed) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file type. Upload audio, video, cover image, or caption (.vtt/.srt) files.'));
  }
};

const prepareCaptionFile = (captionFile) => {
  if (!captionFile) return null;
  if (/\.srt$/i.test(captionFile.originalname) || /\.srt$/i.test(captionFile.filename)) {
    const raw = fs.readFileSync(captionFile.path, 'utf8');
    const vttText =
      'WEBVTT\n\n' +
      raw
        .replace(/\r\n/g, '\n')
        .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    const vttPath = captionFile.path.replace(/\.srt$/i, '.vtt');
    fs.writeFileSync(vttPath, vttText, 'utf8');
    if (vttPath !== captionFile.path && fs.existsSync(captionFile.path)) {
      fs.unlinkSync(captionFile.path);
    }
    captionFile.path = vttPath;
    captionFile.filename = captionFile.filename.replace(/\.srt$/i, '.vtt');
  }
  captionFile.mimetype = 'text/vtt';
  return captionFile;
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 250 * 1024 * 1024 }, // 250MB max per file
});

const computeFileHash = (filePath) =>
  new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });

const router = express.Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const { q, mediaType, genre } = req.query;
    const filter = {};
    if (mediaType === 'audio' || mediaType === 'video') {
      filter.mediaType = mediaType;
    }
    if (genre && genre !== 'All') {
      filter.genre = genre;
    }
    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { artist: regex }, { album: regex }, { genre: regex }];
    }

    const tracks = await Track.find(filter)
      .sort({ createdAt: -1 })
      .populate('uploadedBy', 'username displayName');
    res.json({ tracks });
  } catch (err) {
    console.error('Get tracks error:', err);
    res.status(500).json({ error: 'Failed to load tracks' });
  }
});

router.get('/liked', requireAuth, async (req, res) => {
  try {
    const user = await req.user.populate({
      path: 'likedTracks',
      populate: { path: 'uploadedBy', select: 'username displayName' },
    });
    res.json({ tracks: user.likedTracks || [] });
  } catch (err) {
    console.error('Get liked tracks error:', err);
    res.status(500).json({ error: 'Failed to load liked tracks' });
  }
});

router.post(
  '/upload',
  requireAuth,
  upload.fields([
    { name: 'media', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
    { name: 'caption', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const mediaFile = req.files?.media?.[0];
      if (!mediaFile) {
        return res.status(400).json({ error: 'Audio or video file is required' });
      }

      const coverFile = req.files?.cover?.[0];
      const captionFile = prepareCaptionFile(req.files?.caption?.[0]);
      const fallbackTitle = path.basename(
        mediaFile.originalname,
        path.extname(mediaFile.originalname)
      );
      const cleanTitle = (req.body.title || fallbackTitle).trim();
      const origNameLower = mediaFile.originalname.trim().toLowerCase();
      const isVideo =
        mediaFile.mimetype.startsWith('video/') ||
        /\.(mp4|webm|mov|mkv|m4v)$/i.test(mediaFile.originalname);
      const mediaType = isVideo ? 'video' : 'audio';

      // Deduplicate by exact file content (SHA-256 hash):
      // - Blocks identical songs even if renamed (song1.mp3 vs song2.mp3)
      // - Allows different songs that happen to share the same filename
      const fileHash = await computeFileHash(mediaFile.path);
      const duplicate = await Track.findOne({ fileHash });

      if (duplicate) {
        if (fs.existsSync(mediaFile.path)) fs.unlinkSync(mediaFile.path);
        if (coverFile && fs.existsSync(coverFile.path)) fs.unlinkSync(coverFile.path);
        if (captionFile && fs.existsSync(captionFile.path)) fs.unlinkSync(captionFile.path);
        return res.status(409).json({
          error: `This exact track is already in the library as "${duplicate.title}".`,
        });
      }

      const savedMedia = await saveUploadedFile(mediaFile);
      const savedCover = coverFile ? await saveUploadedFile(coverFile) : null;
      const savedCaption = captionFile ? await saveUploadedFile(captionFile) : null;

      const track = await Track.create({
        title: cleanTitle,
        artist: (req.body.artist !== undefined ? req.body.artist : '').trim(),
        album: (req.body.album !== undefined ? req.body.album : '').trim(),
        genre: (req.body.genre || (isVideo ? 'Video' : 'Music')).trim(),
        mediaType,
        duration: Number(req.body.duration) || 0,
        fileUrl: savedMedia.streamUrl,
        fileName: savedMedia.storedFileName,
        originalFileName: origNameLower,
        fileSize: mediaFile.size || 0,
        fileHash,
        mimeType: mediaFile.mimetype,
        coverUrl: savedCover ? savedCover.streamUrl : '',
        captionUrl: savedCaption ? savedCaption.streamUrl : '',
        uploadedBy: req.user._id,
        isLocalUpload: true,
      });

      const populated = await track.populate('uploadedBy', 'username displayName');
      res.status(201).json({ track: populated });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: err.message || 'Failed to upload media' });
    }
  }
);

router.patch(
  '/:id',
  requireAuth,
  upload.fields([
    { name: 'cover', maxCount: 1 },
    { name: 'caption', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const track = await Track.findById(req.params.id);
      if (!track) return res.status(404).json({ error: 'Track not found' });
      if (track.uploadedBy && track.uploadedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: 'You can only edit your own uploads' });
      }

      if (req.body.title !== undefined && req.body.title.trim()) {
        track.title = req.body.title.trim();
      }
      if (req.body.artist !== undefined) track.artist = req.body.artist.trim();
      if (req.body.album !== undefined) track.album = req.body.album.trim();

      const coverFile = req.files?.cover?.[0];
      if (coverFile) {
        const savedCover = await saveUploadedFile(coverFile);
        track.coverUrl = savedCover.streamUrl;
      }

      const captionFile = prepareCaptionFile(req.files?.caption?.[0]);
      if (captionFile) {
        const savedCaption = await saveUploadedFile(captionFile);
        track.captionUrl = savedCaption.streamUrl;
      }

      await track.save();
      const populated = await track.populate('uploadedBy', 'username displayName');
      res.json({ track: populated });
    } catch (err) {
      console.error('Update track error:', err);
      res.status(500).json({ error: 'Failed to update track' });
    }
  }
);

router.post('/:id/like', requireAuth, async (req, res) => {
  try {
    const trackId = req.params.id;
    const track = await Track.findById(trackId);
    if (!track) {
      return res.status(404).json({ error: 'Track not found' });
    }

    const idx = req.user.likedTracks.findIndex((id) => id.toString() === trackId);
    let liked = false;
    if (idx >= 0) {
      req.user.likedTracks.splice(idx, 1);
      liked = false;
    } else {
      req.user.likedTracks.push(trackId);
      liked = true;
    }

    await req.user.save();
    res.json({ liked, likedTracks: req.user.likedTracks });
  } catch (err) {
    console.error('Like toggle error:', err);
    res.status(500).json({ error: 'Failed to toggle like' });
  }
});

router.post('/:id/play', async (req, res) => {
  try {
    await Track.findByIdAndUpdate(req.params.id, { $inc: { plays: 1 } });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to record play' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const track = await Track.findById(req.params.id);
    if (!track) {
      return res.status(404).json({ error: 'Track not found' });
    }
    if (track.uploadedBy && track.uploadedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You can only delete your own uploads' });
    }

    if (track.fileName) {
      await deleteStoredFile(track.fileName);
    }

    await Promise.all([
      Playlist.updateMany({ tracks: track._id }, { $pull: { tracks: track._id } }),
      User.updateMany({ likedTracks: track._id }, { $pull: { likedTracks: track._id } }),
      track.deleteOne(),
    ]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete track error:', err);
    res.status(500).json({ error: 'Failed to delete track' });
  }
});

export default router;

