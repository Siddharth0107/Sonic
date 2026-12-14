import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Track from '../models/Track.js';
import Playlist from '../models/Playlist.js';
import User from '../models/User.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { isDriveEnabled, uploadToDrive, deleteFromDrive } from '../utils/driveStorage.js';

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
    file.mimetype.startsWith('image/');
  if (allowed) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file type. Upload audio, video, or cover image files.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 250 * 1024 * 1024 }, // 250MB max per file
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
  ]),
  async (req, res) => {
    try {
      const mediaFile = req.files?.media?.[0];
      if (!mediaFile) {
        return res.status(400).json({ error: 'Audio or video file is required' });
      }

      const coverFile = req.files?.cover?.[0];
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

      // Prevent duplicate uploads with same filename, or same title + size + mediaType
      const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const duplicate = await Track.findOne({
        $or: [
          { originalFileName: origNameLower },
          {
            mediaType,
            title: new RegExp(`^${escapeRegex(cleanTitle)}$`, 'i'),
          },
          ...(mediaFile.size
            ? [{ mediaType, fileSize: mediaFile.size }]
            : []),
        ],
      });

      if (duplicate) {
        if (fs.existsSync(mediaFile.path)) fs.unlinkSync(mediaFile.path);
        if (coverFile && fs.existsSync(coverFile.path)) fs.unlinkSync(coverFile.path);
        return res.status(409).json({
          error: `"${cleanTitle}" already exists in the library (duplicate file or title).`,
        });
      }

      let fileUrl = `/api/stream/${mediaFile.filename}`;
      let storedFileName = mediaFile.filename;
      let coverUrl = coverFile ? `/api/stream/${coverFile.filename}` : '';

      if (isDriveEnabled()) {
        const uploadedMedia = await uploadToDrive(
          mediaFile.path,
          mediaFile.filename,
          mediaFile.mimetype
        );
        fileUrl = uploadedMedia.streamUrl;
        storedFileName = `gdrive:${uploadedMedia.fileId}`;

        if (coverFile) {
          const uploadedCover = await uploadToDrive(
            coverFile.path,
            coverFile.filename,
            coverFile.mimetype
          );
          coverUrl = uploadedCover.streamUrl;
        }
      }

      const track = await Track.create({
        title: cleanTitle,
        artist: (req.body.artist !== undefined ? req.body.artist : '').trim(),
        album: (req.body.album !== undefined ? req.body.album : '').trim(),
        genre: (req.body.genre || (isVideo ? 'Music Video' : 'Local')).trim(),
        mediaType,
        duration: Number(req.body.duration) || 0,
        fileUrl,
        fileName: storedFileName,
        originalFileName: origNameLower,
        fileSize: mediaFile.size || 0,
        mimeType: mediaFile.mimetype,
        coverUrl,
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
  upload.fields([{ name: 'cover', maxCount: 1 }]),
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
        if (isDriveEnabled()) {
          const uploadedCover = await uploadToDrive(
            coverFile.path,
            coverFile.filename,
            coverFile.mimetype
          );
          track.coverUrl = uploadedCover.streamUrl;
        } else {
          track.coverUrl = `/api/stream/${coverFile.filename}`;
        }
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
      if (track.fileName.startsWith('gdrive:')) {
        await deleteFromDrive(track.fileName.replace('gdrive:', ''));
      } else {
        const filePath = path.join(uploadsDir, track.fileName);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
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

