import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Playlist from '../models/Playlist.js';
import Track from '../models/Track.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { isDriveEnabled, uploadToDrive } from '../utils/driveStorage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const uploadCover = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.png';
      cb(null, `playlist-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = express.Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const query = req.user
      ? { $or: [{ owner: req.user._id }, { isPublic: true }] }
      : { isPublic: true };

    const playlists = await Playlist.find(query)
      .sort({ updatedAt: -1 })
      .populate('owner', 'username displayName avatarColor')
      .populate('tracks');
    res.json({ playlists });
  } catch (err) {
    console.error('Get playlists error:', err);
    res.status(500).json({ error: 'Failed to load playlists' });
  }
});

router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const playlist = await Playlist.findById(req.params.id)
      .populate('owner', 'username displayName avatarColor')
      .populate({
        path: 'tracks',
        populate: { path: 'uploadedBy', select: 'username displayName' },
      });
    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' });
    }
    res.json({ playlist });
  } catch (err) {
    console.error('Get playlist error:', err);
    res.status(500).json({ error: 'Failed to load playlist' });
  }
});

router.post('/', requireAuth, uploadCover.single('cover'), async (req, res) => {
  try {
    const { name, description, isPublic } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Playlist name is required' });
    }

    let coverUrl = req.file ? `/api/stream/${req.file.filename}` : '';
    if (req.file && isDriveEnabled()) {
      const uploaded = await uploadToDrive(req.file.path, req.file.filename, req.file.mimetype);
      coverUrl = uploaded.streamUrl;
    }

    const playlist = await Playlist.create({
      name: name.trim(),
      description: (description || '').trim(),
      isPublic: isPublic !== undefined ? isPublic === true || isPublic === 'true' : true,
      coverUrl,
      owner: req.user._id,
      tracks: [],
    });

    const populated = await playlist.populate('owner', 'username displayName avatarColor');
    res.status(201).json({ playlist: populated });
  } catch (err) {
    console.error('Create playlist error:', err);
    res.status(500).json({ error: 'Failed to create playlist' });
  }
});

router.patch('/:id', requireAuth, uploadCover.single('cover'), async (req, res) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (req.body.name?.trim()) playlist.name = req.body.name.trim();
    if (req.body.description !== undefined) playlist.description = req.body.description.trim();
    if (req.body.isPublic !== undefined) {
      playlist.isPublic = req.body.isPublic === true || req.body.isPublic === 'true';
    }
    if (req.file) {
      if (isDriveEnabled()) {
        const uploaded = await uploadToDrive(req.file.path, req.file.filename, req.file.mimetype);
        playlist.coverUrl = uploaded.streamUrl;
      } else {
        playlist.coverUrl = `/api/stream/${req.file.filename}`;
      }
    }
    await playlist.save();

    const populated = await playlist.populate([
      { path: 'owner', select: 'username displayName avatarColor' },
      { path: 'tracks' },
    ]);
    res.json({ playlist: populated });
  } catch (err) {
    console.error('Update playlist error:', err);
    res.status(500).json({ error: 'Failed to update playlist' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not authorized' });
    }
    await playlist.deleteOne();
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete playlist error:', err);
    res.status(500).json({ error: 'Failed to delete playlist' });
  }
});

router.post('/:id/tracks', requireAuth, async (req, res) => {
  try {
    const { trackId } = req.body;
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const track = await Track.findById(trackId);
    if (!track) return res.status(404).json({ error: 'Track not found' });

    if (!playlist.tracks.some((id) => id.toString() === trackId)) {
      playlist.tracks.push(trackId);
      await playlist.save();
    }

    const populated = await playlist.populate([
      { path: 'owner', select: 'username displayName avatarColor' },
      { path: 'tracks' },
    ]);
    res.json({ playlist: populated });
  } catch (err) {
    console.error('Add track to playlist error:', err);
    res.status(500).json({ error: 'Failed to add track' });
  }
});

router.delete('/:id/tracks/:trackId', requireAuth, async (req, res) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    playlist.tracks = playlist.tracks.filter((id) => id.toString() !== req.params.trackId);
    await playlist.save();

    const populated = await playlist.populate([
      { path: 'owner', select: 'username displayName avatarColor' },
      { path: 'tracks' },
    ]);
    res.json({ playlist: populated });
  } catch (err) {
    console.error('Remove track from playlist error:', err);
    res.status(500).json({ error: 'Failed to remove track' });
  }
});

export default router;

