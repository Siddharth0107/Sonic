import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import mongoose from 'mongoose';
import { Server } from 'socket.io';

import authRoutes from './routes/auth.js';
import trackRoutes from './routes/tracks.js';
import playlistRoutes from './routes/playlists.js';
import streamRoutes from './routes/stream.js';
import { seedDatabase } from './seed.js';
import { setupJamSocket } from './socket/jamSocket.js';

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/tracks', trackRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/stream', streamRoutes);

const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

setupJamSocket(io);

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://0.0.0.0:${PORT}`);
    });
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB Atlas:', mongoose.connection.host);
    await seedDatabase();
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();

