import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
const googleClient = new OAuth2Client();

const AVATAR_COLORS = ['#FA243C', '#FC3C44', '#AF52DE', '#0A84FF', '#30D158', '#FF9F0A'];

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, displayName } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    const existing = await User.findOne({
      $or: [{ email: email.toLowerCase().trim() }, { username: username.trim() }],
    });
    if (existing) {
      return res.status(409).json({ error: 'Username or email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      displayName: (displayName || username).trim(),
      avatarColor,
    });

    const token = signToken(user._id);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;
    if (!emailOrUsername || !password) {
      return res.status(400).json({ error: 'Credentials are required' });
    }

    const query = emailOrUsername.includes('@')
      ? { email: emailOrUsername.toLowerCase().trim() }
      : { username: emailOrUsername.trim() };

    const user = await User.findOne(query);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(user._id);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Failed to log in' });
  }
});

router.post('/guest', async (req, res) => {
  try {
    const suffix = Math.random().toString(36).substring(2, 7);
    const username = `listener_${suffix}`;
    const passwordHash = await bcrypt.hash(suffix + Date.now(), 8);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      username,
      email: `${username}@guest.local`,
      passwordHash,
      displayName: `Guest ${suffix.toUpperCase()}`,
      avatarColor,
    });

    const token = signToken(user._id);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error('Guest login error:', err);
    res.status(500).json({ error: 'Failed to create guest session' });
  }
});

router.get('/config', (_req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  });
});

router.post('/google', async (req, res) => {
  try {
    const { credential, accessToken } = req.body;
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(503).json({
        error: 'Google Auth is not configured on the server yet (missing GOOGLE_CLIENT_ID in .env)',
      });
    }

    let sub = '';
    let email = '';
    let name = '';
    let picture = '';

    if (accessToken) {
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userInfoRes.ok) {
        return res.status(401).json({ error: 'Invalid Google access token' });
      }
      const info = await userInfoRes.json();
      sub = info.sub;
      email = (info.email || '').toLowerCase();
      name = info.name || '';
      picture = info.picture || '';
    } else if (credential) {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      const payload = ticket.getPayload();
      sub = payload?.sub || '';
      email = (payload?.email || '').toLowerCase();
      name = payload?.name || '';
      picture = payload?.picture || '';
    } else {
      return res.status(400).json({ error: 'Google token is required' });
    }

    if (!email) {
      return res.status(400).json({ error: 'Invalid Google account payload' });
    }

    let user = await User.findOne({ $or: [{ googleId: sub }, { email }] });

    if (!user) {
      const baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || 'user';
      const suffix = Math.random().toString(36).substring(2, 6);
      const existingUsername = await User.exists({ username: baseUsername });
      const username = existingUsername ? `${baseUsername}_${suffix}` : baseUsername;
      const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

      user = await User.create({
        username,
        email,
        googleId: sub,
        displayName: name || username,
        avatarUrl: picture,
        avatarColor,
      });
    } else if (!user.googleId) {
      user.googleId = sub;
      if (picture && !user.avatarUrl) user.avatarUrl = picture;
      await user.save();
    }

    const token = signToken(user._id);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(401).json({ error: 'Google authentication failed' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const { username, displayName } = req.body;
    if (username !== undefined) {
      const clean = username.trim();
      if (clean.length < 2 || clean.length > 32) {
        return res.status(400).json({ error: 'Username must be 2-32 characters' });
      }
      const existing = await User.findOne({ username: clean, _id: { $ne: req.user._id } });
      if (existing) {
        return res.status(409).json({ error: 'Username is already taken' });
      }
      req.user.username = clean;
    }
    if (displayName !== undefined) {
      req.user.displayName = displayName.trim();
    }
    await req.user.save();
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

router.patch('/password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters' });
    }
    if (req.user.passwordHash) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required' });
      }
      const valid = await bcrypt.compare(currentPassword, req.user.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }
    }
    req.user.passwordHash = await bcrypt.hash(newPassword, 10);
    await req.user.save();
    res.json({ ok: true, hasPassword: true });
  } catch (err) {
    console.error('Update password error:', err);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

export default router;

